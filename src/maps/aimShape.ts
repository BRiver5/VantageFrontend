/**
 * Фигура наведения заклинания на карте: из положения мыши (или джойстика)
 * строим запрос к серверу и свою фигуру, которую рисуем до его ответа.
 */
import { angleTo, areaCells, areaPolygon, dist, pxPerFt } from './geometry'
import type { AimInfo, AimRequest, BattleMap, MapToken, Pt, SpellTargeting } from './types'

/** Что сейчас наводится */
export interface AimSpec {
  targeting: SpellTargeting
  /** жетон заклинателя */
  casterCombatantId: string
  color: string
  spell: string
}

/** Запрос наведения и своя фигура до ответа сервера */
export interface AimShape {
  req: AimRequest
  polygon: Pt[]
  origin: Pt
}

/** из положения мыши — запрос наведения и своя фигура до ответа сервера */
export function aimShape(aim: AimSpec, map: BattleMap, caster: MapToken, p: Pt): AimShape {
  const g = map.grid
  const ppf = pxPerFt(g)
  const tg = aim.targeting
  const from = { x: caster.x, y: caster.y }
  const angle = Math.round(angleTo(from, p) / (tg.joystick?.step_deg || 1)) * (tg.joystick?.step_deg || 1)
  const size = (tg.size_ft ?? 5) * ppf
  const width = (tg.width_ft ?? 5) * ppf
  if (tg.mode === 'area_from_self') {
    const r0 = (caster.size * g.cell_px) / 2
    const edge = tg.shape === 'emanation' || tg.shape === 'sphere' ? from : { x: from.x + Math.cos((angle * Math.PI) / 180) * r0, y: from.y + Math.sin((angle * Math.PI) / 180) * r0 }
    return { req: { angle_deg: angle }, polygon: areaPolygon(tg.shape ?? 'cone', edge, size, angle, width, r0), origin: edge }
  }
  if (tg.mode === 'area_at_point' || tg.mode === 'point') {
    const range = (tg.range_ft ?? 60) * ppf
    const d = Math.min(dist(from, p), range)
    const a = (angleTo(from, p) * Math.PI) / 180
    const at = { x: from.x + Math.cos(a) * d, y: from.y + Math.sin(a) * d }
    return { req: { x: Math.round(at.x), y: Math.round(at.y) }, polygon: areaPolygon(tg.shape ?? 'sphere', at, size, angle, width), origin: at }
  }
  // луч до первой цели (атака заклинанием, лук)
  const range = (tg.range_ft ?? 60) * ppf
  return { req: { angle_deg: angle }, polygon: areaPolygon('line', from, range, angle, g.cell_px * 0.3), origin: from }
}

/** наведение: фигура от сервера, а до ответа — своя */
export function aimOverlayOf(aim: AimSpec, aimInfo: AimInfo | null | undefined, local: AimShape | null, grid: BattleMap['grid']) {
  const serverPoly = aimInfo?.polygon?.map(([x, y]) => ({ x, y }))
  const aimPoly = serverPoly?.length || local ? (serverPoly?.length ? serverPoly : local!.polygon) : null
  return aimPoly
    ? {
        polygon: aimPoly,
        color: aim.color,
        origin: aimInfo?.origin ? { x: aimInfo.origin[0], y: aimInfo.origin[1] } : local?.origin,
        ok: aimInfo ? aimInfo.in_range : true,
        cells: aim.targeting.mode === 'area_from_self' || aim.targeting.mode === 'area_at_point' ? areaCells(aimPoly, grid, grid.area_rule) : undefined,
      }
    : null
}
