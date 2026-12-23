/**
 * Пространства в стенах для редактора сцены: найти под точкой, создать или поправить запись
 * scene.interiors (пол, крыша, свет), забыть; обставить помещение пресетом («принять / убрать / ещё раз»).
 */
import type { BattleMap, Pt } from '../maps/types'
import { gridSize } from '../maps/hex'
import { flatten } from '../scene/spline'
import type { SceneInterior } from '../scene/types'
import { blockersOf, enclosedArea, innerPoint, interiorAt, INTERIOR_LIGHT, pointInPolygon } from '../scene/interiors'
import { uid } from './batch'
import type { EditorCtx } from './editorCtx'
import type { SpaceTarget } from './editorModel'
import { furnishRoom, ROOM_PRESETS, roomOpenings } from './furnish'
import { roomAt, withScene } from './sceneOps'

/**
 * Пространство под точкой: сохранённое (scene.interiors), замкнутая стена-«помещение» или любое место,
 * замкнутое стенами (заливка; двери и окна не мешают, пролом — мешает). Нет — null.
 */
export function spaceAt(E: EditorCtx, p: Pt): SpaceTarget | null {
  const { scene, map, g, level } = E
  const have = interiorAt(scene, p, level)
  if (have) return { id: have.id, poly: have.points }
  const wall = roomAt(scene, p, level)
  if (wall) return { id: null, poly: flatten(wall.points, true), wallId: wall.id }
  const size = gridSize(g)
  const poly = enclosedArea(blockersOf(scene, map.walls, level), size.w + g.offset_x, size.h + g.offset_y, p)
  return poly ? { id: null, poly } : null
}

/**
 * Правка пространства: первая создаёт запись в scene.interiors (без крыши — только пол; пол стены-«помещения»
 * переезжает в неё), дальше — правит её. first — новая точка отмены.
 */
export function updateSpace(E: EditorCtx, t: SpaceTarget, patch: Partial<SceneInterior>, first: boolean) {
  const { live, level } = E
  const id = (t.id ??= uid('room'))
  live(
    (m) =>
      withScene(m, (sc) => {
        const list = sc.interiors ?? []
        const have = list.find((r) => r.id === id)
        let walls = sc.walls_art
        let base: SceneInterior = have ?? { id, points: t.poly, light: INTERIOR_LIGHT, roof: false, level_id: level }
        const w = !have && t.wallId ? walls.find((x) => x.id === t.wallId) : null
        if (w?.floor) {
          base = { ...base, floor: w.floor, floor_tile_px: w.floor_tile_px }
          walls = walls.map((x) => (x.id === w.id ? { ...x, floor: null } : x))
        }
        const next = { ...base, ...patch }
        return { ...sc, walls_art: walls, interiors: have ? list.map((r) => (r.id === id ? next : r)) : [...list, next] }
      }),
    first,
  )
}

export function forgetSpace(E: EditorCtx, t: SpaceTarget) {
  E.change((m) =>
    withScene(m, (sc) => ({
      ...sc,
      interiors: (sc.interiors ?? []).filter((r) => r.id !== t.id),
      walls_art: t.wallId ? sc.walls_art.map((x) => (x.id === t.wallId ? { ...x, floor: null } : x)) : sc.walls_art,
    })),
  )
  t.id = null
}

/** Что показать в колесе пространства: запись, пол, размер плитки, крыша, свет, площадь в клетках */
export function spaceInfo(E: EditorCtx, t: SpaceTarget) {
  const { scene, g } = E
  const rec = t.id ? (scene.interiors ?? []).find((r) => r.id === t.id) : undefined
  const wall = t.wallId ? scene.walls_art.find((x) => x.id === t.wallId) : undefined
  let area = 0
  t.poly.forEach((a, i) => {
    const b = t.poly[(i + 1) % t.poly.length]
    area += a.x * b.y - b.x * a.y
  })
  return {
    rec,
    floor: rec?.floor ?? wall?.floor ?? null,
    tile: rec?.floor_tile_px ?? wall?.floor_tile_px ?? 256,
    info: {
      saved: !!rec || !!wall?.floor,
      roof: !!rec && rec.roof !== false,
      light: rec?.light ?? INTERIOR_LIGHT,
      hasFloor: !!(rec?.floor ?? wall?.floor),
      cells: Math.max(1, Math.round(Math.abs(area) / 2 / (g.cell_px * g.cell_px))),
    },
  }
}

/**
 * Обставить помещение пресетом: раскладка по правилам шаблона, одной правкой (отмена — целиком).
 * replace — что поставили прошлой попыткой («ещё раз» заменяет её).
 */
