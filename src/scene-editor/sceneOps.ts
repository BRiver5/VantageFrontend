/**
 * Правки живой сцены (map.scene) — чистые функции: сплайны стен и путей (точки, касательные,
 * вставка и удаление), попадание курсором, смена биома, группы и россыпь объектов.
 */
import type { BattleMap, MapObject, Pt } from '../maps/types'
import type { BiomeAsset, BiomeSet } from '../scene/biome'
import { isPlant } from '../scene/sway'
import { circlePoints, flatten, nearest, rectPoints, simplify, smoothHandles } from '../scene/spline'
import { emptyScene, type MapScene, type PathSegment, type ScenePath, type ScenePoint, type SceneWall, type WallShape } from '../scene/types'
import { uid } from './batch'
import { pointInPolygon, polygonArea } from '../maps/drawings/geometry'

export type SplineKind = 'path' | 'wall'
export type SplineRef = { kind: SplineKind; id: string }
export type Spline = ScenePath | SceneWall

export const sceneOf = (m: BattleMap): MapScene => m.scene ?? emptyScene()

export const withScene = (m: BattleMap, fn: (s: MapScene) => MapScene): BattleMap => ({ ...m, scene: fn(sceneOf(m)) })

export function splineOf(s: MapScene, ref: SplineRef): Spline | undefined {
  return ref.kind === 'path' ? s.paths.find((x) => x.id === ref.id) : s.walls_art.find((x) => x.id === ref.id)
}

export function updateSpline(m: BattleMap, ref: SplineRef, fn: (x: Spline) => Spline): BattleMap {
  return withScene(m, (s) =>
    ref.kind === 'path'
      ? { ...s, paths: s.paths.map((x) => (x.id === ref.id ? (fn(x) as ScenePath) : x)) }
      : { ...s, walls_art: s.walls_art.map((x) => (x.id === ref.id ? (fn(x) as SceneWall) : x)) },
  )
}

export function removeSplines(m: BattleMap, ids: readonly string[]): BattleMap {
  if (!m.scene) return m
  const rm = new Set(ids)
  return withScene(m, (s) => ({ ...s, paths: s.paths.filter((x) => !rm.has(x.id)), walls_art: s.walls_art.filter((x) => !rm.has(x.id)) }))
}

export function splineKindOf(s: MapScene | null | undefined, id: string): SplineKind | null {
  if (!s) return null
  if (s.paths.some((x) => x.id === id)) return 'path'
  if (s.walls_art.some((x) => x.id === id)) return 'wall'
  return null
}

const onLevel = (x: { level_id?: string | null }, level: string | null) => level === null || !x.level_id || x.level_id === level

/** Сплайн под курсором: стены, затем пути, верхние (z) — первыми. */
export function hitSpline(s: MapScene | null | undefined, p: Pt, tol: number, level: string | null = null): (SplineRef & { t: number }) | null {
  if (!s) return null
  const lists: [SplineKind, Spline[]][] = [
    ['wall', [...s.walls_art].sort((a, b) => b.z - a.z)],
    ['path', [...s.paths].sort((a, b) => b.z - a.z)],
  ]
  for (const [kind, list] of lists) {
    for (const x of list) {
      if (!onLevel(x, level)) continue
      const poly = flatten(x.points, x.closed)
      if (poly.length < 2) continue
      const r = nearest(poly, p)
      if (r.dist <= x.width / 2 + tol) return { kind, id: x.id, t: r.t }
    }
  }
  return null
}

export type PointHit = { i: number; part: 'pt' | 'in' | 'out' }

/** Опорная точка или касательная под курсором. */
export function hitPoint(points: ScenePoint[], p: Pt, tol: number): PointHit | null {
  for (let i = points.length - 1; i >= 0; i--) {
    const q = points[i]
    for (const part of ['in', 'out'] as const) {
      const h = part === 'in' ? q.h_in : q.h_out
      if (h && Math.hypot(q.x + h.x - p.x, q.y + h.y - p.y) <= tol) return { i, part }
    }
    if (Math.hypot(q.x - p.x, q.y - p.y) <= tol) return { i, part: 'pt' }
  }
  return null
}

