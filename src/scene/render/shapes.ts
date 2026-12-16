/**
 * Фигуры сцены без состояния: куски стены между проёмами и тени от них, меш-полоса вдоль ломаной,
 * мосты и лестницы — ассетом или нарисованные, когда ассета нет. Всё в мировых координатах карты.
 */
import { Container, Graphics, Mesh, MeshGeometry, Sprite, type Texture } from 'pixi.js'
import type { BattleMap, Pt } from '../../maps/types'
import { gridSize } from '../../maps/hex'
import { stairSteps, type Chord } from '../crossings'
import { cumulative, sampleAt, strip } from '../spline'
import type { SceneWall } from '../types'

/** «#rrggbb» → число; пусто или не цвет — fallback */
export const hex = (c: string | null | undefined, fallback = 0xffffff): number => {
  if (!c) return fallback
  const m = /^#?([0-9a-f]{6})$/i.exec(c.trim())
  return m ? parseInt(m[1], 16) : fallback
}

/** Размер карты в пикселях: сетка со сдвигом. */
export function mapSize(map: BattleMap) {
  const size = gridSize(map.grid)
  return { w: size.w + map.grid.offset_x, h: size.h + map.grid.offset_y }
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

/** Меш-полоса вдоль ломаной: u — по длине (повтор), v — поперёк. */
export function ribbon(poly: Pt[], width: number, tex: Texture, closed: boolean, repeatLen: number): Mesh<MeshGeometry> | null {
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

/**
 * Мост-ассет на хорде. Полоса (шире, чем выше) — длина вдоль пролёта, повтор по длине с её пропорциями;
 * цельная картинка (выше, чем шире: мост «стоит» в ассете) — одна, растянута на пролёт.
 */
export function bridgeOf(ch: Chord, width: number, tex: Texture): Container {
  const box = new Container()
  if (tex.height > tex.width) {
    const s = new Sprite(tex)
    s.anchor.set(0.5)
    s.width = width
    s.height = ch.len
    s.rotation = ch.angle + Math.PI / 2
    box.addChild(s)
  } else {
    const mesh = ribbon([ch.a, ch.b], width, tex, false, (tex.width / tex.height) * width)
    if (mesh) box.addChild(mesh)
  }
  // у спрайта центр в нуле — ставим контейнер в середину пролёта, у меша координаты уже мировые
  if (tex.height > tex.width) box.position.set((ch.a.x + ch.b.x) / 2, (ch.a.y + ch.b.y) / 2)
  return box
}

/**
 * Лестница-ассет: ступень — полоса поперёк спуска на всю ширину, глубина — по пропорциям полосы.
 * band — доля плотной полосы текстуры (SceneAssets.band), не известна — 1.
 */
export function stairsOf(hi: Pt, lo: Pt, width: number, tex: Texture, band: number | undefined): Container {
  const box = new Container()
  // у полосы ступени плотная только середина (band), края прозрачные: ступени смыкаются плотной частью
  const dense = Math.max(0.15, Math.min(1, band ?? 1))
  const depth = Math.max(6, ((tex.height * dense) / tex.width) * width)
  const list = stairSteps(hi, lo, depth)
  list.forEach((st, i) => {
    const s = new Sprite(tex)
    s.anchor.set(0.5)
    s.width = width
    s.height = (st.depth / dense) * 1.06
    s.rotation = st.angle + Math.PI / 2
    s.position.set(st.p.x, st.p.y)
    const k = 1 - 0.28 * (list.length > 1 ? i / (list.length - 1) : 0)
    const v = Math.round(255 * k)
    s.tint = (v << 16) | (v << 8) | v
    box.addChild(s)
  })
  return box
}

/** Мост без ассета: настил из досок поперёк и перила по краям. */
export function planks(raw: Pt[], width: number, cell: number): Graphics {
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
export function steps(part: Pt[], width: number, cell: number): Graphics {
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
