/**
 * Живой рендер сцены на WebGL (PixiJS): земля биома → пути (мосты, лестницы) → тени → объекты →
 * художественные стены с декором → мировой свет. Холст Pixi не в DOM: MapCanvas после render()
 * рисует его в свой 2D-холст под сеткой, жетонами и туманом — камера и тряска совпадают сами.
 *
 * sync() пересобирает дерево, когда сцена, объекты или биом поменялись (по ссылкам);
 * render() ставит камеру и рисует кадр. Ветер (sway.ts) гнёт кроны деревьев каждый кадр.
 */
import { Application, Assets, Container, Graphics, Matrix, Mesh, MeshGeometry, RenderTexture, Sprite, Texture, TilingSprite, type Shader } from 'pixi.js'
import type { BattleMap, MapObject, Pt } from '../maps/types'
import { gridSize } from '../maps/hex'
import { cellsPerTile, defaultDirt, resolveRef, type BiomeSet, type Resolved } from './biome'
import { fieldCanvases, groundMesh, heightCanvas, type FieldStroke } from './ground'
import {
  DEFAULT_CLIFF,
  DEFAULT_FACE,
  FALL_FOAM_PX,
  fallMesh,
  fieldCanvas,
  heightAt,
  reliefField,
  reliefMesh,
  type ReliefField,
  type ReliefParams,
} from './relief'
import { chordOf, crossings, DEFAULT_BRIDGE, DEFAULT_STAIRS, stairSteps, type Chord } from './crossings'
import { cumulative, flatten, sampleAt, slice, strip } from './spline'
import {
  bankCanvas,
  DEFAULT_ROCKS,
  isWater,
  ringCanvas,
  rockGraphics,
  sceneWater,
  setWaterTime,
  WATER_LOOKS,
  WATER_RANGE,
  waterCanvas,
  waterField,
  waterMesh,
  waterRocks,
  type WaterField,
  type WaterRock,
} from './water'
import { DEFAULT_WIND_ANGLE, isPlant, leaflessTree, setSwayTime, swayMesh } from './sway'
import { drawOpening } from './openingArt'
import { isOwn, slotGeom, solidBands } from './openings'
import type { DoorSlot, MapScene, ScenePath, SceneWall } from './types'

export type SceneView = { x: number; y: number; k: number }

/**
 * В разработке картинки сервера (…/media/…) берём через прокси Vite с того же адреса: сервер разрешает
 * CORS только своим доменам, а WebGL без CORS картинку не примет. В сборке — как есть.
 */
export function textureUrl(url: string, dev = import.meta.env.DEV, origin = typeof location === 'undefined' ? '' : location.origin): string {
  if (!dev) return url
  try {
    const u = new URL(url, origin || 'http://localhost')
    return u.origin !== origin && u.pathname.startsWith('/media/') ? `${u.pathname}${u.search}` : url
  } catch {
    return url
  }
}

/** Средний цвет по видимым пикселям (вес — альфа). Пустая/прозрачная картинка → null. */
export function meanColor(rgba: ArrayLike<number>): number | null {
  let r = 0,
    g = 0,
    b = 0,
    n = 0
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const a = rgba[i + 3] / 255
    r += rgba[i] * a
    g += rgba[i + 1] * a
    b += rgba[i + 2] * a
    n += a
  }
  if (n < 1e-3) return null
  return (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n)
}

/**
 * Доля высоты полосы, где она плотная (средняя альфа строки ≥ 45 % от максимума). У троп из паков
 * плотная середина — 25–40 % высоты, остальное — прозрачная рваная кромка.
 */
export function denseBand(rowAlpha: number[]): number {
  const max = Math.max(0, ...rowAlpha)
  if (max <= 0) return 1
  return Math.max(0.15, rowAlpha.filter((a) => a >= max * 0.45).length / rowAlpha.length)
}

function textureBand(t: Texture): number {
  const src = t.source.resource as CanvasImageSource | undefined
  if (!src || typeof document === 'undefined') return 1
  try {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 128
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx) return 1
    ctx.drawImage(src, 0, 0, 64, 128)
    const d = ctx.getImageData(0, 0, 64, 128).data
    const rows: number[] = []
    for (let y = 0; y < 128; y++) {
      let sum = 0
      for (let x = 0; x < 64; x++) sum += d[(y * 64 + x) * 4 + 3]
      rows.push(sum / 64)
    }
    return denseBand(rows)
  } catch {
    return 1
  }
}

/** Средний цвет картинки текстуры: уменьшаем до 32×32 и усредняем. */
function textureMean(t: Texture): number | null {
  const src = t.source.resource as CanvasImageSource | undefined
  if (!src || typeof document === 'undefined') return null
  try {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    ctx.drawImage(src, 0, 0, 32, 32)
    return meanColor(ctx.getImageData(0, 0, 32, 32).data)
  } catch {
    return null
  }
}

/** tile_px по умолчанию у сцены (сервер не даёт 0): им же помечено «как задумано в паке» */
export const DEFAULT_TILE = 512

/** Размер плитки в пикселях карты: заданный вручную или по паку (клеток на плитку × клетка). */
export function tileOf(tilePx: number | null | undefined, res: Pick<Resolved, 'cells' | 'tile_px'>, cellPx: number, fallback: number): number {
  if (tilePx && tilePx !== DEFAULT_TILE) return tilePx
  if (res.cells) return res.cells * cellPx
  return tilePx || res.tile_px || fallback
}

const hex = (c: string | null | undefined, fallback = 0xffffff): number => {
  if (!c) return fallback
  const m = /^#?([0-9a-f]{6})$/i.exec(c.trim())
  return m ? parseInt(m[1], 16) : fallback
}

/** Куски стены без проёмов (дверь, пролом); окно — полупрозрачный кусок. Доли длины 0..1. */
export function wallPieces(wall: Pick<SceneWall, 'doors'>): { from: number; to: number; alpha: number }[] {
  const cuts = [...wall.doors].map((d) => ({ a: Math.min(d.from_t, d.to_t), b: Math.max(d.from_t, d.to_t), kind: d.kind })).sort((x, y) => x.a - y.a)
  const pieces: { from: number; to: number; alpha: number }[] = []
  let pos = 0
  for (const c of cuts) {
    if (c.a > pos) pieces.push({ from: pos, to: c.a, alpha: 1 })
    if (c.kind === 'window') pieces.push({ from: Math.max(pos, c.a), to: c.b, alpha: 0.55 })
    pos = Math.max(pos, c.b)
  }
  if (pos < 1) pieces.push({ from: pos, to: 1, alpha: 1 })
  return pieces
}

/** Выпуклая оболочка (монотонная цепь), против часовой. */
function hull(pts: Pt[]): Pt[] {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y)
  if (p.length < 3) return p
  const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
  const lo: Pt[] = []
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop()
    lo.push(q)
  }
  const up: Pt[] = []
  for (const q of [...p].reverse()) {
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop()
    up.push(q)
  }
  return [...lo.slice(0, -1), ...up.slice(0, -1)]
}

/**
 * Тень стены: каждый отрезок толщиной width, протянутый по вектору d (от солнца), —
 * выпуклая оболочка отрезка и его сдвинутой копии. Многоугольники — по одному на отрезок.
 */