/** Сдвинуть точку (касательные едут с ней) или касательную (противоположная — зеркально по направлению). */
export function dragPoint(points: ScenePoint[], hit: PointHit, p: Pt, mirror = true): ScenePoint[] {
  return points.map((q, i) => {
    if (i !== hit.i) return q
    if (hit.part === 'pt') return { ...q, x: p.x, y: p.y }
    const h = { x: p.x - q.x, y: p.y - q.y }
    const other = hit.part === 'in' ? q.h_out : q.h_in
    let mirrored = other
    if (mirror && other) {
      const len = Math.hypot(other.x, other.y)
      const hl = Math.hypot(h.x, h.y) || 1
      mirrored = { x: (-h.x / hl) * len, y: (-h.y / hl) * len }
    }
    return hit.part === 'in' ? { ...q, h_in: h, h_out: mirrored } : { ...q, h_out: h, h_in: mirrored }
  })
}

/** Вставить точку на сплайне ближе всего к p. Изогнутый участок — точка получает касательные. */
export function insertPoint(points: ScenePoint[], closed: boolean, p: Pt): { points: ScenePoint[]; index: number } {
  const n = points.length
  const count = closed && n > 2 ? n : n - 1
  let best = { seg: 0, dist: Infinity, at: p }
  for (let i = 0; i < count; i++) {
    const poly = flatten([points[i], points[(i + 1) % n]], false)
    const r = nearest(poly, p)
    if (r.dist < best.dist) best = { seg: i, dist: r.dist, at: r.at }
  }
  const a = points[best.seg]
  const b = points[(best.seg + 1) % n]
  const curved = !!(a.h_out || b.h_in)
  const tx = (b.x - a.x) / 6
  const ty = (b.y - a.y) / 6
  const q: ScenePoint = curved ? { x: best.at.x, y: best.at.y, h_in: { x: -tx, y: -ty }, h_out: { x: tx, y: ty } } : { x: best.at.x, y: best.at.y }
  const index = best.seg + 1
  return { points: [...points.slice(0, index), q, ...points.slice(index)], index }
}

export const deletePoint = (points: ScenePoint[], i: number): ScenePoint[] => points.filter((_, k) => k !== i)

export const translatePoints = (points: ScenePoint[], dx: number, dy: number): ScenePoint[] => points.map((q) => ({ ...q, x: q.x + dx, y: q.y + dy }))

/** Точки стены по режиму рисования. raw — клики (line), протяжка (free) или два угла / центр и край (rect, circle). */
export function shapePoints(shape: WallShape, raw: Pt[], eps = 6): { points: ScenePoint[]; closed: boolean } {
  if (shape === 'rect' && raw.length >= 2) return { points: rectPoints(raw[0], raw[raw.length - 1]), closed: true }
  if (shape === 'circle' && raw.length >= 2) {
    const c = raw[0]
    const e = raw[raw.length - 1]
    return { points: circlePoints(c, Math.max(4, Math.hypot(e.x - c.x, e.y - c.y))), closed: true }
  }
  if (shape === 'free') {
    const simple = simplify(raw, eps)
    return { points: simple.length > 2 ? smoothHandles(simple, false) : simple.map((q) => ({ x: q.x, y: q.y })), closed: false }
  }
  return { points: raw.map((q) => ({ x: q.x, y: q.y })), closed: false }
}

export type WallDefaults = Pick<SceneWall, 'texture' | 'width' | 'tint' | 'decor' | 'blocks' | 'height_ft' | 'room'>
export type PathDefaults = Pick<ScenePath, 'texture' | 'width' | 'edge_soft' | 'opacity'>

export const WALL_DEFAULTS: WallDefaults = {
  texture: null,
  width: 24,
  tint: null,
  decor: [],
  blocks: { move: true, sight: true, light: true, sound: true },
  height_ft: 10,
  room: false,
}
export const PATH_DEFAULTS: PathDefaults = { texture: null, width: 100, edge_soft: 0.8, opacity: 1 }

export function newWall(d: WallDefaults, shape: WallShape, points: ScenePoint[], closed: boolean, level: string | null): SceneWall {
  // помещение — только у замкнутой стены
  return { id: uid('sw'), shape, points, closed, ...structuredClone(d), room: closed && !!d.room, doors: [], z: 0, level_id: level }
}

