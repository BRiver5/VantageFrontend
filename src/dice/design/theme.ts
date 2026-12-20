/**
 * Дизайн как тема dice-box.
 *
 * Библиотека грузит тему по адресу /assets/themes/<имя>/theme.config.json, а модели —
 * по файлу из конфига и только один раз на имя файла. У каждого дизайна (и каждой его
 * версии) своё имя `vd-…`; конфиг и собранную модель (обычные или кристаллические
 * формы — как выбрано в дизайне) отдаёт перехват fetch, файлов на сервере нет.
 * Текстуры рисуются в браузере, когда библиотека создала материалы темы.
 */
import { chromeStudio, pearlStudio, studio } from './studio'
import { FINISH } from './finish'
import { dieMesh, loadModels, modelFileOf, renderAtlas, type MeshData, type Models } from './render'
import { DIE_KINDS, isGlassy, type DiceDesign, type Finish } from './types'
import { hashString } from '../../lib/random'
import { canvasUrl } from '../../lib/canvas'

const PREFIX = 'vd-'
const BASE = '/assets/themes/'

interface Entry {
  design: DiceDesign
  meshJson: string
  /** нарисованный атлас (адреса картинок): один на тему, общий для её материалов light и dark */
  paint?: Promise<Painted>
}
/** Картинки атласа темы */
interface Painted {
  color: string
  normal: string | null
  metal: string | null
  glow: string | null
}
const entries = new Map<string, Entry>()

/** Короткий устойчивый хеш строки */
const hash = (s: string): string => hashString(s).toString(36)

export const designThemeKey = (id: string, stamp: string) => `${PREFIX}${hash(`${id}|${stamp}`)}`
export const isDesignTheme = (theme: string) => theme.startsWith(PREFIX)

/** Модель набора: для каждого кубика выбранная форма и её коллайдер */
function assemble(models: Models, design: DiceDesign): string {
  const meshes: unknown[] = []
  const colliders: unknown[] = []
  const faceMap: Record<string, Record<string, number>> = {}
  for (const die of DIE_KINDS) {
    const shaped = modelFileOf(models, design.dice[die].shape)
    const file = shaped.colliderFaceMap[die] ? shaped : models.solid
    const raw = file.meshes.find((m) => m.name === die)
    const collider = file.meshes.find((m) => m.name === `${die}_collider`)
    if (!raw || !collider) continue
    // хрусталь: в модель добавляется пластинка с картинкой внутри
    const mesh = dieMesh(raw as unknown as MeshData, models, design, die).mesh
    meshes.push(mesh)
    colliders.push(collider)
    faceMap[die] = file.colliderFaceMap[die]
  }
  return JSON.stringify({ producer: { name: 'vantage-dice-design' }, gravity: [0, -9.81, 0], meshes: [...meshes, ...colliders], colliderFaceMap: faceMap })
}

function config(key: string, design: DiceDesign) {
  return {
    name: design.name,
    systemName: key,
    author: 'Vantage',
    version: 1,
    meshFile: `${key}.json`,
    material: { type: 'color', diffuseTexture: { light: '../blank.png', dark: '../blank.png' }, diffuseLevel: 1 },
    themeColor: design.edge,
    diceAvailable: [...DIE_KINDS],
  }
}

let installed = false
function install() {
  if (installed) return
  installed = true
  const original = window.fetch.bind(window)
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const path = url.startsWith('http') ? new URL(url).pathname : url
    if (path.startsWith(`${BASE}${PREFIX}`)) {
      const [key, file] = path.slice(BASE.length).split('/')
      const entry = entries.get(key)
      if (entry) {
        const body = file === 'theme.config.json' ? JSON.stringify(config(key, entry.design)) : file === `${key}.json` ? entry.meshJson : null
        if (body) return Promise.resolve(new Response(body, { status: 200, headers: { 'content-type': 'application/json' } }))
      }
    }
    return original(input, init)
  }
}

/** Зарегистрировать дизайн; вернёт имя темы для dice-box. Атлас темы сразу начинает рисоваться (paintedTheme) */
export async function prepareDesignTheme(id: string, design: DiceDesign, stamp: string): Promise<string> {
  const key = designThemeKey(id, stamp)
  if (!entries.has(key)) {
    const models = await loadModels(design)
    entries.set(key, { design, meshJson: assemble(models, design) })
  }
  install()
  void paintedTheme(key)?.catch(() => undefined)
  return key
}

