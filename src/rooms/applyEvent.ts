/**
 * Состояние комнаты на клиенте и применение событий WebSocket.
 *
 * Принцип контракта: ответ REST экран не меняет — его меняют события, поэтому у
 * всех участников порядок один и тот же. Функции здесь чистые: идемпотентны
 * (upsert по id), потому что один и тот же seq может прийти дважды при sync.
 *
 * Мастер и игроки получают РАЗНЫЕ события с разными номерами (например,
 * creature.updated — полное мастеру и урезанное игрокам); чужое приходит как
 * `noop`. Поэтому в состоянии существа лежат в том виде, в каком их прислали
 * именно этой роли (RoomCreature или CreaturePlayerView).
 */
import type {
  AnyCreature,
  CharacterCard,
  RoomClock,
  SharedNote,
  CombatActionResult,
  CombatView,
  OnlineUser,
  Room,
  RoomCreature,
  RoomEventMessage,
  RoomItem,
  RoomMemberView,
  RoomRole,
  RoomStatus,
} from '../types/rooms'
import { applyMapPatch, type MapPatch } from '../maps/mapPatch'
import type { BattleMap } from '../maps/types'
import { isGmRole } from './perms/permissions'
import { chatOf, mergeChat, type RoomData } from './roomData'

// Состояние комнаты и журнал лежат в roomData.ts и roomJournal.ts, прежние имена — отсюда.
export { CHAT_LIMIT, chatOf, fromSnapshot, mergeChat, type RoomData, type RoomExtras } from './roomData'
export { LOG_LIMIT, describeEvent, pushLog, rollSummary, statusRu } from './roomJournal'

const byOrder = <T extends { order: number }>(list: T[]) => [...list].sort((a, b) => a.order - b.order)

/* ---------- мелкие помощники ---------- */

const upsert = <T extends { id: string }>(list: T[], item: T): T[] => {
  const i = list.findIndex((x) => x.id === item.id)
  if (i < 0) return [...list, item]
  const next = list.slice()
  next[i] = item
  return next
}
const without = <T extends { id: string }>(list: T[], id: string): T[] => list.filter((x) => x.id !== id)

/** Данные мёрджим поверх старых: у room.updated нет invite_code, даже у мастера */
const mergeRoom = (room: Room, patch: Partial<Room>): Room => ({ ...room, ...patch, invite_code: room.invite_code ?? patch.invite_code })

const mark = (members: RoomMemberView[], online: OnlineUser[]): RoomMemberView[] => {
  const on = new Set(online.map((o) => o.user_id))
  return members.map((m) => (m.online === on.has(m.user_id) ? m : { ...m, online: on.has(m.user_id) }))
}

/** Обновить карточки и существ, которые пришли внутри результата боя */
function mergeCombat(combat: CombatView | null, upd: { id: string; card?: CharacterCard; creature?: AnyCreature }[]): CombatView | null {
  if (!combat) return combat
  const byId = new Map(upd.map((u) => [u.id, u]))
  return {
    ...combat,
    combatants: combat.combatants.map((c) => {
      const u = byId.get(c.id)
      return u ? { ...c, card: u.card ?? c.card, creature: u.creature ?? c.creature } : c
    }),
  }
}

type P = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/* ---------- применение события ---------- */

