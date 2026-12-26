/** Кто правит городом: лицо и имя над списком мест. Тот же человек попадёт в статью города. */
import { useEffect, useState } from 'react'

import type { GeneratedSet } from '../../../api/namegen'
import type { CityData } from '../../../api/worldCities'
import { SetHost } from '../../../npc/SetHost'
import { townSet } from './article'
import type { CityProfile } from './profile'

export function CityRuler({ data, profile }: { data: CityData; profile: CityProfile }) {
  const [town, setTown] = useState<GeneratedSet | null>(null)
  const { seed, size } = data
  // название на человека не влияет, а правят его по букве
  const key = JSON.stringify([seed, size, profile.theme, profile.trades])
  useEffect(() => {
    let live = true
    void townSet({ name: data.name || 'Город', size, seed, profile }).then((s) => live && setTown(s))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return town && <SetHost set={town} />
}
