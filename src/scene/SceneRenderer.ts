/**
 * Живой рендер сцены на WebGL (PixiJS): земля биома → пути (мосты, лестницы) → тени → объекты →
 * художественные стены с декором → мировой свет. Холст Pixi не в DOM: MapCanvas после render()
 * рисует его в свой 2D-холст под сеткой, жетонами и туманом — камера и тряска совпадают сами.
 *
 * sync() пересобирает дерево, когда сцена, объекты или биом поменялись (по ссылкам);
 * render() ставит камеру и рисует кадр. Ветер (sway.ts) гнёт кроны деревьев каждый кадр.
 *
 * Здесь — только порядок слоёв и пересборка. Сами слои — в scene/render/: картинки и ссылки биома
 * (assets), вода и рельеф с кэшами (terrain), земля и полы (groundLayer), пути, мосты и лестницы
 * (pathLayer), объекты и солнечные тени (objectLayer), стены с дверьми (wallLayer), фигуры (shapes);
 * чтение запечённых теней с видеокарты — shadowReadback.
 */
import { Application, Container, Graphics, RenderTexture, type Mesh, type MeshGeometry, type Shader, type Sprite, type Texture } from 'pixi.js'
import type { BattleMap, MapObject } from '../maps/types'
import type { BiomeSet } from './biome'
import { setWaterTime } from './water'
import { setSwayTime } from './sway'
import type { MapScene } from './types'
import { SceneAssets } from './render/assets'
import { Terrain } from './render/terrain'
import { buildFloors, buildGround, buildImages } from './render/groundLayer'
import { buildCrossings, buildPath, isSplat } from './render/pathLayer'
import { buildObjects, type Crown } from './render/objectLayer'
import { buildWall } from './render/wallLayer'
import { ShadowReadback } from './render/shadowReadback'
import { mapSize } from './render/shapes'

export type SceneView = { x: number; y: number; k: number }