export function wallShadow(part: Pt[], width: number, d: Pt): Pt[][] {
  const out: Pt[][] = []
  const h = width / 2
  for (let i = 0; i + 1 < part.length; i++) {
    const a = part[i]
    const b = part[i + 1]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    if (len < 1e-6) continue
    const nx = (-(b.y - a.y) / len) * h
    const ny = ((b.x - a.x) / len) * h
    const ex = ((b.x - a.x) / len) * h
    const ey = ((b.y - a.y) / len) * h
    // квадратные концы: стыки ломаной без щелей
    const box = [
      { x: a.x + nx - ex, y: a.y + ny - ey },
      { x: a.x - nx - ex, y: a.y - ny - ey },
      { x: b.x + nx + ex, y: b.y + ny + ey },
      { x: b.x - nx + ex, y: b.y - ny + ey },
    ]
    out.push(hull([...box, ...box.map((q) => ({ x: q.x + d.x, y: q.y + d.y }))]))
  }
  return out
}

/** Сцены отличаются только мировым светом (те же земля, пути, стены). */
export function onlyWorldChanged(a: MapScene, b: MapScene): boolean {
  if (a.world === b.world) return false
  const keys = new Set([...Object.keys(a), ...Object.keys(b)] as (keyof MapScene)[])
  for (const key of keys) if (key !== 'world' && a[key] !== b[key]) return false
  return true
}

export class SceneRenderer {
  private app: Application | null = null
  private ready: Promise<void> | null = null
  private root = new Container()
  private ground = new Container()
  private images = new Container()
  /** вода: над землёй, под путями (брод) и рельефом (утёсы над водой) */
  private water = new Container()
  private waterMemo: { strokes: unknown; size: string; field: WaterField; tex: Texture; bank: Texture | null } | null = null
  /** камни в воде и поле кругов вокруг них и объектов в воде; ключ — вода, плотность, рельеф, объекты */
  private ringMemo: { key: unknown[]; rocks: WaterRock[]; tex: Texture | null } | null = null
  /** меши воды, которым каждый кадр двигаем время */
  private waterLive: Mesh<MeshGeometry, Shader>[] = []
  private paths = new Container()
  /** полы помещений: внутри замкнутых стен с флагом room — над путями и рельефом (дом на холме), под тенями и стенами */
  private floors = new Container()
  private relief = new Container()
  /** мосты и лестницы там, где пути пересекают рельеф — над стенками утёсов */
  private crossings = new Container()
  /** поле высот: пересчёт только при смене мазков или размера карты */
  private reliefMemo: { strokes: unknown; size: string; field: ReliefField; tex: Texture } | null = null
  private reliefRt: RenderTexture | null = null
  /** карта водопадов (рельеф × вода): пересчёт при смене мазков рельефа или воды, ширины уступа, размера */
  private fallMemo: { key: unknown[]; rt: RenderTexture; box: { x0: number; y0: number; x1: number; y1: number } } | null = null
  /** тени от солнца: в кадр не рисуются — запекаются в sunShadow для карты освещённости */
  private shadows = new Container()
  private objects = new Container()
  private walls = new Container()
  /** земля, вода, пути, рельеф, мосты, полы и тени — в пределах карты (за край не вылезают) */
  private clip = new Container()
  private clipMask = new Graphics()
  /** деревья на ветру (меши sway.ts); время — общее, ставится в render() */
  private swaying: Mesh<MeshGeometry, Shader>[] = []
  /**
   * Силуэты качающихся крон для запекания теней — уменьшенные: крона на ветру всегда их перекрывает,
   * иначе под ней, где тень вырезана по силуэту в покое, проступают светлые пробелы.
   */
  private swayRest: Sprite[] = []
  private textures = new Map<string, Texture>()
  /** средний цвет текстуры — подложка под полупрозрачную землю (как цвет фона в Dungeondraft) */
  private means = new Map<string, number | null>()
  /** доля плотной середины у полос (троп): ширина пути — видимая ширина */
  private bands = new Map<string, number>()
  /** «высота» травинок по текстуре травы (для смешивания с грунтом путей) */
  private heights = new Map<string, Texture | null>()
  /** поля кисти путей текущей сборки — уничтожаются при следующей */
  private fields: Texture[] = []
  private loading = new Map<string, Promise<Texture | null>>()
  private failed = new Set<string>()
  private refs = new Map<string, Promise<Resolved | null>>()
  private resolved = new Map<string, Resolved | null>()
  private key: { scene?: MapScene; objects?: MapObject[]; layers?: BattleMap['layers']; biome?: BiomeSet | null; size?: string; isDm?: boolean } = {}
  private gen = 0
  private wind = 0
  /**
   * Тени от солнца в мировых координатах (чёрное с альфой, размер карты w×h) и их сила. Кладёт их
   * карта освещённости: затемняет окружающий свет, а свет источников поверх заливает тень, — у
   * факела на закате одна тень, а не две. Внутри помещений солнечных теней нет вовсе.
   */
  sunShadow: { canvas: HTMLCanvasElement; w: number; h: number; alpha: number } | null = null
  /** вызывается, когда догрузилась текстура: надо перерисовать кадр */
  onChange: () => void = () => {}

  get canvas(): HTMLCanvasElement | null {
    return (this.app?.canvas as HTMLCanvasElement | undefined) ?? null
  }

  get animating(): boolean {
    return (this.wind > 0 && this.swaying.length > 0) || this.waterLive.length > 0
  }

  init(): Promise<void> {
    this.ready ??= (async () => {
      const app = new Application()
      await app.init({ width: 4, height: 4, backgroundAlpha: 0, antialias: true, preserveDrawingBuffer: true, autoStart: false, preference: 'webgl' })
      app.ticker.stop()
      this.clip.addChild(this.ground, this.images, this.water, this.paths, this.relief, this.crossings, this.floors, this.shadows)
      this.clip.mask = this.clipMask
      this.root.addChild(this.clip, this.objects, this.walls, this.clipMask)
      this.shadows.visible = false
      app.stage.addChild(this.root)
      this.app = app
      // контекст WebGL потерян и восстановлен (сон Mac, смена видеокарты, нехватка памяти): картинки Pixi
      // догрузит сам, а посчитанное в текстуры-рендеры (рельеф) приходит пустым — пересобрать сцену
      app.renderer.runners.contextChange.add({
        contextChange: () => {
          this.reliefRt = null
          this.reliefMemo = null
          this.waterMemo = null
          this.fallMemo = null
          this.ringMemo = null
          this.invalidate()
          this.onChange()
        },
      })
    })()
    return this.ready
  }

  destroy() {
    this.app?.destroy(true, { children: true })
    this.app = null
  }

  private texture(url: string): Texture | null {
    const have = this.textures.get(url)
    if (have) return have
    if (!this.loading.has(url)) {
      const p = Assets.load<Texture>({ src: textureUrl(url), parser: 'loadTextures', data: { crossOrigin: 'anonymous' } })
        .then((t) => {
          t.source.addressMode = 'repeat'
          t.source.style.update()
          this.means.set(url, textureMean(t))
          this.bands.set(url, textureBand(t))
          this.textures.set(url, t)
          this.onChange()
          return t
        })
        .catch(() => {
          this.failed.add(url)
          this.onChange()
          return null
        })
      this.loading.set(url, p)
    }
    return null
  }

  private ref(ref: string | null | undefined, biome: BiomeSet | null): Resolved | null {
    if (!ref) return null
    const b = biome?.assets[ref]
    if (b)
      return {
        url: b.urls.original,
        tile_px: b.data?.tile_px,
        cells: cellsPerTile(b.data),
        strip_h: b.data?.strip_h,
        w: b.w,
        h: b.h,
        strip: !!(ref.startsWith('paths/') || b.data?.mode === 'path' || b.data?.strip_h),
      }
    const k = `${biome?.id ?? ''}|${ref}`
    if (this.resolved.has(k)) return this.resolved.get(k) ?? null
    if (!this.refs.has(k)) {
      this.refs.set(
        k,
        resolveRef(ref, biome).then((r) => {
          this.resolved.set(k, r)
          if (r) this.onChange()
          return r
        }),
      )
    }
    return null
  }

