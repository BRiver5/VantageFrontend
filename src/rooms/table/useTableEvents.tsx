/**
 * Что происходит на столе у всех на глазах: находку подняли, вещь или монеты передали из рук в руки,
 * кто-то выложил предмет, кто-то бросил кости. Свои вещи летят в сумку на панели, чужие — к портрету в отряде.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Backpack } from 'lucide-react'
import { ApiError, type Currency } from '../../api'
import { CoinImg } from '../../coins'
import { Img } from '../../media'
import type { RollPayload, RoomItem } from '../../types/rooms'
import { isEngineRoll } from '../../types/rooms'
import { useRoomRoll } from '../RoomDice'
import { useRoom, useRoomEvents } from '../RoomProvider'
import { claimItem } from '../roomsApi'
import { errText, originOf, relayArt, relayKey, type Origin } from './parts'
import { COIN_ORDER, COIN_RU, bump, flyTo, relay } from './scene/motion'

const FRESH_MS = 20000
const ROLL_MS = 9000

export interface ShownRoll {
  id: string
  total: number
  ok: boolean | null
}

const seatOf = (cid: string | null | undefined) => (cid ? document.querySelector(`[data-seat="${cid}"]`) : null)
const bagOf = () => document.querySelector('[data-tool="bag"]')

export function useTableEvents() {
  const { data, roomId } = useRoom()
  const rollApi = useRoomRoll()
  const mine = data?.me.room_character_id ?? null
  const [rolls, setRolls] = useState<Record<string, ShownRoll>>({})
  const [claimError, setClaimError] = useState<string | null>(null)
  /** откуда приезжает выложенный предмет */
  const origins = useRef(new Map<string, Origin>())
  /** Сл проверок, о которых просили: у скрытой её знает только мастер */
  const dcs = useRef(new Map<string, number>())

  const showRoll = useCallback((cid: string, r: ShownRoll) => {
    setRolls((all) => ({ ...all, [cid]: r }))
    setTimeout(() => setRolls((all) => (all[cid]?.id === r.id ? Object.fromEntries(Object.entries(all).filter(([k]) => k !== cid)) : all)), ROLL_MS)
  }, [])

  useRoomEvents((msg) => {
    const fresh = !msg.ts || Date.now() - Date.parse(msg.ts) < FRESH_MS
    if (msg.type === 'item.claimed') {
      const p = msg.payload as { item_id: string; character_id: string }
      const art = document.querySelector(`[data-loot="${p.item_id}"] [data-art]`)
      const to = p.character_id === mine ? (bagOf() ?? seatOf(mine)) : seatOf(p.character_id)
      if (art && to) flyTo(art, to, () => bump(to))
      return
    }
    if (msg.type === 'item.transferred' || msg.type === 'currency.transferred') {
      if (!fresh) return
      const p = msg.payload as {
        from_character_id: string
        to_character_id: string
        name?: string
        quantity?: number
        amount?: Partial<Record<Currency, number>>
      }
      let content: ReactNode
      if (msg.type === 'item.transferred') {
        const key = relayKey(p.from_character_id, p.to_character_id, p.name ?? '')
        const art = relayArt.get(key)
        relayArt.delete(key)
        content = (
          <>
            <span className="tb-relay-art">{art ? <Img src={art} alt="" draggable={false} /> : <Backpack aria-hidden="true" />}</span>
            <span className="tb-relay-tag">
              {p.name ?? 'Предмет'}
              {(p.quantity ?? 1) > 1 && <em> ×{p.quantity}</em>}
            </span>
          </>
        )
      } else {
        const coins = COIN_ORDER.filter((c) => (p.amount?.[c] ?? 0) > 0)
        if (coins.length === 0) return
        content = (
          <>
            <span className="tb-relay-art tb-relay-coins">
              {coins.slice(0, 3).map((c, i) => (
                <CoinImg key={c} currency={c} size={40} className={`is-${i}`} />
              ))}
            </span>
            <span className="tb-relay-tag">{coins.map((c) => `${p.amount?.[c]} ${COIN_RU[c]}`).join(' · ')}</span>
          </>
        )
      }
      relay(seatOf(p.from_character_id), content, (piece) => {
        const to = p.to_character_id === mine ? (bagOf() ?? seatOf(mine)) : seatOf(p.to_character_id)
        if (to) flyTo(piece, to, () => bump(to))
      })
      return
    }
    if (msg.type === 'item.issued') {
      const p = msg.payload as { item?: RoomItem; from_character_id?: string }
      if (!p.item || p.item.holder !== 'table') return
      // кто положил: герой — от его портрета, иначе предмет приезжает от мастера
      origins.current.set(p.item.id, originOf(seatOf(p.from_character_id) ?? document.querySelector('.bh-rail')))
      return
    }
    if (msg.type === 'check.requested') {
      const p = msg.payload as { id: string; dc: number | null }
      if (p.dc != null) dcs.current.set(p.id, p.dc)
      return
    }
    if (msg.type === 'dice.rolled' && fresh) {
      const p = msg.payload as RollPayload
      const actor = msg.actor?.user_id
      const cid = ('character_id' in p ? p.character_id : null) ?? data?.members.find((m) => m.user_id === actor)?.room_character_id ?? null
      if (!cid) return
      const total = isEngineRoll(p) ? p.engine.total : p.total
      if (typeof total !== 'number') return
      const check = isEngineRoll(p) ? null : p.check
      const dc = check ? (check.dc ?? dcs.current.get(check.id)) : null
      const roll = { id: String(msg.seq), total, ok: check?.ok ?? (dc == null ? null : total >= dc) }
      void (rollApi?.whenPlayed(msg.seq) ?? Promise.resolve()).then(() => showRoll(cid, roll))
    }
  })

  useEffect(() => {
    if (!claimError) return
    const t = setTimeout(() => setClaimError(null), 2600)
    return () => clearTimeout(t)
  }, [claimError])

  const claim = async (item: RoomItem) => {
    if (!mine) return
    setClaimError(null)
    try {
      await claimItem(roomId, item.id, mine)
    } catch (e) {
      setClaimError(e instanceof ApiError && e.status === 409 ? 'Кто-то оказался быстрее!' : errText(e))
    }
  }

  return { rolls, claim, claimError, origins }
}
