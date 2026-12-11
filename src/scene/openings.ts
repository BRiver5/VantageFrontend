/**
 * Двери и окна в стенах-сплайнах (SceneWall.doors): стиль, открыто/закрыто, поиск под курсором,
 * постановка и перенос вдоль стен.
 *
 * Перенос ищет ближайшую стену под курсором, поэтому дверь переходит со стены на стену, если они
 * сходятся (помещение из нескольких стен, сросшиеся прямоугольники). Проём держится в пределах
 * прямого участка — через угол не перегибается.
 *
 * Если к стене вплотную прилегает или на неё наложена другая (общая стена двух помещений), в той
 * тоже нужен проём — «близнец»: пролом (gap) с id «twin~<проём>~<стена>», его пересчитывает
 * syncTwins после каждой правки. Близнец не выбирается и не рисуется дверью: дверь одна.
 */
import type { Pt } from '../maps/types'
import { cumulative, flatten, sampleAt, slice } from './spline'
import { isCut } from './wallCuts'
import type { DoorSlot, MapScene, SceneWall } from './types'

export type OpeningKind = 'door' | 'window'

export const DOOR_STYLES = [
  { id: 'wood', label: 'Деревянная' },
  { id: 'iron', label: 'Окованная' },
  { id: 'double', label: 'Двустворчатая' },
  { id: 'bars', label: 'Решётка' },
] as const
export const WINDOW_STYLES = [
  { id: 'glass', label: 'Стекло' },
  { id: 'shutters', label: 'Ставни' },
  { id: 'bars', label: 'Решётка' },
  { id: 'slit', label: 'Бойница' },
] as const

/** высоты проёмов, фт: дверь (и проём) до 7; окно — подоконник 3, верх 6 */
export const DOOR_TOP = 7
export const SILL = 3
export const WINDOW_TOP = 6

/**
 * Где стена над/под проёмом остаётся сплошной (по высоте, фт) — для теней: над дверью перемычка,
 * у окна кладка под подоконником и над ним. Пролом на пересечении стен — дыра во всю высоту.
 */
export function solidBands(d: DoorSlot, hft: number): [number, number][] {
  if (isCut(d)) return []
  const out: [number, number][] = []
  if (d.kind === 'window' && d.style !== 'slit') {
    out.push([0, Math.min(SILL, hft)])
    if (hft > WINDOW_TOP) out.push([WINDOW_TOP, hft])
  } else if (d.kind === 'window') out.push([0, hft])
  else if (hft > DOOR_TOP) out.push([DOOR_TOP, hft])
  return out
}

export const defaultStyle = (kind: DoorSlot['kind']) => (kind === 'window' ? 'glass' : 'wood')

export const isTwin = (d: DoorSlot) => d.id.startsWith('twin~')
/** проём, который ставят и правят руками (не пролом на пересечении и не близнец) */
export const isOwn = (d: DoorSlot) => !isCut(d) && !isTwin(d)

const onLevel = (w: { level_id?: string | null }, level: string | null) => level == null || w.level_id == null || w.level_id === level
const sameLevel = (a: SceneWall, b: SceneWall) => (a.level_id ?? null) === (b.level_id ?? null)

interface Line {
  poly: Pt[]
  acc: number[]
  total: number
}
const lines = new WeakMap<SceneWall, Line>()
export function lineOf(w: SceneWall): Line {
  let l = lines.get(w)
  if (!l) {
    const poly = flatten(w.points, w.closed)
    const acc = cumulative(poly)
    l = { poly, acc, total: acc[acc.length - 1] ?? 0 }
    lines.set(w, l)
  }
  return l
}

/** ближайшая точка ломаной: расстояние вдоль (s), до неё (dist), точка */
function project(l: Line, p: Pt): { s: number; dist: number; at: Pt; seg: number } {
  let best = { s: 0, dist: Infinity, at: l.poly[0] ?? p, seg: 1 }
  for (let i = 1; i < l.poly.length; i++) {
    const a = l.poly[i - 1]
    const b = l.poly[i]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len2 = dx * dx + dy * dy
    const u = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0
    const at = { x: a.x + dx * u, y: a.y + dy * u }
    const d = Math.hypot(p.x - at.x, p.y - at.y)
    if (d < best.dist) best = { s: l.acc[i - 1] + (l.acc[i] - l.acc[i - 1]) * u, dist: d, at, seg: i }
  }
  return best
}

