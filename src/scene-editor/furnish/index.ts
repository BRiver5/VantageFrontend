/**
 * Пресеты «помещение»: шаблон обстановки (таверна…) раскладывает ассеты библиотеки по контуру
 * помещения — не россыпью, а по правилам (см. layout.ts). Здесь — шаблоны, проёмы помещения
 * из стен сцены и сборка объектов карты.
 */
import { assetImage, assetTitle } from '../../maps/assets'
import type { MapObject, Pt } from '../../maps/types'
import { isOwn, isTwin, slotGeom } from '../../scene/openings'
import type { MapScene } from '../../scene/types'
import { uid } from '../batch'
import { loadKit, TAVERN_ROLES, type KitAssets } from './kit'
import { furnishTavern, type Opening, type Placed, type RoomShape } from './layout'
import { seededRandom } from '../../lib/random'

export type RoomPreset = { id: string; label: string; hint: string; run: typeof furnishTavern; roles: typeof TAVERN_ROLES }

export const ROOM_PRESETS: RoomPreset[] = [
  {
    id: 'tavern',
    label: 'Таверна',
    hint: 'Стойка с полками, камин, сцена, столы со стульями, еда и свечи, бочки, знамёна. Наведите на помещение и щёлкните',
    run: furnishTavern,
    roles: TAVERN_ROLES,
  },
]

function segDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l2 = dx * dx + dy * dy
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}

const toPoly = (poly: readonly Pt[], p: Pt) => {
  let d = Infinity
  for (let i = 0; i < poly.length; i++) d = Math.min(d, segDist(p, poly[i], poly[(i + 1) % poly.length]))
  return d
}

/** двери и окна на стенах этого помещения */
export function roomOpenings(scene: MapScene | null | undefined, poly: readonly Pt[], level: string | null, cell: number): Opening[] {
  const out: Opening[] = []
  for (const w of scene?.walls_art ?? []) {
    if (level != null && w.level_id != null && w.level_id !== level) continue
    for (const d of w.doors) {
      if (!isOwn(d) && !isTwin(d)) continue
      const g = slotGeom(w, d)
      if (toPoly(poly, g.mid) > w.width + cell * 0.5) continue
      out.push({ a: g.a, b: g.b, kind: d.kind })
    }
  }
  return out
}

/** раскладка → объекты карты (свет — свой у свечей и камина, остальные не светят) */
export function placedToObjects(placed: Placed[], assets: KitAssets, level: string | null): MapObject[] {
  const out: MapObject[] = []
  for (const p of placed) {
    const a = assets.get(p.item.id)
    if (!a) continue
    out.push({
      id: uid('o'),
      asset_id: a.id,
      image_url: assetImage(a),
      name: assetTitle(a),
      x: p.x,
      y: p.y,
      w: Math.round(p.item.w),
      h: Math.round(p.item.h),
      rotation: ((p.rotation % 360) + 360) % 360,
      z: p.z,
      height_ft: a.height_ft ?? 0,
      base_ft: 0,
      climbable: !!a.climbable,
      cover: a.cover ?? 'none',
      blocks_move: !!a.blocks_move,
      blocks_sight: !!a.blocks_sight,
      blocks_light: !!a.blocks_sight,
      walkable_top: !!a.walkable_top,
      container: false,
      interactions: [],
      hidden: false,
      scale: p.scale !== 1 ? Math.round(p.scale * 100) / 100 : undefined,
      flip_x: p.flip || undefined,
      shadow: p.role === 'rug' || p.role === 'stage' || p.role === 'banner' ? 'none' : 'auto',
      level_id: level,
      light: p.light
        ? {
            enabled: true,
            bright_ft: p.light.bright,
            dim_ft: p.light.dim,
            color: '#ff9a48',
            flicker: p.light.flame,
            animation: p.light.flame ? 'torch' : 'none',
          }
        : null,
    })
  }
  return out
}

/** обставить помещение: набор (кэш) + раскладка; seed — для «ещё раз» */
export async function furnishRoom(
  preset: RoomPreset,
  room: RoomShape,
  cell: number,
  seed: number,
  level: string | null,
): Promise<{ objects: MapObject[]; missing: string[] }> {
  const { kit, assets } = await loadKit(preset.roles, cell)
  const placed = preset.run(room, kit, { rnd: seededRandom(seed), cell })
  if (import.meta.env.DEV) {
    // что нашлось в библиотеке по ролям и что встало — для подбора запросов под паки
    const have = Object.fromEntries(Object.entries(kit).map(([r, l]) => [r, l?.length ?? 0]))
    const put: Record<string, number> = {}
    for (const p of placed) put[p.role] = (put[p.role] ?? 0) + 1
    console.info('[обстановка]', preset.id, { набор: have, поставлено: put })
  }
  const missing = (['bar', 'table', 'chair', 'fireplace'] as const).filter((r) => !kit[r]?.length && !(r === 'table' && kit.tableRound?.length))
  return { objects: placedToObjects(placed, assets, level), missing }
}
