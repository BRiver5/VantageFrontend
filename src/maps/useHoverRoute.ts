/**
 * Маршрут под курсором для выбранного жетона: путь, цена и кто ударит атакой по возможности — от сервера.
 * Запрос уходит, когда курсор задержался на клетке; ответ не про нынешнюю клетку не показываем.
 */
import { useEffect, useState } from 'react'
import { cellOf } from './geometry'
import { previewRoute, type RoutePreview } from './ruler/api'
import type { BattleMap, MapToken, Pt } from './types'

export function useHoverRoute(o: {
  roomId: string
  map: BattleMap | null
  token: MapToken | null
  hover: Pt | null
  mode: 'walk' | 'fly'
  height: number
}): RoutePreview | null {
  const { roomId, map, token, hover, mode, height } = o
  const cell = map && hover ? cellOf(map.grid, hover).join(',') : null
  const from = map && token ? cellOf(map.grid, token).join(',') : null
  const key = cell && from && cell !== from ? `${token!.id}:${from}>${cell}:${mode}${mode === 'fly' ? height : ''}` : null
  const [got, setGot] = useState<{ key: string; route: RoutePreview | null } | null>(null)
  const mapId = map?.id
  const tokenId = token?.id
  useEffect(() => {
    if (!key || !mapId || !tokenId || !cell) return
    let live = true
    const t = setTimeout(() => {
      previewRoute(roomId, mapId, tokenId, {
        waypoints: [cell.split(',').map(Number) as [number, number]],
        mode,
        ...(mode === 'fly' ? { elevation_ft: height } : {}),
      }).then(
        (r) => live && setGot({ key, route: r.route ?? null }),
        () => live && setGot({ key, route: null }),
      )
    }, 70)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [key, cell, roomId, mapId, tokenId, mode, height])
  return key && got?.key === key ? got.route : null
}