/** прямой участок вокруг отрезка seg: соседние отрезки почти на одной прямой (изгиб < 12°) */
function straightRun(l: Line, seg: number): [number, number] {
  const dir = (i: number) => Math.atan2(l.poly[i].y - l.poly[i - 1].y, l.poly[i].x - l.poly[i - 1].x)
  const bend = (i: number, j: number) => {
    const d = Math.abs(dir(i) - dir(j)) % (Math.PI * 2)
    return Math.min(d, Math.PI * 2 - d)
  }
  const LIM = (12 * Math.PI) / 180
  let a = seg
  while (a > 1 && bend(a - 1, a) < LIM) a--
  let b = seg
  while (b < l.poly.length - 1 && bend(b, b + 1) < LIM) b++
  return [l.acc[a - 1], l.acc[b]]
}

/** концы и ломаная проёма */
export function slotGeom(w: SceneWall, d: DoorSlot): { a: Pt; b: Pt; poly: Pt[]; angle: number; mid: Pt } {
  const l = lineOf(w)
  const s0 = Math.min(d.from_t, d.to_t) * l.total
  const s1 = Math.max(d.from_t, d.to_t) * l.total
  const poly = slice(l.poly, l.acc, s0, s1)
  const m = sampleAt(l.poly, l.acc, (s0 + s1) / 2)
  return { a: poly[0], b: poly[poly.length - 1], poly, angle: m.angle, mid: m.p }
}

/** дверь или окно под курсором (близнецы и проломы — нет) */
export function openingAt(scene: MapScene | null | undefined, p: Pt, level: string | null, tol: number): { wall: SceneWall; slot: DoorSlot } | null {
  let best: { wall: SceneWall; slot: DoorSlot; d: number } | null = null
  for (const w of scene?.walls_art ?? []) {
    if (!onLevel(w, level) || !w.doors.some(isOwn)) continue
    const l = lineOf(w)
    if (l.total <= 0) continue
    const q = project(l, p)
    if (q.dist > w.width / 2 + tol) continue
    const t = q.s / l.total
    for (const d of w.doors) {
      if (!isOwn(d)) continue
      const pad = tol / l.total
      if (t >= Math.min(d.from_t, d.to_t) - pad && t <= Math.max(d.from_t, d.to_t) + pad && (!best || q.dist < best.d)) best = { wall: w, slot: d, d: q.dist }
    }
  }
  return best && { wall: best.wall, slot: best.slot }
}

/** ближайшая к точке стена уровня (не дальше maxDist от её края) */
export function wallNear(scene: MapScene | null | undefined, p: Pt, level: string | null, maxDist: number): { wall: SceneWall; s: number; seg: number } | null {
  let best: { wall: SceneWall; s: number; seg: number; d: number } | null = null
  for (const w of scene?.walls_art ?? []) {
    if (!onLevel(w, level)) continue
    const l = lineOf(w)
    if (l.total <= 0) continue
    const q = project(l, p)
    const d = q.dist - w.width / 2
    if (d <= maxDist && (!best || d < best.d)) best = { wall: w, s: q.s, seg: q.seg, d }
  }
  return best && { wall: best.wall, s: best.s, seg: best.seg }
}

/**
 * Где встанет проём шириной width (px) с центром у s на стене: в пределах прямого участка,
 * не налезая на другие проёмы (кроме себя — skip). null — не помещается.
 */
export function fitSlot(w: SceneWall, s: number, seg: number, width: number, skip?: string): { from_t: number; to_t: number } | null {
  const l = lineOf(w)
  if (l.total <= 0) return null
  const [r0, r1] = w.closed && l.poly.length <= 2 ? [0, l.total] : straightRun(l, seg)
  const half = Math.min(width, (r1 - r0) * 0.9) / 2
  if (half * 2 < 4) return null
  const c = Math.max(r0 + half, Math.min(r1 - half, s))
  const from_t = (c - half) / l.total
  const to_t = (c + half) / l.total
  const clash = w.doors.some((d) => d.id !== skip && !isTwin(d) && Math.max(d.from_t, d.to_t) > from_t && Math.min(d.from_t, d.to_t) < to_t)
  return clash ? null : { from_t, to_t }
}

const withDoors = (sc: MapScene, wallId: string, fn: (doors: DoorSlot[]) => DoorSlot[]): MapScene => ({
  ...sc,
  walls_art: sc.walls_art.map((w) => (w.id === wallId ? { ...w, doors: fn(w.doors) } : w)),
})

