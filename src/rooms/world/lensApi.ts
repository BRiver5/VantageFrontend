/**
 * Линза кампании: карта мира на столе (сервер: /rooms/{id}/world, app/routers/room_world.py).
 * Мастер выбирает мир, открывает области сквозь туман и двигает отряд; игроки получают карту, которую сервер
 * уже отфильтровал: названия и подписи — только в открытом. Об изменениях все узнают событием world.updated.
 */
import { useCallback, useEffect, useRef, useState } from 'react'

import { request, type HomebrewWorldMap } from '../../api'
import { useRoom, useRoomEvents } from '../RoomProvider'

export interface WorldReveal {
  x: number
  y: number
  /** радиус в долях ширины карты */
  r: number
}

export interface WorldLensView {
  visible: boolean
  setting_id?: string | null
  fog?: boolean
  reveals?: WorldReveal[]
  party?: [number, number] | null
  trail?: [number, number][]
  sight?: number | null
  revision?: number
  setting?: { id: string; name: string; era?: string | null } | null
  map?: HomebrewWorldMap | null
  /** мир удалён или закрыт автором */
  missing?: boolean
}

const base = (roomId: string) => `/rooms/${roomId}/world`

export const getWorldLens = (roomId: string) => request<WorldLensView>(base(roomId), { auth: true })

export const patchWorldLens = (
  roomId: string,
  body: { setting_id?: string; clear?: boolean; visible?: boolean; fog?: boolean; sight?: number; no_sight?: boolean },
) => request<WorldLensView>(base(roomId), { method: 'PATCH', body, auth: true })

export const revealWorld = (roomId: string, r: WorldReveal) => request<WorldLensView>(`${base(roomId)}/reveal`, { method: 'POST', body: r, auth: true })

export const resetWorldFog = (roomId: string) => request<WorldLensView>(`${base(roomId)}/reveal`, { method: 'DELETE', auth: true })

export const moveWorldParty = (roomId: string, x: number, y: number, trail = true) =>
  request<WorldLensView>(`${base(roomId)}/party`, { method: 'POST', body: { x, y, trail }, auth: true })

export const clearWorldParty = (roomId: string) => request<WorldLensView>(`${base(roomId)}/party`, { method: 'DELETE', auth: true })

/** Состояние линзы: снимок с сервера и перечитывание по world.updated (вид «глазами игрока» — без запросов) */
export function useWorldLens() {
  const { roomId, viewAs } = useRoom()
  const [view, setView] = useState<WorldLensView | null>(null)
  const timer = useRef(0)
  const reload = useCallback(() => {
    if (viewAs) return
    getWorldLens(roomId)
      .then(setView)
      // старый сервер без линзы — просто нет карты мира
      .catch(() => setView({ visible: false }))
  }, [roomId, viewAs])
  useEffect(() => {
    reload()
    return () => window.clearTimeout(timer.current)
  }, [reload])
  useRoomEvents((msg) => {
    if (msg.type !== 'world.updated') return
    // несколько событий подряд (мастер ведёт кистью) — один запрос
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(reload, 200)
  })
  return { view, setView, reload }
}