  /** Пересобрать сцену, если что-то поменялось. */
  sync(map: BattleMap, biome: BiomeSet | null, isDm: boolean, force = false) {
    if (!this.app || !map.scene) return
    const size = `${map.grid.cols}x${map.grid.rows}x${map.grid.cell_px}`
    const k = this.key
    const rest = k.objects === map.objects && k.layers === map.layers && k.biome === biome && k.size === size && k.isDm === isDm
    if (!force && k.scene === map.scene && rest) return
    const sc = map.scene
    // поменялся только мировой свет (время суток): земля и пути те же — пересобрать объекты с тенями
    if (!force && rest && k.scene && onlyWorldChanged(k.scene, sc)) {
      this.key = { ...k, scene: sc }
      this.gen++
      for (const c of [this.water, this.relief, this.crossings, this.shadows, this.objects]) for (const ch of c.removeChildren()) ch.destroy()
      this.dropSway()
      this.buildWater(map, sc)
      this.buildRelief(map, sc)
      this.buildCrossings(map, sc, biome)
      this.buildObjects(map, sc, isDm)
      this.bakeShadows(map, sc)
      return
    }
    this.key = { scene: map.scene, objects: map.objects, layers: map.layers, biome, size, isDm }
    this.gen++
    const bounds = this.mapSize(map)
    this.clipMask.clear().rect(0, 0, bounds.w, bounds.h).fill({ color: 0xffffff })
    for (const c of [this.ground, this.images, this.water, this.paths, this.relief, this.crossings, this.floors, this.shadows, this.objects, this.walls])
      for (const ch of c.removeChildren()) ch.destroy()
    this.dropSway()
    const paths = [...sc.paths].sort((a, b) => a.z - b.z)
    this.buildGround(
      map,
      sc,
      biome,
      paths.filter((p) => this.isSplat(p, biome)),
    )
    this.buildImages(map)
    this.buildWater(map, sc)
    for (const p of paths) this.buildPath(p, biome, map.grid.cell_px)
    this.buildRelief(map, sc)
    this.buildCrossings(map, sc, biome)
    this.buildFloors(sc, biome)
    this.buildObjects(map, sc, isDm)
    for (const w of [...sc.walls_art].sort((a, b) => a.z - b.z)) this.buildWall(w, biome)
    this.bakeShadows(map, sc)
  }

  /**
   * Запечь тени от солнца в маску размером с карту (не больше 1536 px по стороне): тени, затем объекты
   * и стены стирают свою часть — на себя они тень не бросают, как и раньше, когда тени лежали под ними.
   */
  private bakeShadows(map: BattleMap, sc: MapScene) {
    const app = this.app
    const alpha = 0.32 * Math.min(1, sc.world.light_intensity)
    if (!app || !this.shadows.children.length || alpha <= 0.01) {
      this.sunShadow = null
      return
    }
    const { w, h } = this.mapSize(map)
    const rt = RenderTexture.create({ width: w, height: h, resolution: Math.min(1, 1536 / Math.max(w, h)) })
    const layers = [this.ground, this.images, this.water, this.paths, this.relief, this.crossings, this.floors, this.shadows, this.objects, this.walls]
    const vis = layers.map((c) => c.visible)
    const at = { x: this.root.position.x, y: this.root.position.y, k: this.root.scale.x }
    for (const c of layers) c.visible = c === this.shadows || c === this.objects || c === this.walls
    this.objects.blendMode = 'erase'
    for (const m of this.swaying) m.visible = false
    if (this.swayRest.length) this.objects.addChild(...this.swayRest)
    this.walls.blendMode = 'erase'
    this.root.position.set(0, 0)
    this.root.scale.set(1)
    try {
      app.renderer.render({ container: this.root, target: rt, clear: true })
      this.sunShadow = { canvas: app.renderer.extract.canvas({ target: rt }) as HTMLCanvasElement, w, h, alpha }
    } catch {
      this.sunShadow = null
    } finally {
      layers.forEach((c, i) => (c.visible = vis[i]))
      this.objects.blendMode = 'normal'
      for (const m of this.swaying) m.visible = true
      for (const r of this.swayRest) this.objects.removeChild(r)
      this.walls.blendMode = 'normal'
      this.root.position.set(at.x, at.y)
      this.root.scale.set(at.k)
      rt.destroy(true)
    }
  }

  private dropSway() {
    this.swaying = []
    for (const r of this.swayRest) r.destroy()
    this.swayRest = []
  }

  /** Перезапросить сборку после загрузки (текстуры, ссылки). */
  invalidate() {
    this.key = {}
  }

  /** Путь рисуется грунтом в земле (кистью), а не полосой: без текстуры или с текстурой земли. */
  private isSplat(p: ScenePath, biome: BiomeSet | null): boolean {
    if (!p.texture) return true
    const r = this.ref(p.texture, biome)
    return !!r && !r.strip
  }

  private heightOf(url: string, tex: Texture): Texture | null {
    if (this.heights.has(url)) return this.heights.get(url) ?? null
    const src = tex.source.resource as CanvasImageSource | undefined
    const c = src ? heightCanvas(src, tex.source.pixelWidth, tex.source.pixelHeight) : null
    const t = c ? Texture.from(c) : null
    if (t) {
      t.source.addressMode = 'repeat'
      t.source.style.update()
    }
    this.heights.set(url, t)
    return t
  }

  /**
   * Земля: трава биома, вдали — пятна тёмной травы, грунт путей-кистей со смешиванием по травинкам
   * (шейдер ground.ts). Не вышло (нет текстуры, шейдер) — плиткой, как раньше.
   */
  private buildGround(map: BattleMap, sc: MapScene, biome: BiomeSet | null, splat: ScenePath[]) {
    const size = gridSize(map.grid)
    const w = size.w + map.grid.offset_x
    const h = size.h + map.grid.offset_y
    for (const f of this.fields.splice(0)) f.destroy(true)
    const baseKey = sc.ground.base ?? biome?.ground ?? null
    const base = this.ref(baseKey, biome)
    const tex = base ? this.texture(base.url) : null
    if (!tex || !base) {
      const g = new Graphics().rect(0, 0, w, h).fill({ color: hex(sc.ground.tint, 0x5f7f3f) })
      this.ground.addChild(g)
      return
    }
    const tile = tileOf(sc.ground.tile_px, base, map.grid.cell_px, tex.width)
    const mesh = this.groundShader(sc, biome, splat, { w, h, baseKey: baseKey!, base, tex, tile, cell: map.grid.cell_px })
    if (mesh) {
      this.ground.addChild(mesh)
      return
    }
    // запасной путь: плитка поверх среднего цвета (полупрозрачная земля из паков)
    const under = new Graphics().rect(0, 0, w, h).fill({ color: this.means.get(base.url) ?? 0x5f7f3f })
    const t = new TilingSprite({ texture: tex, width: w, height: h })
    t.tileScale.set(tile / tex.width)
    if (sc.ground.tint) under.tint = t.tint = hex(sc.ground.tint)
    this.ground.addChild(under, t)
  }

