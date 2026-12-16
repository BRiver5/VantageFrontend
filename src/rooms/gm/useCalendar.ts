/**
 * Календарь комнаты для карты: время суток (солнце, тени, темнота) и смена времени мастером.
 * Сервер шлёт calendar.updated всем — время у всех одно.
 */
import { useCallback, useState } from 'react'
import { useRoom, useRoomEvents } from '../RoomProvider'
import { getCalendar, setDate, type CalendarView } from './api'
import type { DayClock } from '../../scene/sun'
import { useAsync } from '../../hooks/useAsync'

export function useCalendar() {
  const { roomId, viewAs } = useRoom()
  const preview = viewAs?.calendar as CalendarView | undefined
  const [cal, setCal] = useState<CalendarView | null>(null)
  useAsync(
    [roomId, viewAs],
    () => {
      if (viewAs) return
      return getCalendar(roomId)
    },
    setCal,
    () => undefined,
  )
  useRoomEvents((msg) => {
    if (!viewAs && msg.type === 'calendar.updated') setCal((msg.payload as { calendar: CalendarView }).calendar)
  })
  const view = preview ?? cal
  /** поставить время суток в тот же день */
  const setMinute = useCallback(
    async (minute: number) => {
      if (!cal?.date || cal.year == null) return
      const m = ((Math.round(minute) % 1440) + 1440) % 1440
      setCal(await setDate(roomId, { year: cal.year, month: cal.date.month, day: cal.date.day, hour: Math.floor(m / 60), minute: m % 60 }))
    },
    [cal, roomId],
  )
  return { cal: view, setMinute }
}

/** Часы для солнца сцены; без времени (скрыто от игрока) — null: сцена как настроена. */
export function clockOf(cal: CalendarView | null, minute?: number | null): DayClock | null {
  const m = minute ?? cal?.minute
  if (m == null) return null
  return { minute: m, dawn: cal?.dawn, dusk: cal?.dusk, twilight: cal?.twilight, night_darkness: cal?.night_darkness, link_darkness: cal?.link_darkness }
}
