/**
 * Дизайн как тема dice-box.
 *
 * Библиотека грузит тему по адресу /assets/themes/<имя>/theme.config.json, а модели —
 * по файлу из конфига и только один раз на имя файла. У каждого дизайна (и каждой его
 * версии) своё имя `vd-…`; конфиг и собранную модель (обычные или кристаллические
 * формы — как выбрано в дизайне) отдаёт перехват fetch, файлов на сервере нет.
 * Текстуры рисуются в браузере, когда библиотека создала материалы темы.
 */
import { chromeStudio, studio } from '../diceMetal'
import { canvasUrl, loadModels, modelFileOf, renderAtlas, type Models } from './render'
import { DIE_KINDS, type DiceDesign, type Finish } from './types'

const PREFIX = 'vd-'
const BASE = '/assets/themes/'

interface Entry {
  design: DiceDesign
  meshJson: string
}
const entries = new Map<string, Entry>()

/** Короткий устойчивый хеш строки */
function hash(s: string): string {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0).toString(36)
}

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
    const mesh = file.meshes.find((m) => m.name === die)
    const collider = file.meshes.find((m) => m.name === `${die}_collider`)
    if (!mesh || !collider) continue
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

/** Зарегистрировать дизайн; вернёт имя темы для dice-box */
export async function prepareDesignTheme(id: string, design: DiceDesign, stamp: string): Promise<string> {
  const key = designThemeKey(id, stamp)
  if (!entries.has(key)) {
    const models = await loadModels(design)
    entries.set(key, { design, meshJson: assemble(models, design) })
  }
  install()
  return key
}

/* ---------- материал ---------- */

interface Color3 {
  copyFromFloats(r: number, g: number, b: number): unknown
}
interface Tex {
  level: number
  coordinatesMode: number
  updateURL(url: string, buffer?: null, onLoad?: () => void, forcedExtension?: string): void
  dispose?(): void
}
type TexCtor = new (...args: unknown[]) => Tex
export interface MatLike {
  diffuseTexture?: Tex | null
  bumpTexture?: Tex | null
  reflectionTexture?: Tex | null
  specularTexture?: Tex | null
  diffuseColor: Color3
  specularColor: Color3
  specularPower: number
  /** у CustomMaterial из dice-box: свой код шейдера перед туманом */
  Fragment_Before_Fog?: (code: string) => unknown
}

/**
 * Отражение по маске: стандартный материал Babylon прибавляет отражение ко всей
 * поверхности, а у хрома эмаль (числа, слои) отражать почти не должна. Маска —
 * specularTexture (её рисует renderAtlas в Atlas.metal): отражение умножается на неё.
 * Без specularTexture код ничего не делает.
 */
export const ENAMEL_SHADER = `
#if defined(SPECULARTERM) && defined(SPECULAR) && defined(REFLECTION)
color.rgb -= reflectionColor.rgb * (vec3(1.0) - specularMapColor.rgb);
#endif
`
interface Scene {
  getMaterialByName(name: string): MatLike | null
}

const FINISH: Record<Finish, { diffuse: number; specular: number; power: number; reflection: number }> = {
  matte: { diffuse: 1, specular: 0.05, power: 6, reflection: 0 },
  satin: { diffuse: 0.95, specular: 0.22, power: 24, reflection: 0.05 },
  gloss: { diffuse: 0.9, specular: 0.7, power: 110, reflection: 0.16 },
  metal: { diffuse: 0.34, specular: 1, power: 220, reflection: 0.95 },
  // рассеянный свет металла уже приглушён в атласе (render.ts), отражение — по маске
  chrome: { diffuse: 1, specular: 1, power: 420, reflection: 1 },
}

/** Окружение для отражений: у хрома — своё, контрастное (по нему глаз узнаёт зеркало) */
const envKind = new WeakMap<Tex, 'studio' | 'chrome'>()

/**
 * Отделка: матовая, сатин, глянец, металл, хром (металлу и хрому нужно отражение «студии»).
 * metal — карта отражения хрома (Atlas.metal) как адрес картинки; у других отделок не нужна.
 */
export function applyFinish(mat: MatLike, finish: Finish, scene: unknown, metal?: string | null) {
  const f = FINISH[finish] ?? FINISH.gloss
  mat.diffuseColor.copyFromFloats(f.diffuse, f.diffuse, f.diffuse)
  mat.specularColor.copyFromFloats(f.specular, f.specular, f.specular)
  mat.specularPower = f.power
  const Texture = mat.diffuseTexture?.constructor as TexCtor | undefined
  if (f.reflection > 0 && Texture) {
    const kind = finish === 'chrome' ? 'chrome' : 'studio'
    let env = mat.reflectionTexture
    if (!env || envKind.get(env) !== kind) {
      // без мипмапов: у развёртки equirectangular на шве азимута (±π) мип-уровень выбирается
      // неверно, и по изгибам металла бежит пунктир
      env = new Texture(kind === 'chrome' ? chromeStudio() : studio(), scene, true, false)
      envKind.set(env, kind)
    }
    env.coordinatesMode = 7 // EQUIRECTANGULAR
    env.level = f.reflection
    mat.reflectionTexture = env
  } else mat.reflectionTexture = null
  if (finish === 'chrome' && metal && Texture) {
    // url, scene, noMipmap, invertY, …, forcedExtension — как у карты нормалей
    if (mat.specularTexture) mat.specularTexture.updateURL(metal, null, undefined, '.png')
    else
      mat.specularTexture = new Texture(metal, scene, false, true, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, '.png')
  } else if (mat.specularTexture) {
    mat.specularTexture.dispose?.()
    mat.specularTexture = null
  }
}

/** Нарисовать атлас и поставить текстуры материалу */
export async function paintMaterial(mat: MatLike, design: DiceDesign, scene: unknown): Promise<void> {
  const models = await loadModels(design)
  const atlas = await renderAtlas(design, models)
  const url = await canvasUrl(atlas.color)
  mat.diffuseTexture?.updateURL(url, null, undefined, '.png')
  if (atlas.normal && mat.diffuseTexture) {
    const Texture = mat.diffuseTexture.constructor as TexCtor
    const normalUrl = await canvasUrl(atlas.normal)
    // url, scene, noMipmap, invertY, samplingMode, onLoad, onError, buffer, deleteBuffer, format, mimeType, loaderOptions, creationFlags, forcedExtension
    const bump = new Texture(
      normalUrl,
      scene,
      false,
      true,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      '.png',
    )
    bump.level = 1
    mat.bumpTexture = bump
  } else mat.bumpTexture = null
  applyFinish(mat, design.finish, scene, atlas.metal ? await canvasUrl(atlas.metal) : null)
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
      void paintMaterial(mat, entry.design, scene).catch(() => patched.delete(mat))
    }
  }
}