  private groundShader(
    sc: MapScene,
    biome: BiomeSet | null,
    splat: ScenePath[],
    g: { w: number; h: number; baseKey: string; base: Resolved; tex: Texture; tile: number; cell: number },
  ): Mesh<MeshGeometry, Shader> | null {
    const cell = g.cell
    const height = this.heightOf(g.base.url, g.tex)
    if (!height) return null
    // тёмная трава: пара к базе («…_base» → «…_detail») в том же биоме
    const detailKey = g.baseKey.includes('_base') ? g.baseKey.replace('_base', '_detail') : null
    const detailRes = detailKey && biome?.assets[detailKey] ? this.ref(detailKey, biome) : null
    const detail = detailRes ? this.texture(detailRes.url) : null
    // грунт путей: текстура первого пути с текстурой земли, иначе грунт биома
    const dirtKey = splat.find((p) => p.texture)?.texture ?? defaultDirt(biome)
    const dirtRes = splat.length ? this.ref(dirtKey, biome) : null
    const dirt = dirtRes ? this.texture(dirtRes.url) : null
    if (splat.length && dirtKey && !dirt && dirtRes) return null // грунт ещё грузится
    const strokes: FieldStroke[] = splat.map((p) => ({
      poly: flatten(p.points, p.closed),
      closed: p.closed,
      width: p.width,
      // «ширина края»: доля ширины пути, на которой грунт рвётся травинками (узкая —
      // иначе край расползается брызгами и островками травы посреди грунта)
      soft: Math.max(3, p.width * (0.05 + 0.2 * Math.min(1, Math.max(0, p.edge_soft)))),
    }))
    const fc = fieldCanvases(strokes, g.w, g.h)
    if (!fc) return null
    const field = Texture.from(fc.field)
    const near = Texture.from(fc.near)
    this.fields.push(field, near)
    try {
      return groundMesh(
        { grass: g.tex, detail, dirt: splat.length ? dirt : null, height, field, near },
        {
          mapW: g.w,
          mapH: g.h,
          tileGrass: g.tile,
          tileDetail: detailRes ? tileOf(sc.ground.tile_px, detailRes, cell, g.tile) : g.tile,
          tileDirt: dirtRes ? tileOf(DEFAULT_TILE, dirtRes, cell, g.tile) : g.tile,
          grassUnder: this.means.get(g.base.url) ?? 0x5f7f3f,
          dirtUnder: (dirtRes && this.means.get(dirtRes.url)) || 0xb08a55,
          tint: hex(sc.ground.tint, 0xffffff),
          fieldOrigin: { x: 0, y: 0 },
          fieldSize: { x: fc.field.width / fc.scale, y: fc.field.height / fc.scale },
        },
      )
    } catch {
      return null
    }
  }

  /**
   * Рельеф: утёсы из мазков кисти высот. Шейдер дорогой (лучи по полю), поэтому
   * считается один раз в текстуру размером с карту; кадр рисует готовую картинку.
   */
  private buildRelief(map: BattleMap, sc: MapScene) {
    const strokes = sc.relief?.strokes ?? []
    if (!strokes.length || !this.app) {
      this.dropRelief()
      return
    }
    const memo = this.fieldOf(map, sc)!
    const { w, h } = this.mapSize(map)
    const mesh = reliefMesh(memo.tex, this.reliefParams(map, sc, memo.field))
    const res2 = Math.min(1, 4096 / Math.max(w, h))
    if (!this.reliefRt || this.reliefRt.width !== w || this.reliefRt.height !== h || this.reliefRt.source.resolution !== res2) {
      this.reliefRt?.destroy(true)
      this.reliefRt = RenderTexture.create({ width: w, height: h, resolution: res2 })
    }
    this.app.renderer.render({ container: mesh, target: this.reliefRt, clear: true })
    mesh.destroy()
    this.relief.addChild(new Sprite(this.reliefRt))
  }

  /** Параметры шейдера рельефа: размер, ширина уступа, палитра, солнце, вода сцены */
  private reliefParams(map: BattleMap, sc: MapScene, field: ReliefField): ReliefParams {
    const { w, h } = this.mapSize(map)
    const world = sc.world
    const ppf = map.grid.cell_px / Math.max(1, map.grid.feet_per_cell || 5)
    const ang = (world.shadow_angle * Math.PI) / 180
    const wm = sceneWater(sc.water) ? this.waterMemo : null
    return {
      mapW: w,
      mapH: h,
      field,
      ppf,
      face: sc.relief?.face ?? DEFAULT_FACE,
      style: sc.relief?.cliff || DEFAULT_CLIFF,
      sun: { x: Math.cos(ang), y: Math.sin(ang) },
      shadowK: world.shadow_length > 0 ? ppf * world.shadow_length * 0.5 : 0,
      shadowA: 0.4 * Math.min(1, world.light_intensity),
      water: wm ? { tex: wm.tex, w: wm.field.gw * wm.field.texel, h: wm.field.gh * wm.field.texel, range: WATER_RANGE } : null,
    }
  }

  /**
   * Водопады: где вода лежит на уступе рельефа — падение, у подножия — пена. Считается шейдером рельефа
   * раз в текстуру размером с рамку воды (не больше 2048 px по стороне); водный шейдер её только анимирует.
   */
  private buildFalls(map: BattleMap, sc: MapScene, wm: NonNullable<SceneRenderer['waterMemo']>) {
    const relief = this.fieldOf(map, sc)
    const box = wm.field.box
    if (!relief || !box || !this.app) {
      this.dropFalls()
      return null
    }
    const key = [relief.strokes, wm.strokes, wm.size, sc.relief?.face ?? DEFAULT_FACE]
    const m = this.fallMemo
    if (!m || m.key.length !== key.length || m.key.some((k, i) => k !== key[i])) {
      this.dropFalls()
      const bw = box.x1 - box.x0
      const bh = box.y1 - box.y0
      const rt = RenderTexture.create({ width: bw, height: bh, resolution: Math.min(1, 2048 / Math.max(bw, bh)) })
      const mesh = fallMesh(relief.tex, this.reliefParams(map, sc, relief.field), box)
      this.app.renderer.render({ container: mesh, target: rt, clear: true })
      mesh.destroy()
      this.fallMemo = { key, rt, box }
    }
    return { tex: this.fallMemo!.rt, box: this.fallMemo!.box, foam: FALL_FOAM_PX }
  }

  private dropFalls() {
    this.fallMemo?.rt.destroy(true)
    this.fallMemo = null
  }

  /** Вода из мазков: поле расстояний до берега (кэш по мазкам и размеру), меш с волнами */
  private buildWater(map: BattleMap, sc: MapScene) {
    this.waterLive = []
    const wt = sceneWater(sc.water)
    if (!wt) {
      this.waterMemo?.tex.destroy(true)
      this.waterMemo?.bank?.destroy(true)
      this.waterMemo = null
      this.dropFalls()
      this.dropRings()
      return
    }
    const { w, h } = this.mapSize(map)
    const sizeKey = `${w}x${h}`
    let memo = this.waterMemo
    if (!memo || memo.strokes !== wt.strokes || memo.size !== sizeKey) {
      memo?.tex.destroy(true)
      memo?.bank?.destroy(true)
      const field = waterField(wt.strokes, w, h)
      const tex = Texture.from(waterCanvas(field))
      tex.source.scaleMode = 'linear'
      const bc = bankCanvas(field)
      const bank = bc ? Texture.from(bc) : null
      if (bank) bank.source.scaleMode = 'linear'
      memo = this.waterMemo = { strokes: wt.strokes, size: sizeKey, field, tex, bank }
    }
    const world = sc.world
    const ang = (world.shadow_angle * Math.PI) / 180
    const sun = { x: Math.cos(ang), y: Math.sin(ang) }
    const rings = this.buildRings(map, sc, memo, wt.rocks ?? DEFAULT_ROCKS)
    const mesh = waterMesh(memo.tex, {
      field: memo.field,
      bank: memo.bank,
      rings: rings.tex,
      fall: this.buildFalls(map, sc, memo),
      look: WATER_LOOKS[wt.style ?? 'lake'] ?? WATER_LOOKS.lake,
      waves: wt.waves ?? 1,
      sun,
      light: Math.min(1, world.light_intensity) * (world.shadow_length > 0 ? 1 : 0.35),
    })
    if (!mesh) return
    this.water.addChild(mesh)
    this.waterLive.push(mesh)
    if (rings.rocks.length) this.water.addChild(rockGraphics(rings.rocks, sun))
  }