/** Атлас темы: рисуется один раз (а не на каждый материал и не во время броска); сбой — нарисуется заново в следующий раз */
function paintedTheme(key: string): Promise<Painted> | null {
  const entry = entries.get(key)
  if (!entry) return null
  if (!entry.paint) {
    const { design } = entry
    const job = (async (): Promise<Painted> => {
      const atlas = await renderAtlas(design, await loadModels(design))
      return {
        color: await canvasUrl(atlas.color),
        normal: atlas.normal ? await canvasUrl(atlas.normal) : null,
        metal: atlas.metal ? await canvasUrl(atlas.metal) : null,
        glow: atlas.glow ? await canvasUrl(atlas.glow) : null,
      }
    })()
    entry.paint = job
    job.catch(() => {
      if (entry.paint === job) entry.paint = undefined
    })
  }
  return entry.paint
}

/**
 * Дождаться атласа темы (тема не из конструктора — сразу). Бросок ждёт его, чтобы кубики не
 * вылетали пустыми, а рисование не тормозило их полёт.
 */
export async function designThemePainted(key: string): Promise<void> {
  await paintedTheme(key)
}

/** Черновые темы редактора: держим последние несколько, старые забываем */
const DRAFT_KEEP = 3
const drafts: string[] = []

/**
 * Тема для пробного броска несохранённого дизайна (кнопка «Бросить» в редакторе).
 * Тот же дизайн — та же тема (библиотека не грузит её заново); у каждой правки — новая.
 */
export async function prepareDraftTheme(design: DiceDesign): Promise<string> {
  const key = await prepareDesignTheme('draft', design, hash(JSON.stringify(design)))
  const at = drafts.indexOf(key)
  if (at >= 0) drafts.splice(at, 1)
  drafts.push(key)
  while (drafts.length > DRAFT_KEEP) {
    const old = drafts.shift()
    if (!old) continue
    // картинки атласа уже в текстурах: адреса больше не нужны
    void entries.get(old)?.paint?.then((p) => [p.color, p.normal, p.metal, p.glow].forEach((u) => u && URL.revokeObjectURL(u)), () => undefined)
    entries.delete(old)
  }
  return key
}

/* ---------- материал ---------- */

interface Color3 {
  copyFromFloats(r: number, g: number, b: number): unknown
}
/** FresnelParameters Babylon по форме: свой класс не нужен, хватает полей (цвета — настоящие Color3) */
interface Fresnel {
  isEnabled: boolean
  leftColor: Color3
  rightColor: Color3
  bias: number
  power: number
}
interface Tex {
  level: number
  hasAlpha?: boolean
  coordinatesMode: number
  updateURL(url: string, buffer?: null, onLoad?: () => void, forcedExtension?: string): void
  dispose?(): void
}
type TexCtor = new (...args: unknown[]) => Tex

/**
 * Текстура из blob-адреса PNG. У адреса нет расширения, поэтому формат указан явно
 * (последний из 14 аргументов конструктора). Texture — класс той копии Babylon, чья сцена:
 * у брошенных кубиков он свой, внутри dice-box.
 */
export function pngTexture<T>(Texture: new (url: string, scene: never, ...rest: never[]) => T, url: string, scene: unknown): T {
  const Ctor = Texture as unknown as new (...args: unknown[]) => T
  // url, scene, noMipmap, invertY, samplingMode, onLoad, onError, buffer, deleteBuffer, format, mimeType, loaderOptions, creationFlags, forcedExtension
  return new Ctor(url, scene, false, true, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, '.png')
}
export interface MatLike {
  diffuseTexture?: Tex | null
  bumpTexture?: Tex | null
  reflectionTexture?: Tex | null
  specularTexture?: Tex | null
  emissiveTexture?: Tex | null
  /** свечение поверх освещённого цвета, а не вместо него */
  useEmissiveAsIllumination?: boolean
  diffuseColor: Color3
  specularColor: Color3
  specularPower: number
  /** хрусталь: прозрачность из альфы атласа, блики и отражения поверх неё, видны дальние грани */
  useAlphaFromDiffuseTexture?: boolean
  useSpecularOverAlpha?: boolean
  useReflectionOverAlpha?: boolean
  backFaceCulling?: boolean
  separateCullingPass?: boolean
  twoSidedLighting?: boolean
  transparencyMode?: number | null
  reflectionFresnelParameters?: Fresnel | null
  /** у CustomMaterial из dice-box: свой код шейдера перед туманом */
  Fragment_Before_Fog?: (code: string) => unknown
  /** у CustomMaterial: свой код после положения вершины в мире */
  Vertex_After_WorldPosComputed?: (code: string) => unknown
}

