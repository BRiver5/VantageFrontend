/**
 * Помещения под крышей (scene.interiors): внутри не светят солнце и небо, нет погоды.
 *
 * Помещение делается заливкой: клик по пространству, замкнутому стенами. Стены (сплайны сцены и
 * ручные игровые) кладутся в растр, от точки клика идёт заливка; дошла до края карты — место не
 * замкнуто. Контур залитого — по границам ячеек, затем упрощается: прямые стены дают прямые края.
 * Двери и окна считаются закрытыми (комната с дверью — всё равно комната), пролом (gap) — дыра.
 */
import type { MapWall, Pt } from '../maps/types'
import { cumulative, flatten, simplify, slice } from './spline'
import type { MapScene, SceneInterior, SceneWall } from './types'

/** Ломаная, которая не пускает заливку: стена с полутолщиной */
export interface Blocker {
  poly: Pt[]
  half: number
}

/** доля света снаружи у нового помещения: окна и щели, почти темно */
export const INTERIOR_LIGHT = 0.12

const onLevel = (x: { level_id?: string | null }, level: string | null) => level == null || x.level_id == null || x.level_id === level

/** Что держит заливку: стены сцены без проломов и ручные игровые стены (кроме местности) */
export function blockersOf(scene: MapScene | null | undefined, walls: readonly MapWall[], level: string | null = null): Blocker[] {
  const out: Blocker[] = []
  for (const w of scene?.walls_art ?? []) {
    if (!onLevel(w, level)) continue
    const poly = flatten(w.points, w.closed)
    if (poly.length < 2) continue
    const full = w.closed ? [...poly, poly[0]] : poly
    const acc = cumulative(full)
    const total = acc[acc.length - 1]
    if (total <= 0) continue
    const gaps = w.doors
      .filter((d) => d.kind === 'gap')
      .map((d) => [Math.min(d.from_t, d.to_t), Math.max(d.from_t, d.to_t)] as const)
      .sort((a, b) => a[0] - b[0])
    let pos = 0
    const half = Math.max(1, w.width / 2)
    for (const [a, b] of gaps) {
      if (a > pos) out.push({ poly: slice(full, acc, pos * total, a * total), half })
      pos = Math.max(pos, b)
    }
    if (pos < 1) out.push({ poly: pos === 0 ? full : slice(full, acc, pos * total, total), half })
  }
  for (const w of walls) {
    if (w.source_id || w.kind === 'terrain' || !onLevel(w, level)) continue
    if (!w.blocks?.move && !w.blocks?.sight) continue
    out.push({ poly: [w.a, w.b], half: 2 })
  }
  return out
}

/** Сторона ячейки растра: не мельче 3 px и не больше ~900 ячеек по стороне */
export const floodTexel = (w: number, h: number) => Math.max(3, Math.ceil(Math.max(w, h) / 900))

function distSeg(px: number, py: number, a: Pt, b: Pt): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l2 = dx * dx + dy * dy
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2)) : 0
  return Math.hypot(px - a.x - dx * t, py - a.y - dy * t)
}

/** Площадь со знаком (для выбора внешнего контура) */
function area(poly: readonly Pt[]): number {
  let s = 0
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) s += (poly[j].x - poly[i].x) * (poly[j].y + poly[i].y)
  return s / 2
}

/**
 * Пространство вокруг точки p, замкнутое стенами: контур (по осям ячеек, упрощённый) или null,
 * если точка на стене или заливка вытекла к краю карты.
 */
export function enclosedArea(blockers: readonly Blocker[], mapW: number, mapH: number, p: Pt, texel = floodTexel(mapW, mapH)): Pt[] | null {
  const gw = Math.max(1, Math.ceil(mapW / texel))
  const gh = Math.max(1, Math.ceil(mapH / texel))
  const sx = Math.floor(p.x / texel)
  const sy = Math.floor(p.y / texel)
  if (sx < 0 || sy < 0 || sx >= gw || sy >= gh) return null
  const wall = new Uint8Array(gw * gh)
  // стена толщиной хотя бы в ячейку: по диагонали заливка не просочится
  for (const b of blockers) {
    const r = Math.max(b.half, texel * 0.75)
    for (let i = 1; i < b.poly.length; i++) {
      const a = b.poly[i - 1]
      const c = b.poly[i]
      const x0 = Math.max(0, Math.floor((Math.min(a.x, c.x) - r) / texel))
      const x1 = Math.min(gw - 1, Math.ceil((Math.max(a.x, c.x) + r) / texel))
      const y0 = Math.max(0, Math.floor((Math.min(a.y, c.y) - r) / texel))
      const y1 = Math.min(gh - 1, Math.ceil((Math.max(a.y, c.y) + r) / texel))
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const k = y * gw + x
          if (!wall[k] && distSeg((x + 0.5) * texel, (y + 0.5) * texel, a, c) <= r) wall[k] = 1
        }
    }
  }
  if (wall[sy * gw + sx]) return null
  // заливка (4 соседа); край карты — не замкнуто
  const inside = new Uint8Array(gw * gh)
  const stack = [sy * gw + sx]
  inside[stack[0]] = 1
  while (stack.length) {
    const k = stack.pop()!
    const x = k % gw
    const y = (k - x) / gw
    if (x === 0 || y === 0 || x === gw - 1 || y === gh - 1) return null
    for (const n of [k - 1, k + 1, k - gw, k + gw]) {
      if (inside[n] || wall[n]) continue
      inside[n] = 1
      stack.push(n)
    }
  }
  // на ячейку в стену: край света — под стеной, без щели у её внутренней стороны
  const grown = inside.slice()
  for (let k = 0; k < inside.length; k++) {
    if (!inside[k]) continue
    // восемь соседей: углы комнаты без выщербин
    for (const n of [k - 1, k + 1, k - gw, k + gw, k - gw - 1, k - gw + 1, k + gw - 1, k + gw + 1]) if (n >= 0 && n < grown.length && wall[n]) grown[n] = 1
  }
  return traceOuter(grown, gw, gh, texel)
}