  /**
   * Камни в воде (сами раскладываются по плотности, не у края рельефа — там водопады) и поле кругов
   * на воде вокруг них и вокруг объектов, чей центр стоит в воде.
   */
  private buildRings(map: BattleMap, sc: MapScene, wm: NonNullable<SceneRenderer['waterMemo']>, density: number) {
    const key = [wm.strokes, wm.size, density, sc.relief?.strokes, map.objects, map.grid.cell_px]
    const old = this.ringMemo
    if (old && old.key.length === key.length && old.key.every((v, i) => v === key[i])) return old
    old?.tex?.destroy(true)
    const relief = this.fieldOf(map, sc)?.field
    const cell = map.grid.cell_px
    const avoid = relief
      ? (x: number, y: number) => {
          const h = heightAt(relief, { x, y })
          const R = cell * 0.9
          for (const [dx, dy] of [
            [R, 0],
            [-R, 0],
            [0, R],
            [0, -R],
            [R * 0.7, R * 0.7],
            [-R * 0.7, R * 0.7],
            [R * 0.7, -R * 0.7],
            [-R * 0.7, -R * 0.7],
          ])
            if (heightAt(relief, { x: x + dx, y: y + dy }) !== h) return true
          return false
        }
      : undefined
    const rocks = waterRocks(wm.field, density, cell, avoid)
    const sources: { x: number; y: number; r: number }[] = [...rocks]
    for (const o of map.objects) if (isWater(wm.field, o)) sources.push({ x: o.x, y: o.y, r: Math.min(o.w, o.h) * (o.scale ?? 1) * 0.42 })
    const rc = ringCanvas(wm.field, sources)
    const tex = rc ? Texture.from(rc) : null
    if (tex) tex.source.scaleMode = 'linear'
    this.ringMemo = { key, rocks, tex }
    return this.ringMemo
  }

  private dropRings() {
    this.ringMemo?.tex?.destroy(true)
    this.ringMemo = null
  }

  private mapSize(map: BattleMap) {
    const size = gridSize(map.grid)
    return { w: size.w + map.grid.offset_x, h: size.h + map.grid.offset_y }
  }

  /** Поле высот сцены (кэш по ссылке на мазки и размеру карты); мазков нет — null */
  private fieldOf(map: BattleMap, sc: MapScene) {
    const strokes = sc.relief?.strokes ?? []
    if (!strokes.length) return null
    const { w, h } = this.mapSize(map)
    const sizeKey = `${w}x${h}`
    let memo = this.reliefMemo
    if (!memo || memo.strokes !== strokes || memo.size !== sizeKey) {
      memo?.tex.destroy(true)
      const field = reliefField(strokes, w, h)
      const tex = Texture.from(fieldCanvas(field))
      tex.source.scaleMode = 'nearest'
      memo = this.reliefMemo = { strokes, size: sizeKey, field, tex }
    }
    return memo
  }

  /**
   * Мосты и лестницы на путях через рельеф (scene/crossings): на лету из поля высот, по прямой хорде
   * от входа до выхода — мост не гнётся за дорогой. Рисуются ассетами (стиль — scene.relief.bridge/stairs):
   * полоса — тянется вдоль пролёта, цельная картинка — растягивается на пролёт. Под мостом — тень силуэта
   * по солнцу: длина по высоте настила над низиной. Рисованные доски — только пока ассет не загрузился.
   */
  private buildCrossings(map: BattleMap, sc: MapScene, biome: BiomeSet | null) {
    const memo = this.fieldOf(map, sc)
    if (!memo || !sc.paths.length) return
    const cell = map.grid.cell_px
    const ppf = cell / Math.max(1, map.grid.feet_per_cell || 5)
    const facePx = (sc.relief?.face ?? DEFAULT_FACE) * ppf
    const world = sc.world
    const ang = (world.shadow_angle * Math.PI) / 180
    const shade = new Container()
    const top = new Container()
    const bridgeStyle = this.ref(sc.relief?.bridge || DEFAULT_BRIDGE, biome)
    const stairStyle = this.ref(sc.relief?.stairs || DEFAULT_STAIRS, biome)
    const bridgeTex = bridgeStyle ? this.texture(bridgeStyle.url) : null
    const stairTex = stairStyle ? this.texture(stairStyle.url) : null
    for (const p of [...sc.paths].sort((a, b) => a.z - b.z)) {
      const poly = flatten(p.points, p.closed)
      if (poly.length < 2) continue
      const acc = cumulative(poly)
      const total = acc[acc.length - 1]
      // ручные мосты и лестницы пути важнее: там свои не ставим
      const manual = p.segments.map((x) => [Math.min(x.from_t, x.to_t) * total, Math.max(x.from_t, x.to_t) * total])
      for (const c of crossings(poly, memo.field, { cell, ppf, facePx })) {
        if (manual.some(([a, b]) => c.d0 < b && c.d1 > a)) continue
        const ch = chordOf(poly, c.d0, c.d1)
        if (ch.len < 2) continue
        if (c.kind === 'bridge') {
          const width = p.width * 1.35
          const deck = bridgeTex ? this.bridgeOf(ch, width, bridgeTex) : this.planks([ch.a, ch.b], width, cell)
          top.addChild(deck)
          if (bridgeTex && world.shadow_length > 0) {
            const len = (c.deck - c.ground) * ppf * world.shadow_length * 0.5
            const sil = this.bridgeOf(ch, width, bridgeTex)
            sil.tint = 0x000000
            sil.position.set(sil.position.x + Math.cos(ang) * len, sil.position.y + Math.sin(ang) * len)
            shade.addChild(sil)
          }
        } else {
          const width = p.width * 1.1
          // сверху вниз: ступени темнеют к низу
          const down = heightAt(memo.field, ch.a) >= heightAt(memo.field, ch.b)
          const [hi, lo] = down ? [ch.a, ch.b] : [ch.b, ch.a]
          top.addChild(stairTex && stairStyle ? this.stairsOf(hi, lo, width, stairTex, stairStyle.url) : this.steps([hi, lo], width, cell))
        }
      }
    }
    if (shade.children.length) {
      shade.alpha = 0.32 * Math.min(1, world.light_intensity)
      this.crossings.addChild(shade)
    } else shade.destroy()
    if (top.children.length) this.crossings.addChild(top)
    else top.destroy()
  }