/** Помещение под точкой: замкнутая стена с флагом room, внутри которой p; из вложенных — самое маленькое. */
export function roomAt(s: MapScene | null | undefined, p: Pt, level: string | null = null): SceneWall | null {
  let best: SceneWall | null = null
  let bestArea = Infinity
  for (const w of s?.walls_art ?? []) {
    if (!w.room || !w.closed || (level && w.level_id && w.level_id !== level)) continue
    const poly = flatten(w.points, true)
    if (poly.length < 3 || !pointInPolygon(p, poly)) continue
    const area = Math.abs(polygonArea(poly))
    if (area < bestArea) {
      best = w
      bestArea = area
    }
  }
  return best
}

export function newPath(d: PathDefaults, points: ScenePoint[], level: string | null): ScenePath {
  return { id: uid('sp'), points, closed: false, ...d, z: 0, segments: [], level_id: level }
}

export function addSegment(path: ScenePath, kind: PathSegment['kind'], from_t = 0.4, to_t = 0.6): ScenePath {
  return { ...path, segments: [...path.segments, { id: uid('seg'), from_t, to_t, kind, style_key: null }] }
}

/** Смена биома: объекты с biome_key берут картинку из нового набора (нет такой — остаются), земля и свет — по пресету. */
export function swapBiome(m: BattleMap, set: BiomeSet, keepWorld = false): BattleMap {
  const objects = m.objects.map((o) => {
    const a = o.biome_key ? set.assets[o.biome_key] : undefined
    return a ? { ...o, asset_id: a.id, image_url: a.urls.original } : o
  })
  return withScene({ ...m, objects }, (s) => {
    const base = s.ground.base && !set.assets[s.ground.base] && !/^[0-9a-f-]{36}$/i.test(s.ground.base) ? set.ground : s.ground.base
    return {
      ...s,
      biome: set.id,
      season: set.season,
      ground: { ...s.ground, base: base ?? set.ground },
      world: keepWorld ? s.world : { ...s.world, ...set.world },
    }
  })
}

/** Объект из ассета биома: свободно в точке p, размер по footprint, ключ биома для смены. */
export function objectFromBiome(key: string, a: BiomeAsset, p: Pt, cell: number, extra: Partial<MapObject> = {}): MapObject {
  const w = Math.max(0.25, a.footprint?.w_cells || (a.w ?? cell) / cell)
  const h = Math.max(0.25, a.footprint?.h_cells || (a.h ?? cell) / cell)
  const tree = /tree|дерев/i.test(key + a.category)
  return {
    id: uid('o'),
    asset_id: a.id,
    image_url: a.urls.original,
    name: a.title.ru || a.title.en || key.split('/').pop() || 'Объект',
    x: Math.round(p.x),
    y: Math.round(p.y),
    w: Math.round(w * cell),
    h: Math.round(h * cell),
    rotation: 0,
    z: tree ? 5 : 2,
    height_ft: 0,
    base_ft: 0,
    climbable: false,
    cover: 'none',
    blocks_move: false,
    blocks_sight: false,
    blocks_light: false,
    walkable_top: false,
    container: false,
    interactions: [],
    hidden: false,
    biome_key: key,
    sway: isPlant(`${key} ${a.title.ru ?? ''} ${a.title.en ?? ''} ${a.category}`),
    shadow: 'auto',
    scale: 1,
    ...extra,
  }
}

/**
 * Россыпь: до count объектов из picks в круге радиуса r, случайный поворот и размер.
 * Уже стоящие в круге объекты тех же ассетов засчитываются, новые не ставятся
 * вплотную к соседям, поэтому повторный мазок не наслаивает кучу. rnd — для тестов.
 */
