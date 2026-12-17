/**
 * Время суток и погода карты для MapField: солнце и тени у всех, мастер тянет
 * время и погоду в круговом меню. Предпросмотр держится, пока сервер не
 * прислал то же самое; shownMap — видимая карта с учётом времени и предпросмотра.
 */
import { useEffect, useMemo, useState } from 'react'
import { clockOf, useCalendar } from '../../rooms/gm/useCalendar'
import type { AnyCreature } from '../../types/rooms'
import { mapAtTime } from '../../scene/sun'
import { maskTokenLabels } from '../partyOverlays'
import type { BattleMap } from '../types'
import { useHoldPreview } from './useHoldPreview'

export function useDayWeather(map: BattleMap | null, creatures: AnyCreature[] | undefined, isDm: boolean) {
  const { cal, setMinute } = useCalendar()
  const [dayPreview, setDayPreview] = useState<number | null>(null)
  const [weatherPreview, setWeatherPreview] = useState<BattleMap['weather'] | null>(null)
  // предпросмотр погоды держится, пока сервер не прислал такую же
  useEffect(() => {
    if (weatherPreview && JSON.stringify(map?.weather ?? null) === JSON.stringify(weatherPreview)) setWeatherPreview(null)
  }, [map?.weather, weatherPreview])
  useHoldPreview(dayPreview, setDayPreview, cal, map?.ambient)
  const shownMap = useMemo(
    () => {
      if (!map) return null
      const timed = mapAtTime(maskTokenLabels(map, creatures ?? [], isDm), clockOf(cal, dayPreview), dayPreview != null)
      return weatherPreview ? { ...timed, weather: weatherPreview } : timed
    },
    [map, creatures, isDm, cal, dayPreview, weatherPreview],
  )
  return { cal, setMinute, dayPreview, setDayPreview, weatherPreview, setWeatherPreview, shownMap }
}