  /**
   * Мост-ассет на хорде. Полоса (шире, чем выше) — длина вдоль пролёта, повтор по длине с её пропорциями;
   * цельная картинка (выше, чем шире: мост «стоит» в ассете) — одна, растянута на пролёт.
   */
  private bridgeOf(ch: Chord, width: number, tex: Texture): Container {
    const box = new Container()
    if (tex.height > tex.width) {
      const s = new Sprite(tex)
      s.anchor.set(0.5)
      s.width = width
      s.height = ch.len
      s.rotation = ch.angle + Math.PI / 2
      box.addChild(s)
    } else {
      const mesh = this.ribbon([ch.a, ch.b], width, tex, false, (tex.width / tex.height) * width)
      if (mesh) box.addChild(mesh)
    }
    // у спрайта центр в нуле — ставим контейнер в середину пролёта, у меша координаты уже мировые
    if (tex.height > tex.width) box.position.set((ch.a.x + ch.b.x) / 2, (ch.a.y + ch.b.y) / 2)
    return box
  }

  /** Лестница-ассет: ступень — полоса поперёк спуска на всю ширину, глубина — по пропорциям полосы. */
  private stairsOf(hi: Pt, lo: Pt, width: number, tex: Texture, url: string): Container {
    const box = new Container()
    // у полосы ступени плотная только середина (band), края прозрачные: ступени смыкаются плотной частью
    const band = Math.max(0.15, Math.min(1, this.bands.get(url) ?? 1))
    const depth = Math.max(6, ((tex.height * band) / tex.width) * width)
    const list = stairSteps(hi, lo, depth)
    list.forEach((st, i) => {
      const s = new Sprite(tex)
      s.anchor.set(0.5)
      s.width = width
      s.height = (st.depth / band) * 1.06
      s.rotation = st.angle + Math.PI / 2
      s.position.set(st.p.x, st.p.y)
      const k = 1 - 0.28 * (list.length > 1 ? i / (list.length - 1) : 0)
      const v = Math.round(255 * k)
      s.tint = (v << 16) | (v << 8) | v
      box.addChild(s)
    })
    return box
  }

  private dropRelief() {
    this.dropFalls()
    this.reliefMemo?.tex.destroy(true)
    this.reliefMemo = null
    this.reliefRt?.destroy(true)
    this.reliefRt = null
  }

  /** Картинки-слои старой карты (фон, пол) — над землёй, под путями и объектами. */
  private buildImages(map: BattleMap) {
    for (const l of [...map.layers].filter((x) => x.kind === 'background' || x.kind === 'floor').sort((a, b) => a.z - b.z)) {
      const tex = l.image_url ? this.texture(l.image_url) : null
      if (!tex) continue
      const s = new Sprite(tex)
      s.anchor.set(0.5)
      s.width = l.w
      s.height = l.h
      s.position.set(l.x + l.w / 2, l.y + l.h / 2)
      s.rotation = (l.rotation * Math.PI) / 180
      s.alpha = l.opacity
      this.images.addChild(s)
    }
  }

