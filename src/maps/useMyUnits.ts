/**
 * Мои существа на карте: кого сервер считает моими (герой и призванные) и
 * жетоны, которыми я управляю на всех этажах. Список обновляется после событий
 * карты и боя: MapField увеличивает unitsTick.
 */
import { useMemo, useState } from 'react'
import { useDelayedEffect } from '../hooks/useDelayedEffect'
import type { CombatView } from '../types/rooms'
import { myUnits, type MyUnit } from './api'
import type { BattleMap, MapToken } from './types'

export function useMyUnits({
  roomId,
  fullMap,
  isDm,
  combat,
  meUser,
  mine,
}: {
  roomId: string
  fullMap: BattleMap | null
  isDm: boolean
  combat: CombatView | null | undefined
  meUser: string | undefined
  mine: string | null
}) {
  // мои существа по серверу: герой и призванные; обновляем после событий карты и боя
  const [units, setUnits] = useState<MyUnit[]>([])
  const [unitsTick, setUnitsTick] = useState(0)
  const mapId = fullMap?.id
  useDelayedEffect(150, [roomId, mapId, isDm, unitsTick, combat?.revision], () => {
    if (!mapId || isDm) return
    myUnits(roomId).then(
      (r) => setUnits(r.map_id === mapId ? r.units : []),
      () => setUnits([]),
    )
  })

  /** мои жетоны: свой герой и призванные, которыми я управляю (на всех этажах) */
  const myTokens = useMemo(() => {
    if (!fullMap) return [] as MapToken[]
    if (units.length) return fullMap.tokens.filter((t) => units.some((u) => u.token_id === t.id))
    const ruled = new Set((combat?.combatants ?? []).filter((c) => c.controller_id && c.controller_id === meUser).map((c) => c.id))
    return fullMap.tokens.filter((t) => (mine && t.character_id === mine) || (t.combatant_id && ruled.has(t.combatant_id)))
  }, [fullMap, combat, meUser, mine, units])

  return { units, setUnitsTick, myTokens }
}