/** Внешний контур области по рёбрам ячеек: рёбра — по часовой вокруг области, цепочками в петли */
function traceOuter(m: Uint8Array, gw: number, gh: number, texel: number): Pt[] | null {
  const W = gw + 1
  const next = new Map<number, number[]>()
  const add = (ax: number, ay: number, bx: number, by: number) => {
    const a = ay * W + ax
    const list = next.get(a)
    if (list) list.push(by * W + bx)
    else next.set(a, [by * W + bx])
  }
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < gw && y < gh && m[y * gw + x] === 1
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) {
      if (!at(x, y)) continue
      if (!at(x, y - 1)) add(x, y, x + 1, y)
      if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1)
      if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1)
      if (!at(x - 1, y)) add(x, y + 1, x, y)
    }
  let best: Pt[] | null = null
  let bestArea = 0
  for (const start of [...next.keys()]) {
    const loop: Pt[] = []
    let v = start
    for (let guard = 0; guard < 4_000_000; guard++) {
      const list = next.get(v)
      if (!list?.length) break
      const to = list.pop()!
      if (!list.length) next.delete(v)
      loop.push({ x: (v % W) * texel, y: Math.floor(v / W) * texel })
      v = to
      if (v === start) break
    }
    if (loop.length < 3) continue
    const a = Math.abs(area(loop))
    if (a > bestArea) {
      bestArea = a
      best = loop
    }
  }
  if (!best) return null
  // упрощение: лесенка диагональной стены — в прямую; замкнутый контур режем на две половины
  const half = Math.floor(best.length / 2)
  const s = [...simplify(best.slice(0, half + 1), texel * 0.9), ...simplify([...best.slice(half), best[0]], texel * 0.9).slice(1, -1)]
  // начало петли могло прийтись на середину прямой — лишние точки на прямой убираем
  const out = s.filter((q, i) => {
    const a = s[(i - 1 + s.length) % s.length]
    const b = s[(i + 1) % s.length]
    return Math.abs((q.x - a.x) * (b.y - a.y) - (q.y - a.y) * (b.x - a.x)) > 1e-6
  })
  return out.length >= 3 ? out.map((q) => ({ x: Math.round(q.x), y: Math.round(q.y) })) : null
}