  /** Меш-полоса вдоль ломаной: u — по длине (повтор), v — поперёк. */
  private ribbon(poly: Pt[], width: number, tex: Texture, closed: boolean, repeatLen: number): Mesh<MeshGeometry> | null {
    if (poly.length < 2) return null
    const { left, right } = strip(poly, width, closed)
    const acc = cumulative(poly)
    const n = poly.length
    const positions = new Float32Array(n * 4)
    const uvs = new Float32Array(n * 4)
    const indices = new Uint32Array((n - 1) * 6)
    for (let i = 0; i < n; i++) {
      positions.set([left[i].x, left[i].y, right[i].x, right[i].y], i * 4)
      const u = acc[i] / repeatLen
      uvs.set([u, 0, u, 1], i * 4)
    }
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2
      indices.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6)
    }
    const geometry = new MeshGeometry({ positions, uvs, indices })
    return new Mesh({ geometry, texture: tex })
  }

  /** Пол помещения: контур замкнутой стены залит тайлящейся текстурой, плитка — floor_tile_px. */
  private buildFloors(sc: MapScene, biome: BiomeSet | null) {
    // пол пространства внутри стен (scene.interiors) — под полами замкнутых стен-«помещений»
    for (const it of sc.interiors ?? []) {
      if (!it.floor || it.points.length < 3) continue
      const res = this.ref(it.floor, biome)
      const tex = res ? this.texture(res.url) : null
      if (!tex) continue
      const tile = it.floor_tile_px ?? 256
      const g = new Graphics()
      g.poly(
        it.points.flatMap((q) => [q.x, q.y]),
        true,
      ).fill({ texture: tex, color: 0xffffff, matrix: new Matrix().scale(tile / tex.width, tile / tex.height), textureSpace: 'global' })
      this.floors.addChild(g)
    }
    for (const w of [...sc.walls_art].sort((a, b) => a.z - b.z)) {
      if (!w.room || !w.floor || !w.closed) continue
      const res = this.ref(w.floor, biome)
      const tex = res ? this.texture(res.url) : null
      const poly = flatten(w.points, true)
      if (!tex || poly.length < 3) continue
      const tile = w.floor_tile_px ?? 256
      const g = new Graphics()
      g.poly(
        poly.flatMap((q) => [q.x, q.y]),
        true,
      ).fill({ texture: tex, color: 0xffffff, matrix: new Matrix().scale(tile / tex.width, tile / tex.height), textureSpace: 'global' })
      this.floors.addChild(g)
    }
  }

  private buildPath(p: ScenePath, biome: BiomeSet | null, cell: number) {
    const poly = flatten(p.points, p.closed)
    if (poly.length < 2) return
    const res = this.ref(p.texture, biome)
    const tex = res ? this.texture(res.url) : null
    const box = new Container()
    box.alpha = p.opacity
    if (this.isSplat(p, biome)) {
      // грунт пути — в земле (кисть и смешивание по травинкам), здесь только мосты и лестницы
    } else if (res?.strip && tex) {
      // полоса пути: плотная середина текстуры — ширина пути, кромка — сверх неё; длина повтора хранит пропорции
      const full = p.width / (this.bands.get(res.url) ?? 1)
      const repeat = (tex.width / tex.height) * full
      const mesh = this.ribbon(poly, full, tex, p.closed, repeat)
      if (mesh) box.addChild(mesh)
    } else {
      const g = new Graphics()
      g.moveTo(poly[0].x, poly[0].y)
      for (const q of poly.slice(1)) g.lineTo(q.x, q.y)
      g.stroke({ width: p.width, color: 0xb08a55, alpha: 0.85, cap: 'round', join: 'round' })
      box.addChild(g)
    }
    // мосты и лестницы поверх пути
    const acc = cumulative(poly)
    const total = acc[acc.length - 1]
    for (const s of p.segments) {
      const d0 = Math.min(s.from_t, s.to_t) * total
      const d1 = Math.max(s.from_t, s.to_t) * total
      if (d1 - d0 < 2) continue
      // по прямой, как и автоматические: стиль сегмента, иначе — по умолчанию
      const ch = chordOf(poly, d0, d1)
      const style = this.ref(s.style_key || (s.kind === 'bridge' ? DEFAULT_BRIDGE : DEFAULT_STAIRS), biome)
      const stex = style ? this.texture(style.url) : null
      const width = p.width * (s.kind === 'bridge' ? 1.35 : 1.1)
      if (s.kind === 'bridge') box.addChild(stex ? this.bridgeOf(ch, width, stex) : this.planks([ch.a, ch.b], width, cell))
      else box.addChild(stex && style ? this.stairsOf(ch.a, ch.b, width, stex, style.url) : this.steps([ch.a, ch.b], width, cell))
    }
    this.paths.addChild(box)
  }

  /** Мост без ассета: настил из досок поперёк и перила по краям. */
  private planks(raw: Pt[], width: number, cell: number): Graphics {
    const g = new Graphics()
    const part = raw
    const acc = cumulative(part)
    const len = acc[acc.length - 1]
    const step = Math.max(8, cell * 0.22)
    const rail = Math.max(3, cell * 0.08)
    const line = (w: number, color: number) => {
      g.moveTo(part[0].x, part[0].y)
      for (const q of part.slice(1)) g.lineTo(q.x, q.y)
      g.stroke({ width: w, color, join: 'round', cap: 'butt' })
    }
    // перила — тёмная обводка под настилом; всё линиями с круглыми стыками: на изломе пути не выворачивается
    line(width + rail, 0x4a311b)
    line(width - rail, 0x6b4a2b)
    for (let d = step / 2; d < len; d += step) {
      const { p, angle } = sampleAt(part, acc, d)
      const half = width / 2 - rail
      const nx = -Math.sin(angle) * half
      const ny = Math.cos(angle) * half
      g.moveTo(p.x + nx, p.y + ny).lineTo(p.x - nx, p.y - ny)
    }
    g.stroke({ width: step * 0.78, color: 0xa87a48 })
    return g
  }

  /** Лестница без ассета: ступени, темнее к концу (вниз). */
  private steps(part: Pt[], width: number, cell: number): Graphics {
    const g = new Graphics()
    const acc = cumulative(part)
    const len = acc[acc.length - 1]
    const step = Math.max(10, cell * 0.3)
    const count = Math.max(1, Math.floor(len / step))
    for (let i = 0; i < count; i++) {
      const { p, angle } = sampleAt(part, acc, (i + 0.5) * (len / count))
      const nx = -Math.sin(angle) * (width / 2)
      const ny = Math.cos(angle) * (width / 2)
      const shade = 0xb8b2a4 - Math.round((i / count) * 0x30) * 0x010101
      g.moveTo(p.x + nx, p.y + ny)
        .lineTo(p.x - nx, p.y - ny)
        .stroke({ width: (len / count) * 0.86, color: shade })
    }
    return g
  }

  /** Тени стен-сплайнов от солнца: длина — по высоте стены. */
  private buildWallShadows(sc: MapScene, ppf: number) {
    const w = sc.world
    if (w.shadow_length <= 0) return
    const ang = (w.shadow_angle * Math.PI) / 180
    const g = new Graphics()
    let any = false
    for (const wall of sc.walls_art) {
      const hft = wall.height_ft ?? 10
      if (hft <= 0) continue
      const poly = flatten(wall.points, wall.closed)
      if (poly.length < 2) continue
      const acc = cumulative(poly)
      const total = acc[acc.length - 1]
      if (total <= 0) continue
      const len = hft * ppf * w.shadow_length * 0.5
      const d = { x: Math.cos(ang) * len, y: Math.sin(ang) * len }
      for (const pc of wallPieces(wall)) {
        if (pc.alpha < 1) continue
        const part = pc.from === 0 && pc.to === 1 ? (wall.closed ? [...poly, poly[0]] : poly) : slice(poly, acc, pc.from * total, pc.to * total)
        for (const q of wallShadow(part, wall.width, d)) {
          g.poly(q.flatMap((v) => [v.x, v.y])).fill({ color: 0x000000 })
          any = true
        }
      }
      // над дверью перемычка, у окна кладка под и над ним: их тень — полоса поодаль от стены, от
      // высоты низа до высоты верха; дальний край тени идёт ровно по всей стене
      const per = len / hft
      for (const slot of wall.doors) {
        const bands = solidBands(slot, hft)
        if (!bands.length) continue
        const part = slice(poly, acc, Math.min(slot.from_t, slot.to_t) * total, Math.max(slot.from_t, slot.to_t) * total)
        for (const [h0, h1] of bands) {
          const o = { x: Math.cos(ang) * h0 * per, y: Math.sin(ang) * h0 * per }
          const span = { x: Math.cos(ang) * (h1 - h0) * per, y: Math.sin(ang) * (h1 - h0) * per }
          for (const q of wallShadow(
            part.map((v) => ({ x: v.x + o.x, y: v.y + o.y })),
            wall.width,
            span,
          )) {
            g.poly(q.flatMap((v) => [v.x, v.y])).fill({ color: 0x000000 })
            any = true
          }
        }
      }
    }
    // помещение под крышей — тень от всего здания (крыша на высоте его стен): солнце не проходит
    // насквозь через открытые двери и окна
    for (const room of sc.interiors ?? []) {
      if (room.roof === false || room.points.length < 3) continue
      const lv = room.level_id ?? null
      const hft = Math.max(0, ...sc.walls_art.filter((x) => (x.level_id ?? null) === lv).map((x) => x.height_ft ?? 10)) || 10
      const len = hft * ppf * w.shadow_length * 0.5
      const d = { x: Math.cos(ang) * len, y: Math.sin(ang) * len }
      const pts = room.points
      g.poly(pts.flatMap((v) => [v.x, v.y])).fill({ color: 0x000000 })
      g.poly(pts.flatMap((v) => [v.x + d.x, v.y + d.y])).fill({ color: 0x000000 })
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]
        const q = pts[(i + 1) % pts.length]
        g.poly([p.x, p.y, q.x, q.y, q.x + d.x, q.y + d.y, p.x + d.x, p.y + d.y]).fill({ color: 0x000000 })
      }
      any = true
    }
    if (any) this.shadows.addChild(g)
    else g.destroy()
  }

  private buildObjects(map: BattleMap, sc: MapScene, isDm: boolean) {
    const w = sc.world
    this.buildWallShadows(sc, map.grid.cell_px / Math.max(1, map.grid.feet_per_cell || 5))
    const ang = (w.shadow_angle * Math.PI) / 180
    const objs = map.objects.filter((o) => isDm || !o.hidden).sort((a, b) => a.z - b.z || a.y - b.y)
    const wa = ((w.wind_angle ?? DEFAULT_WIND_ANGLE) * Math.PI) / 180
    const wind = { x: Math.cos(wa), y: Math.sin(wa) }
    for (const o of objs) {
      const tex = o.image_url ? this.texture(o.image_url) : null
      const scale = o.scale ?? 1
      const sw = o.w * scale
      const sh = o.h * scale
      if (!tex) {
        const g = new Graphics().rect(-sw / 2, -sh / 2, sw, sh).fill({ color: 0x785a3c, alpha: 0.5 })
        g.position.set(o.x, o.y)
        g.rotation = (o.rotation * Math.PI) / 180
        this.objects.addChild(g)
        continue
      }
      const make = () => {
        const s = new Sprite(tex)
        s.anchor.set(0.5)
        s.width = sw
        s.height = sh
        if (o.flip_x) s.scale.x *= -1
        s.rotation = (o.rotation * Math.PI) / 180
        return s
      }
      if ((o.shadow ?? 'auto') === 'auto' && w.shadow_length > 0) {
        const s = make()
        const off = Math.min(sw, sh) * 0.12 * w.shadow_length
        s.position.set(o.x + Math.cos(ang) * off, o.y + Math.sin(ang) * off)
        s.tint = 0x000000
        this.shadows.addChild(s)
      }
      const rot = (o.rotation * Math.PI) / 180
      const s: Sprite | Mesh<MeshGeometry, Shader> =
        // качаются только растения: флаг мог остаться у мебели со старых карт («деревянный» стол)
        o.sway && w.wind_strength > 0 && isPlant(`${o.name} ${o.biome_key ?? ''}`)
          ? swayMesh(tex, {
              w: sw,
              h: sh,
              x: o.x,
              y: o.y,
              rotation: rot,
              flip: !!o.flip_x,
              wind,
              strength: w.wind_strength,
              leaf: leaflessTree(o.name) ? 0.25 : 1,
            })
          : make()
      if (s instanceof Mesh) {
        s.rotation = rot
        if (o.flip_x) s.scale.x = -1
        this.swaying.push(s)
        // крона всегда чуть наклонена по ветру и ходит вокруг наклона (sway.ts): силуэт для теней сдвинут
        // на средний наклон и вырезан ступенями — середина целиком, к краю всё слабее: качаясь, крона
        // не открывает резких светлых пробелов, а её собственный край затеняется мягко
        const ws = Math.sqrt(w.wind_strength)
        const R = Math.min(sw, sh) / 2
        for (const [shrink, alpha] of [
          [0.24, 1],
          [0.15, 0.45],
          [0.07, 0.45],
          [0, 0.4],
        ]) {
          const rest = make()
          const k = 1 - Math.min(0.3, shrink * ws)
          rest.position.set(o.x + wind.x * R * 0.035 * ws, o.y + wind.y * R * 0.035 * ws)
          rest.scale.set(rest.scale.x * k, rest.scale.y * k)
          rest.alpha = alpha
          this.swayRest.push(rest)
        }
      }
      s.position.set(o.x, o.y)
      if (o.tint) s.tint = hex(o.tint)
      if (o.hidden) s.alpha = 0.5
      this.objects.addChild(s)
    }
    this.wind = w.wind_strength
  }

  private buildWall(wall: SceneWall, biome: BiomeSet | null) {
    const poly = flatten(wall.points, wall.closed)
    if (poly.length < 2) return
    const acc = cumulative(poly)
    const total = acc[acc.length - 1]
    if (total <= 0) return
    // куски без проёмов door/gap; окно рисуем полупрозрачным
    const cuts = [...wall.doors].map((d) => ({ a: Math.min(d.from_t, d.to_t), b: Math.max(d.from_t, d.to_t), kind: d.kind }))
    const pieces = wallPieces(wall)
    const res = this.ref(wall.texture, biome)
    const tex = res ? this.texture(res.url) : null
    const box = new Container()
    for (const pc of pieces) {
      const part = pc.from === 0 && pc.to === 1 ? poly : slice(poly, acc, pc.from * total, pc.to * total)
      const closed = wall.closed && pc.from === 0 && pc.to === 1
      let shape: Container | null = null
      if (tex) shape = this.ribbon(part, wall.width, tex, closed, (tex.width / tex.height) * wall.width)
      else {
        const g = new Graphics()
        g.moveTo(part[0].x, part[0].y)
        for (const q of part.slice(1)) g.lineTo(q.x, q.y)
        g.stroke({ width: wall.width, color: hex(wall.tint, 0x8a8478), cap: 'square', join: 'miter' })
        g.stroke({ width: Math.max(1.5, wall.width * 0.12), color: 0x2b261f, alpha: 0.5 })
        shape = g
      }
      if (!shape) continue
      shape.alpha = pc.alpha
      if (tex && wall.tint) (shape as Mesh<MeshGeometry>).tint = hex(wall.tint)
      box.addChild(shape)
    }
    // декор вдоль стены: зубцы, столбы
    for (const d of wall.decor) {
      const r = this.ref(d.asset, biome)
      const dt = r ? this.texture(r.url) : null
      if (!dt) continue
      for (let s = d.spacing / 2; s < total; s += d.spacing) {
        const t = s / total
        if (cuts.some((c) => c.kind !== 'window' && t > c.a && t < c.b)) continue
        const { p, angle } = sampleAt(poly, acc, s)
        const sp = new Sprite(dt)
        sp.anchor.set(0.5)
        const k = (wall.width / Math.max(dt.width, dt.height)) * 1.6 * d.scale
        sp.scale.set(k)
        sp.rotation = angle
        sp.position.set(p.x - Math.sin(angle) * d.height_offset, p.y + Math.cos(angle) * d.height_offset)
        box.addChild(sp)
      }
    }
    // двери и окна поверх стены (близнецы и проломы — просто дыры)
    for (const d of wall.doors) {
      if (!isOwn(d)) continue
      // картинка из библиотеки (портал пака); пока грузится или нет — нарисованная
      const art = (d.asset && d.kind !== 'gap' ? this.portal(wall, d, biome) : null) ?? drawOpening(wall, d)
      if (art) box.addChild(art)
    }
    this.walls.addChild(box)
  }

  /**
   * Дверь/окно картинкой пака: портал Dungeondraft рисуется сверху поперёк стены, ширина картинки —
   * проём с косяками. Открытая дверь — полотно повёрнуто на петле на 90° (в сторону swing).
   */
  private portal(wall: SceneWall, d: DoorSlot, biome: BiomeSet | null): Container | null {
    const r = this.ref(d.asset, biome)
    const tex = r ? this.texture(r.url) : null
    if (!tex || !tex.width) return null
    const { a, b } = slotGeom(wall, d)
    const L = Math.hypot(b.x - a.x, b.y - a.y)
    if (L < 2) return null
    const ang = Math.atan2(b.y - a.y, b.x - a.x)
    const s = d.swing ?? 1
    const box = new Container()
    const sp = new Sprite(tex)
    const aspect = tex.height / tex.width
    if (d.kind === 'door' && d.open) {
      // полотно от петли, без косяков: на длину проёма
      sp.anchor.set(0, 0.5)
      sp.width = L
      sp.height = L * aspect
      if (s < 0) sp.scale.y *= -1
      sp.position.set(a.x, a.y)
      sp.rotation = ang + (s * Math.PI) / 2
      const arc = new Graphics()
      const a0 = ang
      const a1 = ang + (s * Math.PI) / 2
      arc
        .moveTo(a.x + Math.cos(a0) * L, a.y + Math.sin(a0) * L)
        .arc(a.x, a.y, L, a0, a1, s < 0)
        .stroke({ width: Math.max(0.6, wall.width * 0.05), color: 0xf2e6c8, alpha: 0.3 })
      box.addChild(arc, sp)
      return box
    }
    sp.anchor.set(0.5)
    sp.width = L * 1.2
    sp.height = L * 1.2 * aspect
    if (s < 0) sp.scale.y *= -1
    sp.position.set((a.x + b.x) / 2, (a.y + b.y) / 2)
    sp.rotation = ang
    box.addChild(sp)
    return box
  }

  /** Нарисовать кадр с камерой view в холст W×H (CSS-пиксели) с плотностью dpr. */
  render(view: SceneView, W: number, H: number, dpr: number, now: number, still = false): HTMLCanvasElement | null {
    const app = this.app
    if (!app) return null
    const pw = Math.max(1, Math.round(W))
    const ph = Math.max(1, Math.round(H))
    if (app.renderer.width !== pw || app.renderer.height !== ph || app.renderer.resolution !== dpr) app.renderer.resize(pw, ph, dpr)
    this.root.position.set(view.x, view.y)
    this.root.scale.set(view.k)
    if (!still && this.wind > 0) setSwayTime(now / 1000)
    if (!still) for (const m of this.waterLive) setWaterTime(m, now / 1000)
    app.render()
    return app.canvas as HTMLCanvasElement
  }

  /** номер сборки — для тестов и отладки */
  get generation(): number {
    return this.gen
  }
}
