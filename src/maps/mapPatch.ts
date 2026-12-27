/**
 * Изменения карты вместо целой карты (событие map.patch, сервер — app/rooms/map_feed.py).
 *
 * Патч ведёт от вида с меткой `from` к виду с меткой `to`. Метка нашей карты другая — патч не к ней:
 * карту надо перечитать. Вещи, которых патч не касается, остаются теми же объектами.
 */
import type { BattleMap } from './types'

interface CellsDiff {
  add: string[]
  remove: string[]
}

export interface MapPatch {
  map_id: string
  revision: number
  from: string
  to: string
  server_time?: string
  set?: Record<string, unknown>
  unset?: string[]
  merge?: Record<string, Record<string, unknown>>
  lists?: Record<string, { upsert: { id: string }[]; remove: string[] }>
  fog?: { explored?: CellsDiff; explored_levels?: Record<string, CellsDiff>; gone_levels?: string[] }
}

function cells(old: string[] | undefined, d: CellsDiff): string[] {
  if (!d.remove.length) return [...(old ?? []), ...d.add]
  const gone = new Set(d.remove)
  return [...(old ?? []).filter((c) => !gone.has(c)), ...d.add]
}

function things(old: { id: string }[], d: { upsert: { id: string }[]; remove: string[] }): { id: string }[] {
  const fresh = new Map(d.upsert.map((x) => [x.id, x]))
  const gone = new Set(d.remove)
  const out: { id: string }[] = []
  for (const x of old) {
    if (gone.has(x.id)) continue
    out.push(fresh.get(x.id) ?? x)
    fresh.delete(x.id)
  }
  return [...out, ...fresh.values()]
}

/** null — патч не к этой карте, её надо перечитать */
export function applyMapPatch(map: BattleMap, p: MapPatch): BattleMap | null {
  if (map.id !== p.map_id) return null
  // уже знаем: карту перечитали раньше, чем дошёл патч
  if (map.view_tag === p.to || map.revision > p.revision) return map
  if (map.view_tag !== p.from) return null
  const next: Record<string, unknown> = { ...map, ...p.set, view_tag: p.to, server_time: p.server_time }
  for (const key of p.unset ?? []) delete next[key]
  for (const [key, fields] of Object.entries(p.merge ?? {})) next[key] = { ...(next[key] as object), ...fields }
  for (const [key, d] of Object.entries(p.lists ?? {})) next[key] = things((next[key] ?? []) as { id: string }[], d)
  if (p.fog) {
    const fog = { ...(next.fog as { explored?: string[]; explored_levels?: Record<string, string[]> }) }
    if (p.fog.explored) fog.explored = cells(fog.explored, p.fog.explored)
    if (p.fog.explored_levels) {
      const gone = new Set(p.fog.gone_levels)
      const was = Object.fromEntries(Object.entries(fog.explored_levels ?? {}).filter(([id]) => !gone.has(id)))
      fog.explored_levels = { ...was, ...Object.fromEntries(Object.entries(p.fog.explored_levels).map(([id, d]) => [id, cells(was[id], d)])) }
    }
    next.fog = fog
  }
  return next as unknown as BattleMap
}
