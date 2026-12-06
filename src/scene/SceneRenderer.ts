/**
 * Живой рендер сцены на WebGL (PixiJS): земля биома → пути (мосты, лестницы) → тени → объекты →
 * художественные стены с декором → мировой свет. Холст Pixi не в DOM: MapCanvas после render()
 * рисует его в свой 2D-холст под сеткой, жетонами и туманом — камера и тряска совпадают сами.
 *
 * sync() пересобирает дерево, когда сцена, объекты или биом поменялись (по ссылкам);
 * render() ставит камеру и рисует кадр. Ветер (sway) двигает объекты каждый кадр.
 */
import { Application, Assets, ColorMatrixFilter, Container, Graphics, Mesh, MeshGeometry, Sprite, Texture, TilingSprite } from 'pixi.js'
import type { BattleMap, MapObject, Pt } from '../maps/types'
import { gridSize } from '../maps/hex'
import { resolveRef, type BiomeSet, type Resolved } from './biome'
import { cumulative, flatten, sampleAt, slice, strip } from './spline'
import type { MapScene, ScenePath, SceneWall } from './types'

export type SceneView = { x: number; y: number; k: number }

type Swaying = { sprite: Sprite; base: number; phase: number }

const hex = (c: string | null | undefined, fallback = 0xffffff): number => {
  if (!c) return fallback
  const m = /^#?([0-9a-f]{6})$/i.exec(c.trim())
  return m ? parseInt(m[1], 16) : fallback
}

export class SceneRenderer {
  private app: Application | null = null
  private ready: Promise<void> | null = null
  private root = new Container()
  private ground = new Container()
  private images = new Container()
  private paths = new Container()
  private shadows = new Container()
  private objects = new Container()
  private walls = new Container()
  private light = new ColorMatrixFilter()
  private swaying: Swaying[] = []
  private textures = new Map<string, Texture>()
  private loading = new Map<string, Promise<Texture | null>>()
  private refs = new Map<string, Promise<Resolved | null>>()
  private resolved = new Map<string, Resolved | null>()
  private key: { scene?: MapScene; objects?: MapObject[]; layers?: BattleMap['layers']; biome?: BiomeSet | null; size?: string; isDm?: boolean } = {}
  private gen = 0
  private wind = 0
  /** вызывается, когда догрузилась текстура: надо перерисовать кадр */
  onChange: () => void = () => {}

  get canvas(): HTMLCanvasElement | null {
    return (this.app?.canvas as HTMLCanvasElement | undefined) ?? null
  }

  get animating(): boolean {
    return this.wind > 0 && this.swaying.length > 0
  }

