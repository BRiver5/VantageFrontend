/** Состояние комнаты на клиенте: снимок /state, то, что грузится отдельно (чат, часы, заметки, карта), и чат. */
import type {
  ChatMessage,
  CharacterCard,
  AnyCreature,
  CombatView,
  OnlineUser,
  Room,
  RoomClock,
  RoomEventMessage,
  RoomItem,
  RoomLogEntry,
  RoomMemberView,
  RoomState,
  SharedNote,
} from '../types/rooms'
import type { BattleMap } from '../maps/types'

export interface RoomData {
  seq: number
  room: Room
  me: RoomState['me']
  members: RoomMemberView[]
  characters: CharacterCard[]
  /** у мастера здесь и предметы ширмы: различайте по holder */
  items: RoomItem[]
  creatures: AnyCreature[]
  combat: CombatView | null
  online: OnlineUser[]
  /** ревизия листа каждого персонажа: меняется — лист надо перечитать */
  sheetRev: Record<string, number>
  log: RoomLogEntry[]
  /** сообщения чата по порядку; история догружается из /events?types=chat.message */
  chat: ChatMessage[]
  /** часы прогресса; игроку — только видимые */
  clocks: RoomClock[]
  /** заметки, которые мастер открыл партии */
  sharedNotes: SharedNote[]
  /** номера скрытых бросков, которые мастер уже раскрыл */
  revealed: number[]
  /** боевая карта на столе: мастеру целиком, игроку — проекция */
  activeMap: BattleMap | null
  /** карту надо перечитать: пришло изменение не к нашему виду; число — до какой ревизии */
  staleMap?: number
}

/** То, чего нет в снимке /state: оно грузится отдельно и переживает пересъём снимка */
export type RoomExtras = Pick<RoomData, 'chat' | 'clocks' | 'sharedNotes' | 'revealed' | 'activeMap'>
const NO_EXTRAS: RoomExtras = { chat: [], clocks: [], sharedNotes: [], revealed: [], activeMap: null }

/** Сколько сообщений чата держим */
export const CHAT_LIMIT = 400

export function fromSnapshot(s: RoomState, prevLog: RoomLogEntry[] = [], extras: RoomExtras = NO_EXTRAS): RoomData {
  return {
    seq: s.seq,
    room: s.room,
    me: s.me,
    members: s.members,
    characters: s.characters,
    items: s.table,
    creatures: s.creatures,
    combat: s.combat,
    online: s.online,
    sheetRev: {},
    log: prevLog,
    chat: extras.chat,
    clocks: extras.clocks,
    sharedNotes: extras.sharedNotes,
    revealed: extras.revealed,
    activeMap: extras.activeMap,
  }
}

/** Сообщение чата из события: кто написал, берём из actor */
export function chatOf(msg: RoomEventMessage): ChatMessage | null {
  const p = msg.payload as ChatMessage | undefined
  if (!p?.id) return null
  return { ...p, seq: msg.seq, ts: msg.ts, from_user_id: msg.actor?.user_id ?? null, from_label: msg.actor?.label ?? null }
}

/** Добавить сообщения без повторов, по порядку seq */
export function mergeChat(list: ChatMessage[], add: ChatMessage[]): ChatMessage[] {
  const known = new Set(list.map((m) => m.id))
  const fresh: ChatMessage[] = []
  for (const m of add) {
    // known пополняем по ходу: повторы внутри самого пакета тоже отсеиваются
    if (known.has(m.id)) continue
    known.add(m.id)
    fresh.push(m)
  }
  if (fresh.length === 0) return list
  const all = [...list, ...fresh].sort((a, b) => (a.seq ?? Number.MAX_SAFE_INTEGER) - (b.seq ?? Number.MAX_SAFE_INTEGER))
  return all.length > CHAT_LIMIT ? all.slice(all.length - CHAT_LIMIT) : all
}
