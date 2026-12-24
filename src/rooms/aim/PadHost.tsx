/** Джойстик телефона поверх комнаты: переводит палец в наведение и показывает тех, кого герой видит на карте */
import { useEffect, useMemo, useRef, useState } from 'react'
import { aimMessage, aimShape, tokensIn } from '../../maps/aimShape'
import { areaCells, dist, pxPerFt } from '../../maps/geometry'
import type { BattleMap, MapToken, Pt } from '../../maps/types'
import { eyeSights, inSight } from '../../scene/light/engine'
import type { SheetSlot } from '../../types/character'
import { useRoom } from '../RoomProvider'
import type { DeedApi } from '../table/useDeed'
import { unitOfToken } from '../table/units'
import { AimPad } from './AimPad'

/** Кто попадает на джойстик: в круге и на виду у своих жетонов — как на самой карте */
export function padTokens(map: BattleMap, caster: MapToken, eyes: string[], radiusFt: number): MapToken[] {
  const sights = eyeSights(map, { isDm: false, eyes }, (t) => t)
  const px = radiusFt * pxPerFt(map.grid)
  return map.tokens.filter((t) => t.id !== caster.id && !t.hidden && dist(t, caster) <= px && (!sights || eyes.includes(t.id) || inSight(sights, t)))
}

export function PadHost({
  d,
  map,
  caster,
  eyes,
  artOf,
  slots,
}: {
  d: DeedApi
  map: BattleMap
  caster: MapToken
  eyes: string[]
  artOf: (t: MapToken) => string | null
  slots: SheetSlot[]
}) {
  const { sendEphemeral } = useRoom()
  const spec = d.aimSpec!
  const ppf = pxPerFt(map.grid)
  const tg = spec.targeting
  const atPoint = tg.mode === 'area_at_point' || tg.mode === 'point'
  // дальнобойные заклинания бьют на сотни футов: круг показывает ближние 60, дальше уже не прицелиться пальцем
  const radius = atPoint
    ? Math.min(60, (tg.range_ft ?? 60) + (tg.size_ft ?? 0))
    : tg.mode === 'area_from_self'
      ? (tg.size_ft ?? 15) * 1.2
      : Math.min(60, tg.range_ft ?? 60)
  const seen = useMemo(() => padTokens(map, caster, eyes, radius), [map, caster, eyes, radius])

  // сразу наведены на ближайшего врага
  const [at, setAt] = useState<Pt>(() => {
    const foe = seen.filter((t) => t.side !== caster.side).sort((a, b) => dist(a, caster) - dist(b, caster))[0]
    return foe ? { x: foe.x, y: foe.y } : { x: caster.x + map.grid.cell_px * 3, y: caster.y }
  })
  const shape = aimShape(spec, map, caster, at)
  const setAim = d.setAim
  const sent = useRef(0)
  const { x, y, angle_deg } = shape.req
  useEffect(() => {
    setAim({ ...(x != null ? { x, y } : {}), ...(angle_deg != null ? { angle_deg } : {}) })
    const now = performance.now()
    if (now - sent.current > 70) {
      sent.current = now
      sendEphemeral(aimMessage(spec, map, caster, aimShape(spec, map, caster, at)))
    }
    // карта и жетон меняются от чужих ходов — на наведение это не влияет
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [x, y, angle_deg, setAim])

  const polygon = d.aimInfo?.polygon?.length ? d.aimInfo.polygon.map(([px, py]) => ({ x: px, y: py })) : shape.polygon
  const under = new Set(
    d.aimInfo ? d.aimInfo.tokens.map((t) => t.token_id) : tokensIn(areaCells(polygon, map.grid, map.grid.area_rule), seen, map.grid).map((t) => t.id),
  )
  const ft = (p: Pt) => ({ x: (p.x - caster.x) / ppf, y: (p.y - caster.y) / ppf })
  const preset = d.deed?.kind === 'preset' ? d.deed.preset : null
  const levels = preset?.level ? slots.filter((s) => s.max > 0 && s.level >= preset.level!) : []

  return (
    <AimPad
      title={spec.spell}
      element={spec.element}
      art={artOf(caster)}
      polygon={polygon.map(ft)}
      radius={radius}
      targets={seen.map((t) => {
        const unit = unitOfToken(t, d.mode)
        const chance = unit ? d.chances[unit] : undefined
        return {
          id: t.id,
          name: t.label,
          art: artOf(t),
          side: t.side ?? 'neutral',
          dx: ft(t).x,
          dy: ft(t).y,
          size: t.size,
          hit: under.has(t.id),
          note: chance != null ? `${Math.round(chance * 100)}%` : undefined,
        }
      })}
      slots={levels.map((s) => ({ level: s.level, left: s.current }))}
      slot={d.opts.slot?.level ?? 0}
      busy={d.busy}
      onSlot={(level) => {
        const s = levels.find((q) => q.level === level && q.current > 0)
        if (s) d.patch({ slot: { level: s.level, pool: s.pool } })
      }}
      onAim={(p) => setAt({ x: caster.x + p.x * ppf, y: caster.y + p.y * ppf })}
      onCast={() => d.commit({ aim: shape.req })}
      onClose={d.cancel}
    />
  )
}