  init(): Promise<void> {
    this.ready ??= (async () => {
      const app = new Application()
      await app.init({ width: 4, height: 4, backgroundAlpha: 0, antialias: true, preserveDrawingBuffer: true, autoStart: false, preference: 'webgl' })
      app.ticker.stop()
      this.root.addChild(this.ground, this.images, this.paths, this.shadows, this.objects, this.walls)
      this.root.filters = [this.light]
      app.stage.addChild(this.root)
      this.app = app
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
      const p = Assets.load<Texture>({ src: url, parser: 'loadTextures', data: { crossOrigin: 'anonymous' } })
        .then((t) => {
          t.source.addressMode = 'repeat'
          t.source.style.update()
          this.textures.set(url, t)
          this.onChange()
          return t
        })
        .catch(() => null)
      this.loading.set(url, p)
    }
    return null
  }

  private ref(ref: string | null | undefined, biome: BiomeSet | null): Resolved | null {
    if (!ref) return null
    const b = biome?.assets[ref]
    if (b) return { url: b.urls.original, tile_px: b.data?.tile_px, strip_h: b.data?.strip_h, w: b.w, h: b.h }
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
    if (!force && k.scene === map.scene && k.objects === map.objects && k.layers === map.layers && k.biome === biome && k.size === size && k.isDm === isDm) return
    this.key = { scene: map.scene, objects: map.objects, layers: map.layers, biome, size, isDm }
    this.gen++
    const sc = map.scene
    for (const c of [this.ground, this.images, this.paths, this.shadows, this.objects, this.walls]) for (const ch of c.removeChildren()) ch.destroy()
    this.swaying = []
    this.buildGround(map, sc, biome)
    this.buildImages(map)
    for (const p of [...sc.paths].sort((a, b) => a.z - b.z)) this.buildPath(p, biome, map.grid.cell_px)
    this.buildObjects(map, sc, isDm)
    for (const w of [...sc.walls_art].sort((a, b) => a.z - b.z)) this.buildWall(w, biome)
    this.buildLight(sc)
  }

  /** Перезапросить сборку после загрузки (текстуры, ссылки). */
  invalidate() {
    this.key = {}
  }

  private buildGround(map: BattleMap, sc: MapScene, biome: BiomeSet | null) {
    const size = gridSize(map.grid)
    const w = size.w + map.grid.offset_x
    const h = size.h + map.grid.offset_y
    const base = this.ref(sc.ground.base ?? biome?.ground, biome)
    const tex = base ? this.texture(base.url) : null
    if (!tex) {
      const g = new Graphics().rect(0, 0, w, h).fill({ color: hex(sc.ground.tint, 0x5f7f3f) })
      this.ground.addChild(g)
      return
    }
    const t = new TilingSprite({ texture: tex, width: w, height: h })
    const tile = sc.ground.tile_px || base?.tile_px || tex.width
    t.tileScale.set(tile / tex.width)
    if (sc.ground.tint) t.tint = hex(sc.ground.tint)
    this.ground.addChild(t)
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

  private buildPath(p: ScenePath, biome: BiomeSet | null, cell: number) {
    const poly = flatten(p.points, p.closed)
    if (poly.length < 2) return
    const res = this.ref(p.texture, biome)
    const tex = res ? this.texture(res.url) : null
    const box = new Container()
    box.alpha = p.opacity
    if (tex) {
      // полоса пути: высота текстуры — ширина пути, длина повтора сохраняет пропорции
      const repeat = (tex.width / tex.height) * p.width
      const mesh = this.ribbon(poly, p.width, tex, p.closed, repeat)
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
      const part = slice(poly, acc, d0, d1)
      const style = this.ref(s.style_key, biome)
      const stex = style ? this.texture(style.url) : null
      const width = p.width * (s.kind === 'bridge' ? 1.35 : 1.1)
      if (stex) {
        const mesh = this.ribbon(part, width, stex, false, (stex.width / stex.height) * width)
        if (mesh) box.addChild(mesh)
        continue
      }
      box.addChild(s.kind === 'bridge' ? this.planks(part, width, cell) : this.steps(part, width, cell))
    }
    this.paths.addChild(box)
  }

  /** Мост без ассета: настил из досок поперёк и перила по краям. */
  private planks(part: Pt[], width: number, cell: number): Graphics {
    const g = new Graphics()
    const acc = cumulative(part)
    const len = acc[acc.length - 1]
    const step = Math.max(8, cell * 0.22)
    const { left, right } = strip(part, width, false)
    g.poly([...left, ...[...right].reverse()].flatMap((q) => [q.x, q.y])).fill({ color: 0x6b4a2b })
    for (let d = step / 2; d < len; d += step) {
      const { p, angle } = sampleAt(part, acc, d)
      const nx = -Math.sin(angle) * (width / 2)
      const ny = Math.cos(angle) * (width / 2)
      g.moveTo(p.x + nx, p.y + ny).lineTo(p.x - nx, p.y - ny)
    }
    g.stroke({ width: step * 0.78, color: 0xa87a48 })
    for (const edge of [left, right]) {
      g.moveTo(edge[0].x, edge[0].y)
      for (const q of edge.slice(1)) g.lineTo(q.x, q.y)
      g.stroke({ width: Math.max(3, cell * 0.08), color: 0x4a311b })
    }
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
      g.moveTo(p.x + nx, p.y + ny).lineTo(p.x - nx, p.y - ny).stroke({ width: (len / count) * 0.86, color: shade })
    }
    return g
  }

  private buildObjects(map: BattleMap, sc: MapScene, isDm: boolean) {
    const w = sc.world
    const ang = (w.shadow_angle * Math.PI) / 180
    const objs = map.objects.filter((o) => isDm || !o.hidden).sort((a, b) => a.z - b.z || a.y - b.y)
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
        s.alpha = 0.32 * Math.min(1, w.light_intensity)
        this.shadows.addChild(s)
      }
      const s = make()
      s.position.set(o.x, o.y)
      if (o.tint) s.tint = hex(o.tint)
      if (o.hidden) s.alpha = 0.5
      this.objects.addChild(s)
      if (o.sway) this.swaying.push({ sprite: s, base: s.rotation, phase: (o.x * 0.013 + o.y * 0.007) % (Math.PI * 2) })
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
    const cuts = [...wall.doors].map((d) => ({ a: Math.min(d.from_t, d.to_t), b: Math.max(d.from_t, d.to_t), kind: d.kind })).sort((x, y) => x.a - y.a)
    const pieces: { from: number; to: number; alpha: number }[] = []
    let pos = 0
    for (const c of cuts) {
      if (c.a > pos) pieces.push({ from: pos, to: c.a, alpha: 1 })
      if (c.kind === 'window') pieces.push({ from: Math.max(pos, c.a), to: c.b, alpha: 0.55 })
      pos = Math.max(pos, c.b)
    }
    if (pos < 1) pieces.push({ from: pos, to: 1, alpha: 1 })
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
    this.walls.addChild(box)
  }

  private buildLight(sc: MapScene) {
    const w = sc.world
    const c = hex(w.light_color)
    const r = ((c >> 16) & 255) / 255
    const g = ((c >> 8) & 255) / 255
    const b = (c & 255) / 255
    const k = w.light_intensity * (0.75 + 0.25 * w.sky_intensity)
    const lift = Math.max(0, w.indirect - 0.5) * 0.12
    // [R G B A offset] на строку; offset в долях 0..1
    this.light.matrix = [r * k, 0, 0, 0, lift, 0, g * k, 0, 0, lift, 0, 0, b * k, 0, lift, 0, 0, 0, 1, 0]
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
    if (!still && this.wind > 0) {
      const amp = 0.035 * this.wind
      for (const s of this.swaying) s.sprite.rotation = s.base + Math.sin(now / 900 + s.phase) * amp
    }
    app.render()
    return app.canvas as HTMLCanvasElement
  }

  /** номер сборки — для тестов и отладки */
  get generation(): number {
    return this.gen
  }
}
