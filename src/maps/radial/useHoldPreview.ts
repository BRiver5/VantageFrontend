/**
 * Предпросмотр времени суток (колесо мастера, редактор сцены): держится, пока сервер не догнал,
 * чтобы карта не мигнула назад.
 */
import { useEffect } from 'react'
import type { CalendarView } from '../../rooms/gm/api'
import type { MapAmbient } from '../types'
import { darknessAt } from '../../scene/sun'

/**
 * Предпросмотр времени держится, пока сервер не догнал: время в календаре то же, а темнота
 * (если связана со временем) пришла и её плавный переход закончился — иначе карта мигнёт назад.
 */
export function useHoldPreview(preview: number | null, setPreview: (m: number | null) => void, cal: CalendarView | null, ambient: MapAmbient | undefined) {
  useEffect(() => {
    if (preview == null || cal?.minute !== preview) return
    if (!cal.link_darkness || !ambient) {
      setPreview(null)
      return
    }
    const target = darknessAt(preview, cal.dawn, cal.dusk, cal.twilight, cal.night_darkness ?? 1)
    if (Math.abs((ambient.darkness ?? 0) - target) > 0.01) {
      // сервер темноту не двигает (нет активной карты, уже такая) — не ждать вечно
      const t = setTimeout(() => setPreview(null), 4000)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => setPreview(null), (ambient.darkness_duration_s ?? 0) * 1000 + 150)
    return () => clearTimeout(t)
  }, [preview, setPreview, cal, ambient])
}