export { textureUrl } from '../api/devMedia'
export { DEFAULT_TILE, denseBand, meanColor, tileOf } from './render/assets'
export { wallPieces, wallShadow } from './render/shapes'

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
  private paths = new Container()
  /** полы помещений: внутри замкнутых стен с флагом room — над путями и рельефом (дом на холме), под тенями и стенами */
  private floors = new Container()
  private relief = new Container()
  /** мосты и лестницы там, где пути пересекают рельеф — над стенками утёсов */
  private crossings = new Container()
  /** тени от солнца: в кадр не рисуются — запекаются в sunShadow для карты освещённости */
  private shadows = new Container()
  private objects = new Container()
  private walls = new Container()
  /** большие деревья — выше стен; карта может нарисовать их вторым проходом поверх жетонов */
  private crowns = new Container()
  private crownList: Crown[] = []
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
  /** картинки и ссылки биома; догрузилось — onChange */
  private assets = new SceneAssets(() => this.onChange())
  /** вода и рельеф с кэшами полей */
  private terrain = new Terrain()
  /** поля кисти путей текущей сборки — уничтожаются при следующей */
  private fields: Texture[] = []
  private key: { scene?: MapScene; objects?: MapObject[]; layers?: BattleMap['layers']; biome?: BiomeSet | null; size?: string; isDm?: boolean } = {}
  private gen = 0
  private wind = 0
  /**
   * Тени от солнца в мировых координатах (чёрное с альфой, размер карты w×h) и их сила. Кладёт их
   * карта освещённости: затемняет окружающий свет, а свет источников поверх заливает тень, — у
   * факела на закате одна тень, а не две. Внутри помещений солнечных теней нет вовсе.
   */
  sunShadow: { canvas: HTMLCanvasElement; w: number; h: number; alpha: number } | null = null
  private readback = new ShadowReadback()
  /** объект сдвинулся, пока тени ещё читались: запечь заново, как только дочитаются */
  private shadowsDue: (() => void) | null = null
  /** вызывается, когда догрузилась текстура: надо пересобрать сцену и перерисовать кадр */
  onChange: () => void = () => {}
  /** вызывается, когда после перетаскивания доехали тени: пересобирать нечего, только перерисовать кадр */
  onShadow: () => void = () => {}

  get canvas(): HTMLCanvasElement | null {
    return (this.app?.canvas as HTMLCanvasElement | undefined) ?? null
  }

  get animating(): boolean {
    return (this.wind > 0 && this.swaying.length > 0) || this.terrain.live.length > 0
  }

  init(): Promise<void> {
    this.ready ??= (async () => {
      const app = new Application()
      await app.init({ width: 4, height: 4, backgroundAlpha: 0, antialias: true, preserveDrawingBuffer: true, autoStart: false, preference: 'webgl' })
      app.ticker.stop()
      this.clip.addChild(this.ground, this.images, this.water, this.paths, this.relief, this.crossings, this.floors, this.shadows)
      this.clip.mask = this.clipMask
      this.root.addChild(this.clip, this.objects, this.walls, this.crowns, this.clipMask)
      this.shadows.visible = false
      app.stage.addChild(this.root)
      this.app = app
      // контекст WebGL потерян и восстановлен (сон Mac, смена видеокарты, нехватка памяти): картинки Pixi
      // догрузит сам, а посчитанное в текстуры-рендеры (рельеф) приходит пустым — пересобрать сцену
      app.renderer.runners.contextChange.add({
        contextChange: () => {
          this.readback.cancel()
          this.shadowsDue = null
          this.terrain.forget()
          this.invalidate()
          this.onChange()
        },
      })
    })()
    return this.ready
  }

  destroy() {
    this.readback.cancel()
    this.app?.destroy(true, { children: true })
    this.app = null
  }

  /** Пересобрать сцену, если что-то поменялось. */
  sync(map: BattleMap, biome: BiomeSet | null, isDm: boolean, force = false) {
    const app = this.app
    if (!app || !map.scene) return
    const size = `${map.grid.cols}x${map.grid.rows}x${map.grid.cell_px}`
    const k = this.key
    const same = k.layers === map.layers && k.biome === biome && k.size === size && k.isDm === isDm
    if (!force && k.scene === map.scene && same && k.objects === map.objects) return
    const sc = map.scene
    // поменялись только мировой свет (время суток) и/или объекты (перетаскивание в редакторе — на каждом
    // движении): земля, картинки, пути, полы и стены от них не зависят — пересобрать воду (рябь от объектов),
    // рельеф и мосты (свет), объекты с тенями
    if (!force && same && k.scene && (k.scene === sc || onlyWorldChanged(k.scene, sc))) {
      this.key = { ...k, scene: sc, objects: map.objects }
      this.gen++
      for (const c of [this.water, this.relief, this.crossings, this.shadows, this.objects, this.crowns]) for (const ch of c.removeChildren()) ch.destroy()
      this.dropSway()
      this.terrain.buildWater(app, this.water, map, sc)
      this.terrain.buildRelief(app, this.relief, map, sc)
      buildCrossings(this.crossings, this.assets, this.terrain.fieldOf(map, sc)?.field ?? null, map, sc, biome)
      this.wind = buildObjects(this.objectTargets(), this.assets, map, sc, isDm)
      // перетаскивание: тени догоняют объект через кадр-другой, зато движение не ждёт видеокарту
      this.bakeShadows(map, sc, k.scene === sc)
      return
    }
    this.key = { scene: map.scene, objects: map.objects, layers: map.layers, biome, size, isDm }
    this.gen++
    const bounds = mapSize(map)
    this.clipMask.clear().rect(0, 0, bounds.w, bounds.h).fill({ color: 0xffffff })
    for (const c of [this.ground, this.images, this.water, this.paths, this.relief, this.crossings, this.floors, this.shadows, this.objects, this.walls, this.crowns])
      for (const ch of c.removeChildren()) ch.destroy()
    this.dropSway()
    const paths = [...sc.paths].sort((a, b) => a.z - b.z)
    buildGround(
      this.ground,
      this.assets,
      this.fields,
      map,
      sc,
      biome,
      paths.filter((p) => isSplat(this.assets, p, biome)),
    )
    buildImages(this.images, this.assets, map)
    this.terrain.buildWater(app, this.water, map, sc)
    for (const p of paths) buildPath(this.paths, this.assets, p, biome, map.grid.cell_px)
    this.terrain.buildRelief(app, this.relief, map, sc)
    buildCrossings(this.crossings, this.assets, this.terrain.fieldOf(map, sc)?.field ?? null, map, sc, biome)
    buildFloors(this.floors, this.assets, sc, biome)
    this.wind = buildObjects(this.objectTargets(), this.assets, map, sc, isDm)
    for (const w of [...sc.walls_art].sort((a, b) => a.z - b.z)) buildWall(this.walls, this.assets, w, biome)
    this.bakeShadows(map, sc)
  }

  private objectTargets() {
    return { shadows: this.shadows, objects: this.objects, crowns: this.crowns, crownList: this.crownList, swaying: this.swaying, swayRest: this.swayRest }
  }

  /**
   * Запечь тени от солнца в маску размером с карту (не больше 1536 px по стороне): тени, затем объекты
   * и стены стирают свою часть — на себя они тень не бросают, как и раньше, когда тени лежали под ними.
   * later — не ждать видеокарту: до готовности остаются прежние тени, потом onShadow.
   */
  private bakeShadows(map: BattleMap, sc: MapScene, later = false) {
    const app = this.app
    const alpha = 0.32 * Math.min(1, sc.world.light_intensity)
    this.shadowsDue = null
    if (!app || !this.shadows.children.length || alpha <= 0.01) {
      this.readback.cancel()
      this.sunShadow = null
      return
    }
    if (later && this.readback.busy) {
      this.shadowsDue = () => this.bakeShadows(map, sc, true)
      return
    }
    const { w, h } = mapSize(map)
    const rt = RenderTexture.create({ width: w, height: h, resolution: Math.min(1, 1536 / Math.max(w, h)) })
    const layers = [this.ground, this.images, this.water, this.paths, this.relief, this.crossings, this.floors, this.shadows, this.objects, this.walls, this.crowns]
    const vis = layers.map((c) => c.visible)
    const at = { x: this.root.position.x, y: this.root.position.y, k: this.root.scale.x }
    for (const c of layers) c.visible = c === this.shadows || c === this.objects || c === this.walls || c === this.crowns
    this.objects.blendMode = 'erase'
    for (const m of this.swaying) m.visible = false
    if (this.swayRest.length) this.objects.addChild(...this.swayRest)
    this.walls.blendMode = 'erase'
    this.crowns.blendMode = 'erase'
    this.root.position.set(0, 0)
    this.root.scale.set(1)
    try {
      app.renderer.render({ container: this.root, target: rt, clear: true })
      const put = (canvas: HTMLCanvasElement) => (this.sunShadow = { canvas, w, h, alpha })
      const queued =
        later &&
        this.readback.readLater(app.renderer, rt, (canvas) => {
          put(canvas)
          this.onShadow()
          this.shadowsDue?.()
        })
      if (!queued) put(this.readback.readNow(app.renderer, rt))
    } catch {
      this.sunShadow = null
    } finally {
      layers.forEach((c, i) => (c.visible = vis[i]))
      this.objects.blendMode = 'normal'
      for (const m of this.swaying) m.visible = true
      for (const r of this.swayRest) this.objects.removeChild(r)
      this.walls.blendMode = 'normal'
      this.crowns.blendMode = 'normal'
      this.root.position.set(at.x, at.y)
      this.root.scale.set(at.k)
      rt.destroy(true)
    }
  }

  private dropSway() {
    this.crownList = []
    this.swaying = []
    for (const r of this.swayRest) r.destroy()
    this.swayRest = []
  }

  /** Перезапросить сборку после загрузки (текстуры, ссылки). */
  invalidate() {
    this.key = {}
  }

  /** Нарисовать кадр с камерой view в холст W×H (CSS-пиксели) с плотностью dpr. */
  render(view: SceneView, W: number, H: number, dpr: number, now: number, still = false, withoutCrowns = false): HTMLCanvasElement | null {
    const app = this.app
    if (!app) return null
    const pw = Math.max(1, Math.round(W))
    const ph = Math.max(1, Math.round(H))
    if (app.renderer.width !== pw || app.renderer.height !== ph || app.renderer.resolution !== dpr) app.renderer.resize(pw, ph, dpr)
    this.root.position.set(view.x, view.y)
    this.root.scale.set(view.k)
    if (!still && this.wind > 0) setSwayTime(now / 1000)
    if (!still) for (const m of this.terrain.live) setWaterTime(m, now / 1000)
    this.crowns.visible = !withoutCrowns
    app.render()
    this.crowns.visible = true
    return app.canvas as HTMLCanvasElement
  }

  /**
   * Второй проход того же кадра: только кроны, на прозрачном. fade — точки карты (жетоны), над которыми
   * крона просвечивает. Деревьев нет — null, лишнего прохода не будет.
   */
  renderCrowns(fade: readonly { x: number; y: number }[]): HTMLCanvasElement | null {
    const app = this.app
    if (!app || !this.crownList.length) return null
    for (const c of this.crownList) {
      const want = fade.some((p) => Math.hypot(p.x - c.x, p.y - c.y) < c.r * 0.95) ? 0.3 : 1
      c.node.alpha += (want - c.node.alpha) * 0.18
    }
    const below = [this.clip, this.objects, this.walls]
    for (const c of below) c.visible = false
    app.render()
    for (const c of below) c.visible = true
    return app.canvas as HTMLCanvasElement
  }

  /** номер сборки — для тестов и отладки */
  get generation(): number {
    return this.gen
  }
}