export function scatter(
  center: Pt,
  r: number,
  count: number,
  picks: [string, BiomeAsset][],
  cell: number,
  rnd: () => number = Math.random,
  bounds: { x0: number; y0: number; x1: number; y1: number } | null = null,
  existing: readonly MapObject[] = [],
): MapObject[] {
  if (!picks.length) return []
  const rad = (o: MapObject) => (Math.max(o.w, o.h) * (o.scale ?? 1)) / 2
  const keys = new Set(picks.map(([k]) => k))
  const near = existing.filter((o) => Math.hypot(o.x - center.x, o.y - center.y) < r + rad(o) + cell * 2)
  const have = near.filter((o) => o.biome_key && keys.has(o.biome_key) && Math.hypot(o.x - center.x, o.y - center.y) <= r).length
  const placed = [...near]
  const out: MapObject[] = []
  for (let n = count - have, tries = n * 8; n > 0 && tries > 0; tries--) {
    const ang = rnd() * Math.PI * 2
    const d = Math.sqrt(rnd()) * r
    const [key, a] = picks[Math.floor(rnd() * picks.length)]
    const o = objectFromBiome(key, a, { x: center.x + Math.cos(ang) * d, y: center.y + Math.sin(ang) * d }, cell, {
      rotation: Math.round(rnd() * 360),
      scale: Math.round((0.85 + rnd() * 0.3) * 100) / 100,
    })
    // за край карты не ставим: центр внутри, крона свешивается не больше чем наполовину
    const half = (Math.min(o.w, o.h) * (o.scale ?? 1)) / 4
    if (bounds && (o.x < bounds.x0 + half || o.x > bounds.x1 - half || o.y < bounds.y0 + half || o.y > bounds.y1 - half)) continue
    if (placed.some((q) => Math.hypot(q.x - o.x, q.y - o.y) < 0.7 * (rad(o) + rad(q)))) continue
    placed.push(o)
    out.push(o)
    n--
  }
  return out
}

/** Выбор с группами: выбрал один из группы — выбрана вся группа. */
export function expandGroups(m: BattleMap, ids: readonly string[]): string[] {
  const groups = new Set(m.objects.filter((o) => ids.includes(o.id) && o.group).map((o) => o.group))
  if (!groups.size) return [...ids]
  return [...new Set([...ids, ...m.objects.filter((o) => o.group && groups.has(o.group)).map((o) => o.id)])]
}

/** Сгруппировать выбранные объекты (одна группа на всех) или разгруппировать, если они уже одна группа. */
export function toggleGroup(m: BattleMap, ids: readonly string[]): BattleMap {
  const objs = m.objects.filter((o) => ids.includes(o.id))
  if (objs.length < 1) return m
  const same = objs.every((o) => o.group && o.group === objs[0].group)
  const g = same ? null : uid('g')
  return { ...m, objects: m.objects.map((o) => (ids.includes(o.id) ? { ...o, group: g } : o)) }
}

/** Сдвинуть всё выбранное: объекты, жетоны, свет, предметы и сплайны сцены. */
export function moveSelection(m: BattleMap, ids: readonly string[], dx: number, dy: number): BattleMap {
  const has = new Set(ids)
  const mv = <T extends { id: string; x: number; y: number }>(x: T): T => (has.has(x.id) ? { ...x, x: x.x + dx, y: x.y + dy } : x)
  const out: BattleMap = {
    ...m,
    objects: m.objects.map(mv),
    tokens: m.tokens.map(mv),
    lights: m.lights.map(mv),
    items: m.items.map(mv),
  }
  if (!m.scene) return out
  return withScene(out, (s) => ({
    ...s,
    paths: s.paths.map((x) => (has.has(x.id) ? { ...x, points: translatePoints(x.points, dx, dy) } : x)),
    walls_art: s.walls_art.map((x) => (has.has(x.id) ? { ...x, points: translatePoints(x.points, dx, dy) } : x)),
  }))
}

/** Повернуть и масштабировать выбранные объекты вокруг их собственных центров. */
export function transformObjects(m: BattleMap, ids: readonly string[], drot: number, kscale: number): BattleMap {
  const has = new Set(ids)
  return {
    ...m,
    objects: m.objects.map((o) =>
      has.has(o.id)
        ? { ...o, rotation: (((o.rotation + drot) % 360) + 360) % 360, scale: Math.max(0.1, Math.min(20, Math.round((o.scale ?? 1) * kscale * 100) / 100)) }
        : o,
    ),
  }
}

/** Сплайны в рамке (вся ось внутри) — для выбора рамкой. */
export function splinesInBox(s: MapScene | null | undefined, a: Pt, b: Pt): string[] {
  if (!s) return []
  const x0 = Math.min(a.x, b.x)
  const x1 = Math.max(a.x, b.x)
  const y0 = Math.min(a.y, b.y)
  const y1 = Math.max(a.y, b.y)
  const inside = (x: Spline) => x.points.length > 0 && x.points.every((q) => q.x >= x0 && q.x <= x1 && q.y >= y0 && q.y <= y1)
  return [...s.paths.filter(inside), ...s.walls_art.filter(inside)].map((x) => x.id)
}