/** поставить дверь/окно у точки p на стену; null — не встаёт */
export function addOpening(sc: MapScene, wallId: string, p: Pt, kind: DoorSlot['kind'], width: number, id: string): MapScene | null {
  const w = sc.walls_art.find((x) => x.id === wallId)
  if (!w) return null
  const q = project(lineOf(w), p)
  const at = fitSlot(w, q.s, q.seg, width)
  if (!at) return null
  const slot: DoorSlot = kind === 'gap' ? { id, kind, ...at } : { id, kind, ...at, style: defaultStyle(kind), open: false }
  return withDoors(sc, wallId, (ds) => [...ds, slot])
}

/** поменять проём (стиль, открыт, сторона) */
export const patchOpening = (sc: MapScene, wallId: string, slotId: string, patch: Partial<DoorSlot>): MapScene =>
  withDoors(sc, wallId, (ds) => ds.map((d) => (d.id === slotId ? { ...d, ...patch } : d)))

export const removeOpening = (sc: MapScene, wallId: string, slotId: string): MapScene => withDoors(sc, wallId, (ds) => ds.filter((d) => d.id !== slotId))

/**
 * Перенести проём к точке p: на ближайшую стену (может быть другая — сросшиеся стены), ширина
 * та же. Не встаёт — сцена без изменений. Возвращает стену, где проём теперь.
 */
export function moveOpening(sc: MapScene, wallId: string, slotId: string, p: Pt, level: string | null, reach: number): { scene: MapScene; wallId: string } {
  const from = sc.walls_art.find((x) => x.id === wallId)
  const slot = from?.doors.find((d) => d.id === slotId)
  if (!from || !slot) return { scene: sc, wallId }
  const width = Math.abs(slot.to_t - slot.from_t) * lineOf(from).total
  const near = wallNear(sc, p, level, reach)
  if (!near) return { scene: sc, wallId }
  const at = fitSlot(near.wall, near.s, near.seg, width, slotId)
  if (!at) return { scene: sc, wallId }
  const moved = { ...slot, ...at }
  if (near.wall.id === wallId) return { scene: withDoors(sc, wallId, (ds) => ds.map((d) => (d.id === slotId ? moved : d))), wallId }
  const out = withDoors(
    withDoors(sc, wallId, (ds) => ds.filter((d) => d.id !== slotId)),
    near.wall.id,
    (ds) => [...ds, moved],
  )
  return { scene: out, wallId: near.wall.id }
}

/**
 * Близнецы: у стены, наложенной на проём другой стены или прилегающей к нему, — пролом там же.
 * Стены без изменений возвращаются теми же объектами.
 */
export function syncTwins(walls: SceneWall[]): SceneWall[] {
  const has = walls.some((w) => w.doors.some((d) => isTwin(d) || isOwn(d)))
  if (!has) return walls
  const want = new Map<string, DoorSlot[]>()
  for (const A of walls) {
    for (const d of A.doors) {
      if (!isOwn(d)) continue
      const { a: P0, b: P1 } = slotGeom(A, d)
      const len = Math.hypot(P1.x - P0.x, P1.y - P0.y)
      if (len < 1) continue
      for (const B of walls) {
        if (B.id === A.id || !sameLevel(A, B)) continue
        const lb = lineOf(B)
        if (lb.total <= 0) continue
        const tol = (A.width + B.width) / 2 + 2
        const q0 = project(lb, P0)
        const q1 = project(lb, P1)
        if (q0.dist > tol || q1.dist > tol || Math.abs(q1.s - q0.s) < len * 0.5) continue
        const from_t = Math.min(q0.s, q1.s) / lb.total
        const to_t = Math.max(q0.s, q1.s) / lb.total
        // у той стены там уже свой проём — не трогаем
        if (B.doors.some((x) => isOwn(x) && Math.max(x.from_t, x.to_t) > from_t && Math.min(x.from_t, x.to_t) < to_t)) continue
        const list = want.get(B.id) ?? []
        list.push({ id: `twin~${d.id}~${B.id}`, kind: 'gap', from_t, to_t })
        want.set(B.id, list)
      }
    }
  }
  const key = (ds: DoorSlot[]) => ds.map((d) => `${d.id}:${d.from_t.toFixed(5)}:${d.to_t.toFixed(5)}`).join('|')
  const out = walls.map((w) => {
    const now = w.doors.filter(isTwin)
    const next = want.get(w.id) ?? []
    if (key(now) === key(next)) return w
    return { ...w, doors: [...w.doors.filter((d) => !isTwin(d)), ...next] }
  })
  return out.every((w, i) => w === walls[i]) ? walls : out
}
