/**
 * Игровые стены из художественных — копия app/maps/scene_walls.py для показа без сервера
 * (демо-страница). На столе их строит сервер; формулы те же, id тоже "<source_id>:<n>".
 */
import type { MapWall, Pt } from '../maps/types'
import { cumulative, flatten, slice } from './spline'
import type { DoorSlot, MapScene, SceneWall } from './types'

type Kind = 'wall' | 'door' | 'window'

function pieces(wall: SceneWall, poly: Pt[]): [Kind, Pt[], DoorSlot | null][] {
  const acc = cumulative(poly)
  const total = acc[acc.length - 1] ?? 0
  if (total <= 0) return []
  const cuts = wall.doors.map((d) => [Math.min(d.from_t, d.to_t), Math.max(d.from_t, d.to_t), d.kind, d] as const).sort((a, b) => a[0] - b[0])
  const out: [Kind, Pt[], DoorSlot | null][] = []
  let pos = 0
  for (const [from, t1, kind, slot] of cuts) {
    const t0 = Math.max(from, pos)
    if (t1 <= t0) continue
    if (t0 > pos) out.push(['wall', slice(poly, acc, pos * total, t0 * total), null])
    if (kind !== 'gap') out.push([kind, slice(poly, acc, t0 * total, t1 * total), slot])
    pos = t1
  }
  if (pos < 1) out.push(['wall', slice(poly, acc, pos * total, total), null])
  return out
}

export function wallsFor(wall: SceneWall, previous: ReadonlyMap<string, MapWall> = new Map()): MapWall[] {
  const b = wall.blocks
  if (!(b.move || b.sight || b.light || b.sound) && !wall.doors.length) return []
  const out: MapWall[] = []
  for (const [kind, line, slot] of pieces(wall, flatten(wall.points, wall.closed))) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1]
      const z = line[i]
      if (Math.hypot(z.x - a.x, z.y - a.y) < 0.5) continue
      const id = `${wall.id}:${out.length}`
      const old = previous.get(id)
      // открыта ли — как в проёме (его меняют и редактор, и игра); замок — у игровой двери
      const was = old?.kind === 'door' && old.door ? old.door : { open: false, locked: false }
      const door = kind === 'door' ? { ...was, open: slot?.open ?? was.open } : null
      out.push({ id, a, b: z, kind, height_ft: wall.height_ft, base_ft: 0, blocks: { ...b }, door, level_id: wall.level_id ?? null, source_id: wall.id })
    }
  }
  return out
}

/** Ручные стены как есть + пересобранные из сцены */
export function rebuildWalls(walls: MapWall[], scene: MapScene | null | undefined): MapWall[] {
  const previous = new Map(walls.filter((w) => w.source_id).map((w) => [w.id, w]))
  const manual = walls.filter((w) => !w.source_id)
  if (!scene) return manual
  return [...manual, ...scene.walls_art.flatMap((w) => wallsFor(w, previous))]
}