export function pointInPolygon(p: Pt, poly: readonly Pt[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

/** под крышей: солнце, небо и погода внутрь не попадают (нет поля — да) */
export const roofed = (it: SceneInterior) => it.roof !== false

/** ниже этого глухой контур не дом: ограда клумбы, бортик бассейна */
const HOUSE_FT = 8

/**
 * Крыши, видимые сверху: пол под открытым небом ровно по контуру глухой замкнутой стены (войти внутрь
 * нельзя, значит это не двор, а черепица) или линии края крыши, через которую можно пройти.
 */
export function houseTops(scene: Pick<MapScene, 'walls_art' | 'interiors'>): SceneInterior[] {
  const near = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y) <= 1
  const solid = scene.walls_art.filter((w) => {
    const ft = w.height_ft ?? 10
    return w.closed && !w.doors.length && (w.blocks.move ? w.blocks.sight && ft >= HOUSE_FT : ft > 0)
  })
  return (scene.interiors ?? []).filter(
    (it) =>
      !roofed(it) &&
      it.points.length >= 3 &&
      solid.some(
        (w) =>
          (w.level_id ?? null) === (it.level_id ?? null) && w.points.length === it.points.length && it.points.every((p) => w.points.some((q) => near(p, q))),
      ),
  )
}

/**
 * Этаж целиком под землёй: весь ниже нуля, помещения есть, и ни одного под открытым небом. Солнца там нет.
 * scene — уже только этого этажа.
 */
export const underground = (level: { top_ft: number }, scene: Pick<MapScene, 'interiors'>) =>
  level.top_ft <= 0 && !!scene.interiors?.length && scene.interiors.every(roofed)

/** Помещение под точкой (на этаже level) или null */
export function interiorAt(scene: MapScene | null | undefined, p: Pt, level: string | null = null): SceneInterior | null {
  for (const it of scene?.interiors ?? []) if (onLevel(it, level) && it.points.length >= 3 && pointInPolygon(p, it.points)) return it
  return null
}

/** Уровень окружения внутри помещений (как interior_rank сервера): 2 — не ограничивает */
export function interiorRank(scene: MapScene | null | undefined, p: Pt): 0 | 1 | 2 {
  let best: 0 | 1 | 2 = 2
  for (const it of scene?.interiors ?? []) {
    if (!roofed(it) || it.points.length < 3 || !pointInPolygon(p, it.points)) continue
    const r = it.light >= 0.6 ? 2 : it.light >= 0.25 ? 1 : 0
    if (r < best) best = r
  }
  return best
}

/** точка внутри многоугольника: центр тяжести, если он внутри, иначе — первая внутренняя из сетки по рамке */
export function innerPoint(poly: readonly Pt[]): Pt | null {
  if (poly.length < 3) return null
  const inside = (p: Pt) => polyContains(poly, p)
  const c = { x: poly.reduce((s, q) => s + q.x, 0) / poly.length, y: poly.reduce((s, q) => s + q.y, 0) / poly.length }
  if (inside(c)) return c
  const xs = poly.map((q) => q.x)
  const ys = poly.map((q) => q.y)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  for (let n = 4; n <= 32; n *= 2)
    for (let i = 1; i < n; i++)
      for (let j = 1; j < n; j++) {
        const p = { x: x0 + ((x1 - x0) * i) / n, y: y0 + ((y1 - y0) * j) / n }
        if (inside(p)) return p
      }
  return null
}

/** стена сдвинута целиком: на сколько (все точки на одно смещение); иначе null */
function shiftOf(a: SceneWall, b: SceneWall): Pt | null {
  if (a.points.length !== b.points.length || !a.points.length) return null
  const dx = b.points[0].x - a.points[0].x
  const dy = b.points[0].y - a.points[0].y
  return a.points.every((p, i) => Math.abs(b.points[i].x - p.x - dx) < 0.01 && Math.abs(b.points[i].y - p.y - dy) < 0.01) ? { x: dx, y: dy } : null
}

/**
 * Перезапечь помещения после правки стен: контур каждого заново заливкой от его точки. Стену
 * перенесли целиком и помещение было внутри неё — точка едет вместе со стеной. Не замкнулось —
 * контур прежний. Без изменений — та же сцена.
 */
export function rebakeInteriors(prev: MapScene, next: MapScene, walls: readonly MapWall[], mapW: number, mapH: number): MapScene {
  const list = next.interiors ?? []
  if (!list.length) return next
  if (shapeKey(prev, walls) === shapeKey(next, walls)) return next
  const before = new Map(prev.walls_art.map((w) => [w.id, w]))
  const moved: { wall: SceneWall; poly: Pt[]; shift: Pt | null }[] = []
  for (const w of next.walls_art) {
    const old = before.get(w.id)
    if (old && old !== w && JSON.stringify(old.points) !== JSON.stringify(w.points))
      moved.push({ wall: old, poly: old.closed ? flatten(old.points, true) : [], shift: shiftOf(old, w) })
  }
  const blockersBy = new Map<string | null, Blocker[]>()
  let changed = false
  const out = list.map((it) => {
    const seed = innerPoint(it.points)
    if (!seed) return it
    // помещение внутри перенесённой замкнутой стены — его точка едет с ней
    const carrier = moved.find((m) => m.shift && m.poly.length > 2 && polyContains(m.poly, seed))
    const tries = carrier?.shift ? [{ x: seed.x + carrier.shift.x, y: seed.y + carrier.shift.y }, seed] : [seed]
    const lv = it.level_id ?? null
    let bl = blockersBy.get(lv)
    if (!bl) blockersBy.set(lv, (bl = blockersOf(next, walls, lv)))
    for (const p of tries) {
      const poly = enclosedArea(bl, mapW, mapH, p)
      if (!poly) continue
      if (JSON.stringify(poly) === JSON.stringify(it.points)) return it
      changed = true
      return { ...it, points: poly }
    }
    return it
  })
  return changed ? { ...next, interiors: out } : next
}

/** что влияет на заливку: форма стен и проломы (стиль дверей — нет) */
const shapeKeys = new WeakMap<SceneWall[], string>()
function shapeKey(sc: MapScene, walls: readonly MapWall[]): string {
  let k = shapeKeys.get(sc.walls_art)
  if (k == null) {
    k = JSON.stringify(
      sc.walls_art.map((w) => [w.points, w.closed, w.width, w.level_id ?? null, w.doors.filter((d) => d.kind === 'gap').map((d) => [d.from_t, d.to_t])]),
    )
    shapeKeys.set(sc.walls_art, k)
  }
  return k + JSON.stringify(walls.filter((w) => !w.source_id && w.kind !== 'terrain').map((w) => [w.a, w.b, w.blocks?.move, w.blocks?.sight]))
}

function polyContains(poly: readonly Pt[], p: Pt): boolean {
  let r = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) r = !r
  }
  return r
}
