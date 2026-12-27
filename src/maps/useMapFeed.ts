/**
 * События карты для MapField: шаги, чужое перетаскивание, пинги, эффекты,
 * чужое наведение. Здесь же живут то, что показывают только эти события:
 * фигуры чужого наведения, сообщения карты и сработавшие триггеры.
 */
import { useState, type Dispatch, type RefObject, type SetStateAction } from 'react'
import { useRoomEvents } from '../rooms/RoomProvider'
import { sfxFor } from './assets'
import { areaCells, areaPolygon, pathPoints, pxPerFt } from './geometry'
import type { AreaVolume } from './render/types'
import type { MapCanvasHandle } from './MapCanvas'
import { parsePing, pingColor, userColor } from './pings'
import type { BattleMap, MapVfx, Pt } from './types'

/** Фигура чужого наведения */
export interface Ghost {
  polygon: Pt[]
  color: string
  at: number
  /** та же объёмная область, что видит наводящий */
  volume: AreaVolume | null
}

export function useMapFeed({
  map,
  canvas,
  meUser,
  setDrags,
  setUnitsTick,
  flash,
}: {
  map: BattleMap | null
  canvas: RefObject<MapCanvasHandle | null>
  meUser: string | undefined
  setDrags: Dispatch<SetStateAction<Record<string, Pt>>>
  setUnitsTick: Dispatch<SetStateAction<number>>
  flash: (text: string) => void
}) {
  const [ghosts, setGhosts] = useState<Record<string, Ghost>>({})
  const [messages, setMessages] = useState<{ id: number; text: string }[]>([])
  const [fired, setFired] = useState<{ id: number; text: string }[]>([])

  useRoomEvents((msg) => {
    if (!map) return
    const p = msg.payload as Record<string, unknown>
    if (msg.type === 'map.token_moved') {
      const path = (p.path as [number, number][] | undefined) ?? []
      if (path.length > 1) canvas.current?.walk(String(p.token_id), pathPoints(map.grid, path))
      setDrags((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== p.token_id)))
      setUnitsTick((n) => n + 1)
      return
    }
    if (msg.type === 'map.updated' || msg.type === 'map.patch' || msg.type === 'map.door') {
      setUnitsTick((n) => n + 1)
      return
    }
    const live = !msg.ts || Date.now() - Date.parse(msg.ts) < 15000
    if (msg.type === 'map.item') {
      setUnitsTick((n) => n + 1)
      if (!live) return
      const tk = map.tokens.find((t) => t.id === (p.token_id ?? p.to_token_id))
      const at = p.x != null ? { x: Number(p.x), y: Number(p.y) } : tk ? { x: tk.x, y: tk.y } : null
      if (at) canvas.current?.effect(p.action === 'dropped' ? 'impact.bludgeoning' : 'buff.arcane', at, map.grid.cell_px * 0.4)
      if (p.action === 'handed' && p.name) flash(`Передано: ${p.name}`)
      return
    }
    if (msg.type === 'map.message' && live) {
      const id = msg.seq ?? Date.now()
      setMessages((l) => [...l.slice(-2), { id, text: String(p.text ?? '') }])
      setTimeout(() => setMessages((l) => l.filter((x) => x.id !== id)), 7000)
      return
    }
    if (msg.type === 'map.trigger_fired' && live) {
      const id = msg.seq ?? Date.now()
      const n = Array.isArray(p.log) ? p.log.length : 0
      setFired((l) => [...l.slice(-3), { id, text: `⚡ ${String(p.name ?? 'Триггер')}${n ? ` · ${n} шаг.` : ''}` }])
      setTimeout(() => setFired((l) => l.filter((x) => x.id !== id)), 6000)
      return
    }
    const fromOther = (p.user_id as string | undefined) !== meUser
    if (msg.type === 'map.drag' && fromOther && p.map_id === map.id) {
      const id = String(p.token_id)
      setDrags((d) => ({ ...d, [id]: { x: Number(p.x), y: Number(p.y) } }))
      setTimeout(() => setDrags((d) => (d[id]?.x === Number(p.x) ? Object.fromEntries(Object.entries(d).filter(([k]) => k !== id)) : d)), 1500)
      return
    }
    if (msg.type === 'map.ping' && fromOther && p.map_id === map.id) {
      const pg = parsePing(p)
      if (!pg) return
      canvas.current?.ping(pg.at, pingColor(pg.kind, pg.color ?? userColor(pg.userId)), pg.kind)
      if (pg.kind === 'pan') canvas.current?.panTo(pg.at, pg.zoom)
      return
    }
    if (msg.type === 'map.aim' && fromOther && p.map_id === map.id) {
      const caster = map.tokens.find((t) => t.id === p.token_id)
      const origin = (p.origin as [number, number] | undefined) ?? (caster ? [caster.x, caster.y] : [0, 0])
      const ppf = pxPerFt(map.grid)
      const poly = areaPolygon(String(p.shape ?? 'sphere'), { x: origin[0], y: origin[1] }, Number(p.size_ft ?? 5) * ppf, Number(p.angle_deg ?? 0), Number(p.width_ft ?? 5) * ppf)
      const uid = String(p.user_id)
      const shape = String(p.shape ?? 'sphere')
      // color — стихия заклинания; у линии прицела объёма нет
      const element = typeof p.color === 'string' ? p.color : 'arcane'
      setGhosts((g) => ({
        ...g,
        [uid]: {
          polygon: poly,
          color: '#b48cff',
          at: Date.now(),
          volume: p.label === 'area' ? {
            shape, polygon: poly, cells: areaCells(poly, map.grid, map.grid.area_rule), origin: { x: origin[0], y: origin[1] },
            angle: Number(p.angle_deg ?? 0), size: Number(p.size_ft ?? 5) * ppf, width: Number(p.width_ft ?? 5) * ppf,
            element, ok: true, t0: g[uid]?.volume?.t0 ?? performance.now(),
          } : null,
        },
      }))
      setTimeout(() => setGhosts((g) => (g[uid] && Date.now() - g[uid].at > 2400 ? Object.fromEntries(Object.entries(g).filter(([k]) => k !== uid)) : g)), 2600)
      return
    }
    if (msg.type === 'map.vfx') {
      const v = p as unknown as MapVfx
      // звуки этапов: первый ассет по тегам, если он есть в библиотеке
      const pr = v.presentation
      ;[pr?.cast, pr?.area ?? pr?.impact].forEach((st, i) => {
        if (!st?.sfx_tags?.length) return
        void sfxFor(st.sfx_tags).then((a) => {
          if (!a) return
          setTimeout(() => {
            const au = new Audio(a.urls.ogg || a.urls.original)
            au.volume = 0.7
            void au.play().catch(() => undefined)
          }, i ? 450 + (st.delay_ms ?? 0) : 0)
        })
      })
      canvas.current?.vfx(v, (cid) => {
        const t = map.tokens.find((x) => x.combatant_id === cid || x.id === cid)
        return t ? { x: t.x, y: t.y } : null
      })
    }
  })

  return { ghosts, messages, fired }
}
