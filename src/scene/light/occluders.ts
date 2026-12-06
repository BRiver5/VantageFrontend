/**
 * Что загораживает свет и обзор — как walls_of на сервере (app/maps/service.py):
 * стены (открытые двери и окна пропускают взгляд и свет) и объекты с
 * blocks_sight/blocks_move — контуром w×h с размером и поворотом.
 *
 * У каждого отрезка высота: base..top в футах. Низкая стена не мешает
 * смотреть поверх (глаза выше top), с балкона видно через забор.
 */
import type { BattleMap, MapObject, MapToken, MapWall, Pt } from '../../maps/types'

export interface Occluder {
  a: Pt
  b: Pt
  /** низ, футы */
  base: number
  /** верх, футы */
  top: number
  sight: boolean
  light: boolean
  move: boolean
}

export type OccluderKind = 'sight' | 'light'

/** Контур объекта: прямоугольник w×h × scale, повёрнутый на rotation вокруг центра (как object_polygon на сервере) */
export function objectPolygon(o: Pick<MapObject, 'x' | 'y' | 'w' | 'h' | 'rotation' | 'scale'>): Pt[] {
  const k = o.scale || 1
  const hw = (o.w * k) / 2
  const hh = (o.h * k) / 2
  const corners: [number, number][] = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ]
  const rot = ((o.rotation || 0) * Math.PI) / 180
  if (Math.abs(rot) < 1e-9) return corners.map(([dx, dy]) => ({ x: o.x + dx, y: o.y + dy }))
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  return corners.map(([dx, dy]) => ({ x: o.x + dx * c - dy * s, y: o.y + dx * s + dy * c }))
}

const isOpen = (w: MapWall) => (w.kind === 'door' || w.kind === 'secret') && !!w.door?.open

function wallOccluder(w: MapWall): Occluder {
  const open = isOpen(w)
  const win = w.kind === 'window'
  return {
    a: w.a,
    b: w.b,
    base: w.base_ft ?? 0,
    top: (w.base_ft ?? 0) + (w.height_ft ?? 1000),
    sight: !!w.blocks?.sight && !open && !win,
    light: !!w.blocks?.light && !open && !win,
    move: (!!w.blocks?.move || win) && !open && w.kind !== 'terrain',
  }
}

function objectOccluders(o: MapObject): Occluder[] {
  if (o.hidden || !(o.blocks_sight || o.blocks_move)) return []
  const poly = objectPolygon(o)
  const base = o.base_ft ?? 0
  const top = base + (o.height_ft || 1000)
  return poly.map((a, i) => ({ a, b: poly[(i + 1) % poly.length], base, top, sight: !!o.blocks_sight, light: !!o.blocks_light, move: !!o.blocks_move }))
}

const cache = new WeakMap<MapWall[], WeakMap<MapObject[], Occluder[]>>()

/** Все загораживающие отрезки карты. Кэш по ссылкам на walls и objects: карта неизменяема, правка — новый массив. */
export function occludersOf(m: Pick<BattleMap, 'walls' | 'objects'>): Occluder[] {
  const objects = m.objects ?? []
  let byObj = cache.get(m.walls)
  if (!byObj) cache.set(m.walls, (byObj = new WeakMap()))
  const hit = byObj.get(objects)
  if (hit) return hit
  const out = [...m.walls.map(wallOccluder), ...objects.flatMap(objectOccluders)]
  byObj.set(objects, out)
  return out
}

/** Отрезки, которые загораживают kind на высоте глаз eye (футы); без eye — все */
export function blockersAt(occ: readonly Occluder[], kind: OccluderKind, eye?: number): Occluder[] {
  return occ.filter((o) => o[kind] && (eye == null || (o.base - 1e-6 <= eye && eye <= o.top + 1e-6)))
}

/** Глаза над полом: ~5 футов, крупные выше (eye_height на сервере) */
export const eyeHeight = (t: Pick<MapToken, 'elevation_ft' | 'size'>) => (t.elevation_ft ?? 0) + 5 * Math.max(1, t.size ?? 1)

/** Пересечение отрезков pq и ab: параметр на pq или null */
function crossT(p: Pt, q: Pt, a: Pt, b: Pt): number | null {
  const rx = q.x - p.x
  const ry = q.y - p.y
  const sx = b.x - a.x
  const sy = b.y - a.y
  const den = rx * sy - ry * sx
  if (Math.abs(den) < 1e-9) return null
  const t = ((a.x - p.x) * sy - (a.y - p.y) * sx) / den
  const u = ((a.x - p.x) * ry - (a.y - p.y) * rx) / den
  return u >= -1e-9 && u <= 1 + 1e-9 ? t : null
}

/**
 * Перекрыта ли линия a→b (line_blocked на сервере): высота вдоль линии меняется
 * от zFrom до zTo, отрезок мешает, если линия проходит между его base и top.
 */
export function lineBlocked(a: Pt, b: Pt, occ: readonly Occluder[], kind: OccluderKind | 'move', zFrom = 5, zTo = 5): boolean {
  for (const o of occ) {
    if (!o[kind]) continue
    const t = crossT(a, b, o.a, o.b)
    if (t == null || t <= 1e-6 || t >= 1 - 1e-6) continue
    const z = zFrom + (zTo - zFrom) * t
    if (o.base - 1e-6 <= z && z <= o.top + 1e-6) return true
  }
  return false
}