/**
 * Отражение по карте материала: стандартный материал Babylon прибавляет отражение ко всей
 * поверхности, а эмаль на хроме или краска рядом с металлическим слоем отражать почти не
 * должны. Карта — specularTexture (renderAtlas → Atlas.metal): отражение умножается на её
 * цвет (им же тонируется металл) и долю в альфе. Без specularTexture код ничего не делает.
 */
export const ENAMEL_SHADER = `
#if defined(SPECULARTERM) && defined(SPECULAR) && defined(REFLECTION)
color.rgb -= reflectionColor.rgb * (vec3(1.0) - specularMapColor.rgb * specularMapColor.a);
#endif
#ifdef DIFFUSE
if (vDiffuseUV.x > 5.5) {
  // осколок голографической фольги (shards.ts): радуга тонкой плёнки — по углу взгляда, числу
  // осколка (v) и месту на нём (дробная часть u: полосы поперёк осколка)
  vec3 shardN = normalize(normalW);
  float shardNdv = abs(dot(shardN, viewDirectionW));
  float shardT = fract(vDiffuseUV.y * 3.7 + fract(vDiffuseUV.x) * 0.55 + shardNdv * 1.35) * 6.0;
  // палитра фольги в смоле: изумруд, бирюза, сине-фиолетовый, изумруд, лайм, золото — без красного
  vec3 shardA = vec3(0.05, 0.85, 0.35);
  vec3 shardB = vec3(0.05, 0.75, 0.95);
  float shardI = floor(shardT);
  float shardF = smoothstep(0.0, 1.0, fract(shardT));
  if (vDiffuseUV.x > 7.5) {
    // рубиновая палитра (u ≥ 8): розовые, малиновые, лиловые и серебристые блёстки в алой смоле
    if (shardI < 1.0) { shardA = vec3(1.0, 0.42, 0.68); shardB = vec3(0.92, 0.16, 0.62); }
    else if (shardI < 2.0) { shardA = vec3(0.92, 0.16, 0.62); shardB = vec3(0.62, 0.32, 1.0); }
    else if (shardI < 3.0) { shardA = vec3(0.62, 0.32, 1.0); shardB = vec3(1.0, 0.72, 0.88); }
    else if (shardI < 4.0) { shardA = vec3(1.0, 0.72, 0.88); shardB = vec3(1.0, 0.2, 0.36); }
    else if (shardI < 5.0) { shardA = vec3(1.0, 0.2, 0.36); shardB = vec3(0.88, 0.82, 1.0); }
    else { shardA = vec3(0.88, 0.82, 1.0); shardB = vec3(1.0, 0.42, 0.68); }
  } else if (shardI < 1.0) { shardA = vec3(0.05, 0.85, 0.35); shardB = vec3(0.05, 0.75, 0.95); }
  else if (shardI < 2.0) { shardA = vec3(0.05, 0.75, 0.95); shardB = vec3(0.45, 0.3, 1.0); }
  else if (shardI < 3.0) { shardA = vec3(0.45, 0.3, 1.0); shardB = vec3(0.1, 0.95, 0.55); }
  else if (shardI < 4.0) { shardA = vec3(0.1, 0.95, 0.55); shardB = vec3(0.65, 1.0, 0.15); }
  else if (shardI < 5.0) { shardA = vec3(0.65, 1.0, 0.15); shardB = vec3(1.0, 0.8, 0.15); }
  else { shardA = vec3(1.0, 0.8, 0.15); shardB = vec3(0.05, 0.85, 0.35); }
  vec3 shardHolo = mix(shardA, shardB, shardF);
  // блик: осколок отражает свет сверху слева — вспыхивает почти белым
  vec3 shardL = normalize(vec3(-0.45, 0.8, -0.4));
  float shardGlint = pow(abs(dot(reflect(-viewDirectionW, shardN), shardL)), 24.0);
  float shardFace = pow(shardNdv, 5.0);
  // большую часть времени фольга тёмная, вспыхивает, когда повёрнута к свету или к зрителю
  color.rgb = shardHolo * (0.14 + 0.55 * shardNdv + 1.6 * shardFace) + mix(shardHolo, vec3(1.0), 0.45) * shardGlint * 2.0;
  color.a = clamp(0.5 + 0.45 * shardNdv + shardGlint, 0.0, 1.0);
} else if (vDiffuseUV.x > 1.5) color.a = baseColor.a;
#endif
`
/**
 * Картинка внутри хрусталя (render.ts → withCore). Её вершины помечены сдвигом UV по u
 * (текстура повторяется, рисунок тот же): u > 1.5 — пластинка; прозрачность у неё только из
 * рисунка (ENAMEL_SHADER выше), иначе блики и отражения обводят пустой квадрат рамкой.
 * u > 5.5 — осколки-переливы (shards.ts), их цвет целиком считает шейдер.
 * u > 3.5 — пластинка «смотрит в камеру»: в модели у её вершин лишь смещение (x — вправо,
 * y — вверх), здесь оно разворачивается по осям камеры вокруг центра кубика.
 */