export function applyEvent(state: RoomData, msg: RoomEventMessage): RoomData {
  const seq = msg.seq != null && msg.seq > state.seq ? msg.seq : state.seq
  const base = seq === state.seq ? state : { ...state, seq }
  const p = (msg.payload ?? {}) as P

  switch (msg.type) {
    case 'room.updated':
      return { ...base, room: mergeRoom(base.room, p as Partial<Room>) }

    // музыка (music.state, music.intensity) — не здесь: её состояние держит rooms/audio/musicStore
    case 'audio.ambience_volume':
    case 'audio.ambience':
    case 'audio.pads': {
      const audio = p.audio as Room['audio'] | undefined
      return audio ? { ...base, room: { ...base.room, audio } } : base
    }

    case 'room.status':
      return { ...base, room: { ...base.room, status: p.status as RoomStatus } }

    case 'member.requested': {
      const m: RoomMemberView = {
        user_id: p.user_id,
        role: 'player',
        status: 'pending',
        room_character_id: null,
        nickname: p.nickname ?? null,
        display_name: p.display_name ?? null,
        avatar_url: null,
        online: false,
        source_character_id: p.character_id ?? null,
        character_name: p.character_name ?? null,
      }
      const i = base.members.findIndex((x) => x.user_id === m.user_id)
      const members = i < 0 ? [...base.members, m] : base.members.map((x, j) => (j === i ? { ...x, ...m } : x))
      return { ...base, members }
    }

    case 'member.approved': {
      const card = p.card as CharacterCard
      return {
        ...base,
        members: base.members.map((m) => (m.user_id === p.user_id ? { ...m, status: 'approved', room_character_id: card?.id ?? m.room_character_id } : m)),
        characters: card ? upsert(base.characters, card) : base.characters,
        me: p.user_id === base.me.user_id && card ? { ...base.me, room_character_id: card.id } : base.me,
      }
    }

    case 'member.rejected':
      return { ...base, members: base.members.map((m) => (m.user_id === p.user_id ? { ...m, status: 'rejected' } : m)) }

    case 'member.kicked':
    case 'member.left': {
      const status = msg.type === 'member.kicked' ? 'kicked' : 'left'
      return {
        ...base,
        members: base.members.map((m) => (m.user_id === p.user_id ? { ...m, status, online: false } : m)),
        characters: p.character_id ? without(base.characters, p.character_id) : base.characters,
      }
    }

    case 'member.role': {
      const role = p.role as RoomRole
      return {
        ...base,
        members: base.members.map((m) => (m.user_id === p.user_id ? { ...m, role } : m)),
        // свою роль меняем сразу, а снимок с новыми проекциями перечитает RoomProvider
        me: p.user_id === base.me.user_id ? { ...base.me, role, permissions: undefined } : base.me,
      }
    }

    case 'permissions.changed': {
      // мастеру — новые права (документы у него и так целиком); игроку — документ в его проекции или null
      if (!('view' in p)) return base
      const id = p.id as string
      const view = p.view as P | null
      if (p.kind === 'creatures') return { ...base, creatures: view ? upsert(base.creatures, view as AnyCreature) : without(base.creatures, id) }
      if (p.kind === 'items') return { ...base, items: view ? upsert(base.items, view as RoomItem) : without(base.items, id) }
      if (p.kind === 'notes') return { ...base, sharedNotes: view ? byOrder(upsert(base.sharedNotes, view as SharedNote)) : without(base.sharedNotes, id) }
      return base
    }

    case 'presence.changed': {
      const online = (p.online ?? []) as OnlineUser[]
      return { ...base, online, members: mark(base.members, online) }
    }

    case 'character.updated': {
      const card = p.card as CharacterCard | undefined
      return card ? { ...base, characters: upsert(base.characters, card) } : base
    }

    case 'character.sheet_changed':
      return { ...base, sheetRev: { ...base.sheetRev, [p.character_id]: p.revision } }

    case 'item.issued': {
      const item = p.item as RoomItem | undefined
      return item ? { ...base, items: upsert(base.items, item) } : base
    }

    case 'item.claimed':
      return { ...base, items: without(base.items, p.item_id) }

    case 'item.taken_back': {
      // со стола на ширму: игрокам предмет исчезает, мастеру остаётся с holder = screen
      if (p.from !== 'table') return base
      if (isGmRole(base.me.role)) {
        return { ...base, items: base.items.map((it) => (it.id === p.item_id ? { ...it, holder: 'screen' } : it)) }
      }
      return { ...base, items: without(base.items, p.item_id) }
    }

    case 'creature.added':
    case 'creature.updated':
    case 'creature.revealed': {
      const c = p.creature as AnyCreature | undefined
      return c ? { ...base, creatures: upsert(base.creatures, c) } : base
    }

    case 'creature.removed':
      return { ...base, creatures: without(base.creatures, p.creature_id) }

    case 'combat.started':
    case 'combat.updated':
    case 'combat.turn':
      return { ...base, combat: p as unknown as CombatView, room: { ...base.room, active_combat_id: (p as CombatView).id } }

    case 'combat.ended':
      return { ...base, combat: null, room: { ...base.room, active_combat_id: null } }

    case 'combat.action': {
      const res = p as unknown as CombatActionResult
      let characters = base.characters
      let creatures = base.creatures
      for (const t of res.targets ?? []) {
        if (t.card) characters = upsert(characters, t.card)
        if (t.creature) creatures = upsert(creatures, t.creature)
      }
      const combat = mergeCombat(
        base.combat,
        (res.targets ?? []).map((t) => ({ id: t.combatant_id, card: t.card, creature: t.creature })),
      )
      return { ...base, characters, creatures, combat }
    }

    case 'chat.message': {
      const m = chatOf(msg)
      return m ? { ...base, chat: mergeChat(base.chat, [m]) } : base
    }

    case 'clock.updated': {
      // скрытые часы игроку приходят как {clock_id, hidden: true}: убрать с экрана
      if (p.hidden && p.clock_id) return { ...base, clocks: without(base.clocks, p.clock_id) }
      const clock = p.clock as RoomClock | undefined
      return clock ? { ...base, clocks: byOrder(upsert(base.clocks, clock)) } : base
    }

    case 'clock.removed':
      return { ...base, clocks: without(base.clocks, p.clock_id) }

    case 'note.shared': {
      const note = p.note as SharedNote | undefined
      return note ? { ...base, sharedNotes: byOrder(upsert(base.sharedNotes, note)) } : base
    }

    case 'note.unshared':
      return { ...base, sharedNotes: without(base.sharedNotes, p.note_id) }

    case 'shop.stock': {
      // мастеру: предмет ушёл с ширмы в лавку или вернулся из лавки на ширму
      let items = base.items
      if (p.from_screen) items = without(items, p.from_screen)
      for (const it of (p.to_screen ?? []) as RoomItem[]) items = upsert(items, it)
      return items === base.items ? base : { ...base, items }
    }

    case 'map.activated': {
      const m = p.map as BattleMap | undefined
      return m ? { ...base, activeMap: m, room: { ...base.room, active_map_id: m.id } } : base
    }
    case 'map.updated': {
      const m = p.map as BattleMap | undefined
      if (!m) return base
      // обновилась та, что на столе, — заменить; спрятали — убрать со стола
      if (base.activeMap?.id === m.id || base.room.active_map_id === m.id) return { ...base, activeMap: m.revealed || isGmRole(base.me.role) ? m : null }
      return base
    }
    case 'map.patch': {
      const patch = p as unknown as MapPatch
      if (base.activeMap?.id !== patch.map_id && base.room.active_map_id !== patch.map_id) return base
      const next = base.activeMap && applyMapPatch(base.activeMap, patch)
      // патч не к нашей карте (что-то пропустили): RoomProvider перечитает её целиком
      if (!next) return { ...base, staleMap: Math.max(base.staleMap ?? 0, patch.revision) }
      return { ...base, activeMap: next.revealed || isGmRole(base.me.role) ? next : null }
    }
    case 'map.token_moved': {
      const am = base.activeMap
      if (!am) return base
      return { ...base, activeMap: { ...am, tokens: am.tokens.map((t) => (t.id === p.token_id ? { ...t, x: p.x, y: p.y, elevation_ft: p.elevation_ft ?? t.elevation_ft } : t)) } }
    }
    case 'map.door': {
      const am = base.activeMap
      if (!am) return base
      return { ...base, activeMap: { ...am, walls: am.walls.map((w) => (w.id === p.wall_id ? { ...w, door: { ...(w.door ?? { open: false, locked: false }), open: !!p.open, locked: !!p.locked } } : w)) } }
    }

    case 'dice.revealed': {
      const at = Number(p.rolled_seq)
      return Number.isFinite(at) && !base.revealed.includes(at) ? { ...base, revealed: [...base.revealed, at] } : base
    }

    default:
      // dice.*, content.*, combat.action_reverted, item.transferred, currency.transferred,
      // noop: меняют только журнал и анимации (см. describeEvent / подписчиков)
      return base
  }
}

export type { RoomCreature }