export async function runFill(E: EditorCtx, poly: Pt[], seed: number, replace: string[]) {
  const { obj, fill, setFill, view, level, scene, g, change, flash } = E
  const preset = ROOM_PRESETS.find((x) => x.id === obj.room) ?? ROOM_PRESETS.find((x) => x.id === fill?.preset)
  if (!preset) return
  setFill((f) => (replace.length && f ? { ...f, busy: true } : { ids: [], poly, seed, preset: preset.id, busy: true }))
  const drop = new Set(replace)
  const blocked = (view?.objects ?? [])
    .filter((o) => !drop.has(o.id) && (level == null || o.level_id == null || o.level_id === level) && pointInPolygon(o, poly))
    .map((o) => ({ x: o.x, y: o.y, w: o.w * (o.scale ?? 1), h: o.h * (o.scale ?? 1), rot: o.rotation ?? 0 }))
  const room = { poly, openings: roomOpenings(scene, poly, level, g.cell_px), blocked }
  let res: Awaited<ReturnType<typeof furnishRoom>>
  try {
    res = await furnishRoom(preset, room, g.cell_px, seed, level)
  } catch {
    res = { objects: [], missing: [] }
  }
  if (!res.objects.length) {
    setFill(replace.length ? (f) => (f ? { ...f, busy: false } : f) : null)
    flash('Не нашлось ассетов: мебель таверны — из паков библиотеки, они видны только вошедшим')
    return
  }
  const ids = res.objects.map((o) => o.id)
  // обставили таверной — помещение теперь «Таверна»: по названию карта включает её звуки и музыку
  change((m) => nameRoom({ ...m, objects: [...m.objects.filter((o) => !drop.has(o.id)), ...res.objects] }, poly, preset.label, level))
  setFill({ ids, poly, seed, preset: preset.id, busy: false })
  if (res.missing.length) {
    const RU: Record<string, string> = { bar: 'барной стойки', table: 'столов', chair: 'стульев', fireplace: 'камина' }
    flash(`В библиотеке нет ${res.missing.map((r) => RU[r] ?? r).join(', ')} — расставлено без них`)
  }
}

/** Подписать помещение; своё название мастера не трогаем. Записи ещё нет — заводим (без крыши: она остаётся как была) */
export function nameRoom(m: BattleMap, poly: Pt[], name: string, level: string | null): BattleMap {
  const p = innerPoint(poly)
  if (!m.scene || !p) return m
  return withScene(m, (sc) => {
    const list = sc.interiors ?? []
    const have = interiorAt(sc, p, level)
    if (have) return have.name ? sc : { ...sc, interiors: list.map((r) => (r === have ? { ...r, name } : r)) }
    // пол стены-«помещения» переезжает в запись, как в updateSpace
    const wall = roomAt(sc, p, level)
    const room: SceneInterior = { id: uid('room'), points: poly, light: INTERIOR_LIGHT, roof: false, level_id: level, name }
    if (wall?.floor) Object.assign(room, { floor: wall.floor, floor_tile_px: wall.floor_tile_px })
    return {
      ...sc,
      interiors: [...list, room],
      walls_art: wall?.floor ? sc.walls_art.map((x) => (x.id === wall.id ? { ...x, floor: null } : x)) : sc.walls_art,
    }
  })
}

/** Обстановку убрали — название от неё тоже; запись, в которой больше ничего нет, не нужна */
export function unnameRoom(m: BattleMap, poly: Pt[], name: string | undefined, level: string | null): BattleMap {
  const p = innerPoint(poly)
  if (!m.scene || !p) return m
  return withScene(m, (sc) => {
    const have = interiorAt(sc, p, level)
    if (!have || have.name !== name) return sc
    const empty = !have.floor && have.roof === false
    return { ...sc, interiors: (sc.interiors ?? []).flatMap((r) => (r !== have ? [r] : empty ? [] : [{ ...r, name: null }])) }
  })
}

export function rejectFill(E: EditorCtx) {
  const { fill } = E
  if (!fill) return
  const drop = new Set(fill.ids)
  const label = ROOM_PRESETS.find((x) => x.id === fill.preset)?.label
  E.change((m) => unnameRoom({ ...m, objects: m.objects.filter((o) => !drop.has(o.id)) }, fill.poly, label, E.level))
  E.setFill(null)
}

export const retryFill = (E: EditorCtx) => {
  const { fill } = E
  return fill && !fill.busy && void runFill(E, fill.poly, fill.seed + 1 + Math.floor(Math.random() * 1000), fill.ids)
}