export const CORE_VERTEX = `
#ifdef UV1
if (uv.x > 3.5 && uv.x < 5.5) {
  vec3 coreC = (finalWorld * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float coreK = length(finalWorld[0].xyz);
  vec3 coreR = vec3(view[0][0], view[1][0], view[2][0]);
  vec3 coreU = vec3(view[0][1], view[1][1], view[2][1]);
  worldPos = vec4(coreC + (coreR * positionUpdated.x + coreU * positionUpdated.y) * coreK, 1.0);
#ifdef NORMAL
  vNormalW = -normalize(vec3(view[0][2], view[1][2], view[2][2]));
#endif
}
#endif
`
interface Scene {
  getMaterialByName(name: string): MatLike | null
}

/** Окружение для отражений: у хрома — своё, контрастное (по нему глаз узнаёт зеркало) */
const envKind = new WeakMap<Tex, 'studio' | 'chrome' | 'pearl'>()

/** Карты атласа для материала (адреса картинок): Atlas.metal и Atlas.glow */
export interface FinishMaps {
  metal?: string | null
  glow?: string | null
  /** оттенок отражений хрусталя (DiceDesign.tint) */
  tint?: string | null
}

/** Поставить или убрать текстуру-карту материала (url, scene, noMipmap, invertY, …, forcedExtension — как у карты нормалей) */
function setMap(mat: MatLike, slot: 'specularTexture' | 'emissiveTexture', url: string | null | undefined, Texture: TexCtor | undefined, scene: unknown) {
  if (url && Texture) {
    const tex = mat[slot]
    if (tex) tex.updateURL(url, null, undefined, '.png')
    else mat[slot] = pngTexture(Texture, url, scene)
  } else if (mat[slot]) {
    mat[slot]?.dispose?.()
    mat[slot] = null
  }
}

/**
 * Отделка: матовая, сатин, глянец, металл, хром, хрусталь, перламутр, блёстки, матовое стекло
 * (металлу, хрому, стеклу и перламутру нужно отражение «студии»).
 * maps.metal — карта материала (у хрома и у дизайнов с металлическими слоями): блик и доля
 * отражения берутся из неё, поэтому отражение тогда полное, а делит его шейдер (ENAMEL_SHADER).
 * maps.glow — карта свечения.
 */
export function applyFinish(mat: MatLike, finish: Finish, scene: unknown, maps: FinishMaps = {}) {
  const f = FINISH[finish] ?? FINISH.gloss
  const mapped = !!maps.metal
  applyGlass(mat, finish, maps.tint)
  mat.diffuseColor.copyFromFloats(f.diffuse, f.diffuse, f.diffuse)
  mat.specularColor.copyFromFloats(f.specular, f.specular, f.specular)
  mat.specularPower = f.power
  const Texture = mat.diffuseTexture?.constructor as TexCtor | undefined
  if ((f.reflection > 0 || mapped) && Texture) {
    const kind = finish === 'chrome' ? 'chrome' : finish === 'pearl' ? 'pearl' : 'studio'
    let env = mat.reflectionTexture
    if (!env || envKind.get(env) !== kind) {
      // без мипмапов: у развёртки equirectangular на шве азимута (±π) мип-уровень выбирается
      // неверно, и по изгибам металла бежит пунктир
      env = new Texture(kind === 'chrome' ? chromeStudio() : kind === 'pearl' ? pearlStudio() : studio(), scene, true, false)
      envKind.set(env, kind)
    }
    env.coordinatesMode = 7 // EQUIRECTANGULAR
    env.level = mapped ? 1 : f.reflection
    mat.reflectionTexture = env
  } else mat.reflectionTexture = null
  setMap(mat, 'specularTexture', maps.metal, Texture, scene)
  setMap(mat, 'emissiveTexture', maps.glow, Texture, scene)
  mat.useEmissiveAsIllumination = !!maps.glow
}

/**
 * Хрусталь: альфа атласа — прозрачность (корпус полупрозрачный, числа и слои плотные).
 * Сначала рисуются дальние грани, потом ближние (separateCullingPass) — сквозь стекло видно
 * изнанку дальних граней и пластинку-картинку в центре (она в модели первой — см. withCore).
 */
function applyGlass(mat: MatLike, finish: Finish, tint?: string | null) {
  const on = isGlassy(finish)
  if (mat.diffuseTexture) mat.diffuseTexture.hasAlpha = on
  mat.useAlphaFromDiffuseTexture = on
  mat.useSpecularOverAlpha = on
  mat.useReflectionOverAlpha = on
  mat.backFaceCulling = !on
  mat.separateCullingPass = on
  mat.twoSidedLighting = on
  // 2 — ALPHABLEND; null — как решит Babylon (непрозрачный)
  mat.transparencyMode = on ? 2 : null
  // Френель: в лоб стекло почти не отражает и прозрачно, под углом — зеркалит (отражение поверх
  // прозрачности густеет). Без этого яркая часть «студии» заливает грань белым — мутный пластик,
  // и картинку внутри не видно. left — у краёв, right — в лоб.
  const C = mat.diffuseColor.constructor as new (r: number, g: number, b: number) => Color3
  // перламутр — тот же Френель без прозрачности: в лоб свой цвет, к краям радужный перелив;
  // матовое стекло отражает слабее и мягче
  // оттенок (tint): отражения окрашены цветом стекла — дальние грани не высветляют корпус
  const t = tint && /^#[0-9a-f]{6}$/i.test(tint) ? [1, 3, 5].map((i) => parseInt(tint.slice(i, i + 2), 16) / 255) : [1, 1, 1]
  const fresnel = (left: number, right: number, power: number) => ({
    isEnabled: true,
    leftColor: new C(left * t[0], left * t[1], left * t[2]),
    rightColor: new C(right * t[0], right * t[1], right * t[2]),
    bias: 0.05,
    power,
  })
  mat.reflectionFresnelParameters =
    finish === 'glass' ? fresnel(0.75, 0.03, 3) : finish === 'frost' ? fresnel(0.4, 0.02, 2) : finish === 'pearl' ? fresnel(1, 0.1, 1.6) : null
}

/** Поставить материалу текстуры атласа темы (атлас общий, рисуется один раз) */
async function paintMaterial(mat: MatLike, key: string, design: DiceDesign, scene: unknown): Promise<void> {
  const painted = await paintedTheme(key)
  if (!painted) return
  mat.diffuseTexture?.updateURL(painted.color, null, undefined, '.png')
  if (painted.normal && mat.diffuseTexture) {
    const Texture = mat.diffuseTexture.constructor as TexCtor
    const bump = pngTexture(Texture, painted.normal, scene)
    bump.level = 1
    mat.bumpTexture = bump
  } else mat.bumpTexture = null
  applyFinish(mat, design.finish, scene, { metal: painted.metal, glow: painted.glow, tint: design.tint })
}

const patched = new WeakSet<MatLike>()

/** Вызывается при загрузке моделей dice-box: материалы тем-дизайнов получают свои текстуры */
export function applyDesignMaterials(scene: Scene) {
  for (const [key, entry] of entries) {
    for (const variant of ['light', 'dark']) {
      const mat = scene.getMaterialByName(`${key}_${variant}`)
      if (!mat || patched.has(mat)) continue
      patched.add(mat)
      // до первой отрисовки: потом CustomMaterial шейдер уже не пересобирает
      mat.Fragment_Before_Fog?.(ENAMEL_SHADER)
      mat.Vertex_After_WorldPosComputed?.(CORE_VERTEX)
      void paintMaterial(mat, key, entry.design, scene).catch(() => patched.delete(mat))
    }
  }
}
