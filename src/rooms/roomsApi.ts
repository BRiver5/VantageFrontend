/**
 * Маршруты комнат. Все требуют настоящий вход (без токена 401), поэтому везде
 * `auth: true`. Ответ REST экран не обновляет — экран меняют события WebSocket
 * (см. RoomProvider); ответ нужен для значения, которое надо знать сразу (бросок).
 *
 * Лист, действия, отдых, хиты и прочие игровые маршруты персонажа комнаты — те же
 * функции из api.ts, что и у обычного персонажа: им передают
 * `roomCharacterRef(roomId, characterId)` вместо id.
 */
import { request, type ImageQuality } from '../api'
import type { Currency } from '../api'
import type { FullMusicPack, MusicPackSummary, MusicView, Pillar } from '../types/music'
import type {
  BattleMap,
  CharacterCard,
  CombatActionRequest,
  CombatActionResult,
  CombatStartBody,
  CombatView,
  ContentPreloadBody,
  CreatureAddBody,
  CreaturePatchBody,
  DashboardWidget,
  DiceRollEvent,
  ItemIssueBody,
  RollRequest,
  Room,
  RoomCreateBody,
  RoomCreature,
  RoomEventMessage,
  RoomItem,
  RoomJoinBody,
  RoomListItem,
  RoomMemberView,
  RoomPatchBody,
  RoomState,
  RoomStatus,
  ScreenItemTemplate,
  ScreenNote,
  AnyCreature,
  ChatMessage,
  CombatantPatch,
  ConcentrationSave,
  RoomClock,
  SharedNote,
  ShopStockItem,
  ShopView,
  CastPlan,
  CastPreview,
  CastRequest,
  DocPermissions,
  PermissionKind,
  PermissionsView,
  RoomRole,
} from '../types/rooms'

const r = (id: string, path = '') => `/rooms/${id}${path}`
const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body, auth: true })
const get = <T>(path: string, quality?: ImageQuality) => request<T>(path, { auth: true, quality })
const patch = <T>(path: string, body: unknown) => request<T>(path, { method: 'PATCH', body, auth: true })
const put = <T>(path: string, body: unknown) => request<T>(path, { method: 'PUT', body, auth: true })
const del = <T = void>(path: string) => request<T>(path, { method: 'DELETE', auth: true })

/* ---------- комната ---------- */

export const createRoom = (body: RoomCreateBody) => post<Room>('/rooms', body)

export async function listRooms(quality?: ImageQuality): Promise<RoomListItem[]> {
  const res = await get<{ items: RoomListItem[] } | RoomListItem[]>('/rooms', quality)
  return Array.isArray(res) ? res : (res?.items ?? [])
}

export const joinRoom = (body: RoomJoinBody) =>
  post<{ room_id: string; room_name: string; status: string }>('/rooms/join', body)

export const getRoom = (id: string) => get<Room>(r(id))
export const patchRoom = (id: string, body: RoomPatchBody) => patch<Room>(r(id), body)
export const deleteRoom = (id: string) => del(r(id))
export const setRoomStatus = (id: string, status: RoomStatus) => post<{ status: RoomStatus }>(r(id, '/status'), { status })
export const rotateInvite = (id: string) => post<{ invite_code: string }>(r(id, '/invite/rotate'))
export const leaveRoom = (id: string) => post<{ status: string }>(r(id, '/leave'))

/** Снимок для вашей роли и номер события, с которого сокет догонит остальное */
export const getRoomState = (id: string, quality?: ImageQuality) => get<RoomState>(r(id, '/state'), quality)

/** Страница журнала. reset: журнал уже почищен и догнать с after_seq нельзя — перечитайте /state */
export interface RoomEventsPage {
  items: RoomEventMessage[]
  reset: boolean
}

export async function getRoomEvents(id: string, afterSeq = 0, limit = 200): Promise<RoomEventsPage> {
  const res = await get<{ items?: RoomEventMessage[]; reset?: boolean }>(r(id, `/events?after_seq=${afterSeq}&limit=${limit}&patches=true`))
  return { items: res?.items ?? [], reset: res?.reset === true }
}

/** В комнате кости бросает сервер; всем показываем значения из события dice.rolled */
export const rollInRoom = (id: string, body: RollRequest) => post<DiceRollEvent & { seq: number }>(r(id, '/rolls'), body)

/* ---------- участники ---------- */

export async function listMembers(id: string): Promise<RoomMemberView[]> {
  return (await get<{ items: RoomMemberView[] }>(r(id, '/members')))?.items ?? []
}
export const approveMember = (id: string, userId: string) =>
  post<{ user_id: string; room_character_id: string; card: CharacterCard }>(r(id, `/members/${userId}/approve`))
export const rejectMember = (id: string, userId: string) => post<{ status: string }>(r(id, `/members/${userId}/reject`))
export const kickMember = (id: string, userId: string) => post<{ status: string }>(r(id, `/members/${userId}/kick`))
/** Роль участника: игрок, доверенный, помощник мастера (только хозяин комнаты) */
export const setMemberRole = (id: string, userId: string, role: RoomRole) =>
  post<{ user_id: string; role: RoomRole }>(r(id, `/members/${userId}/role`), { role })

/* ---------- персонажи (краткие карточки; лист — через roomCharacterRef) ---------- */

/** Правка комнатной копии героя (поля, которые игроку можно менять сам) */
export const patchRoomCharacter = (id: string, cid: string, body: Record<string, unknown>) => patch<unknown>(r(id, `/characters/${cid}`), body)



export async function listRoomCharacters(id: string): Promise<CharacterCard[]> {
  return (await get<{ items: CharacterCard[] }>(r(id, '/characters')))?.items ?? []
}

/* ---------- предметы ---------- */

export const issueItem = (id: string, body: ItemIssueBody) => post<RoomItem>(r(id, '/items'), body)
/** Предмет из «Своего» мастера: с основой из каталога игрок получает настоящий предмет */
export const issueHomebrewItem = (id: string, body: { homebrew_id: string; quantity?: number; target?: string }) =>
  post<RoomItem>(r(id, '/items/homebrew'), body)
export async function listRoomItems(id: string): Promise<RoomItem[]> {
  return (await get<{ items: RoomItem[] }>(r(id, '/items')))?.items ?? []
}
/** Кто первый взял, того и предмет; опоздавший получит 409 */
export const claimItem = (id: string, itemId: string, characterId?: string) =>
  post<unknown>(r(id, `/items/${itemId}/claim`), characterId ? { character_id: characterId } : {})
export const takeBackItem = (id: string, itemId: string) => post<unknown>(r(id, `/items/${itemId}/take-back`))

const inv = (id: string, cid: string, inst: string, path = '') => r(id, `/characters/${cid}/inventory/${inst}${path}`)

export interface InventoryPatch {
  equipped?: boolean
  equip_slot?: string | null
  is_attuned?: boolean
  position?: { col: number; row: number }
  notes?: string
}
export const patchInventoryItem = (id: string, cid: string, inst: string, body: InventoryPatch) =>
  patch<unknown>(inv(id, cid, inst), body)
export const transferItem = (id: string, cid: string, inst: string, body: { to_character_id: string; quantity?: number }) =>
  post<unknown>(inv(id, cid, inst, '/transfer'), body)
export const dropItem = (id: string, cid: string, inst: string, quantity?: number) =>
  post<unknown>(inv(id, cid, inst, '/drop'), quantity ? { quantity } : {})
export const takeBackFromCharacter = (id: string, cid: string, inst: string, quantity?: number) =>
  post<unknown>(inv(id, cid, inst, '/take-back'), quantity ? { quantity } : {})
export const transferCurrency = (
  id: string,
  cid: string,
  body: { to_character_id: string; amount: Partial<Record<Currency, number>> },
) => post<unknown>(r(id, `/characters/${cid}/currency/transfer`), body)

/* ---------- существа ---------- */

export async function addCreatures(id: string, body: CreatureAddBody): Promise<RoomCreature[]> {
  return (await post<{ items: RoomCreature[] }>(r(id, '/creatures'), body))?.items ?? []
}
export async function listRoomCreatures(id: string): Promise<AnyCreature[]> {
  return (await get<{ items: AnyCreature[] }>(r(id, '/creatures')))?.items ?? []
}
export const getRoomCreature = (id: string, creatureId: string) => get<AnyCreature>(r(id, `/creatures/${creatureId}`))
export const patchRoomCreature = (id: string, creatureId: string, body: CreaturePatchBody) =>
  patch<RoomCreature>(r(id, `/creatures/${creatureId}`), body)
export const removeRoomCreature = (id: string, creatureId: string) => del(r(id, `/creatures/${creatureId}`))
export const creatureVitals = (
  id: string,
  creatureId: string,
  body: { op: 'damage' | 'heal' | 'temp' | 'set'; amount: number; damage_type?: string | null },
) => post<RoomCreature>(r(id, `/creatures/${creatureId}/vitals`), body)
export const revealCreature = (id: string, creatureId: string) => post<RoomCreature>(r(id, `/creatures/${creatureId}/reveal`))

/* ---------- бой ---------- */

const cb = (id: string, combat: string, path = '') => r(id, `/combat/${combat}${path}`)

export const startCombat = (id: string, body: CombatStartBody = {}) => post<CombatView>(r(id, '/combat'), body)
export const getCombat = (id: string, combat: string) => get<CombatView>(cb(id, combat))
export const addCombatants = (
  id: string,
  combat: string,
  body: { character_ids?: string[]; creature_ids?: string[]; hidden?: boolean },
) => post<CombatView>(cb(id, combat, '/combatants'), body)
/** Мастер за всех, игрок за себя; только до начала боя */
export const rollInitiative = (id: string, combat: string, body: { combatant_ids?: string[]; advantage?: 'adv' | 'dis' | null; group?: boolean } = {}) =>
  post<CombatView>(cb(id, combat, '/initiative/roll'), body)
export const setInitiative = (id: string, combat: string, values: Record<string, number>) =>
  patch<CombatView>(cb(id, combat, '/initiative'), { values })
/** Порядок хода без правки чисел */
export const setTurnOrder = (id: string, combat: string, order: string[]) => patch<CombatView>(cb(id, combat, '/initiative'), { order })
export const beginCombat = (id: string, combat: string) => post<CombatView>(cb(id, combat, '/start'))
export const nextTurn = (id: string, combat: string) => post<CombatView>(cb(id, combat, '/next-turn'))
export const combatAction = (id: string, combat: string, body: CombatActionRequest) =>
  post<CombatActionResult>(cb(id, combat, '/actions'), body)
export const revertCombatAction = (id: string, combat: string, actionId: string) =>
  post<CombatView>(cb(id, combat, `/actions/${actionId}/revert`))
export const endCombat = (id: string, combat: string) => post<CombatView>(cb(id, combat, '/end'))
/** Мастер: вернуть ход назад (в первом ходу боя 409) */
export const prevTurn = (id: string, combat: string) => post<CombatView>(cb(id, combat, '/prev-turn'))
/** Отложить ход: встать после выбранного участника или в конец */
export const delayTurn = (id: string, combat: string, afterCombatantId?: string | null) =>
  post<CombatView>(cb(id, combat, '/delay'), afterCombatantId ? { after_combatant_id: afterCombatantId } : {})
/** Отметить потраченное вручную: владелец и мастер; surprised, hidden и прочее — только мастер */
export const patchCombatant = (id: string, combat: string, combatantId: string, body: CombatantPatch) =>
  patch<CombatView>(cb(id, combat, `/combatants/${combatantId}`), body)
/** Убрать участника из боя (мастер): герой или существо остаются в комнате и на карте */
export const removeCombatant = (id: string, combat: string, combatantId: string) => del<CombatView>(cb(id, combat, `/combatants/${combatantId}`))
/** Спасбросок концентрации: владелец и мастер */
export const concentrationSave = (id: string, combat: string, combatantId: string) =>
  post<ConcentrationSave>(cb(id, combat, '/concentration'), { combatant_id: combatantId })
/** Легендарные действия и сопротивления; amount < 0 — вернуть. Только мастер */
export const spendLegendary = (id: string, creatureId: string, kind: 'action' | 'resistance', amount = 1) =>
  post<RoomCreature>(r(id, `/creatures/${creatureId}/legendary`), { kind, amount })

/* ---------- броски: раскрыть скрытый ---------- */

export const revealRoll = (id: string, seq: number) => post<unknown>(r(id, `/rolls/${seq}/reveal`))

/* ---------- чат ---------- */

/** Команды /r, /gmroll, /w ник, /me, /ooc разбирает сервер */
export const sendChat = (id: string, body: { text: string; channel?: 'ic' | 'ooc'; character_id?: string | null }) =>
  post<ChatMessage>(r(id, '/chat'), body)
/** История событий одного типа: без noop, для листания назад before_seq */
export async function listEventsOfType(id: string, types: string[], opts: { limit?: number; beforeSeq?: number } = {}): Promise<RoomEventMessage[]> {
  const q = new URLSearchParams({ types: types.join(','), limit: String(opts.limit ?? 50) })
  if (opts.beforeSeq != null) q.set('before_seq', String(opts.beforeSeq))
  return (await get<{ items: RoomEventMessage[] }>(r(id, `/events?${q}`)))?.items ?? []
}

/* ---------- часы, общие заметки, привал ---------- */

export async function listClocks(id: string): Promise<RoomClock[]> {
  return (await get<{ items: RoomClock[] }>(r(id, '/clocks')))?.items ?? []
}
type ClockBody = Partial<Omit<RoomClock, 'id'>>
export const createClock = (id: string, body: ClockBody) => post<RoomClock>(r(id, '/clocks'), body)
export const patchClock = (id: string, clockId: string, body: ClockBody) => patch<RoomClock>(r(id, `/clocks/${clockId}`), body)
/** от −24 до 24 */
export const tickClock = (id: string, clockId: string, amount: number) => post<RoomClock>(r(id, `/clocks/${clockId}/tick`), { amount })
export const deleteClock = (id: string, clockId: string) => del(r(id, `/clocks/${clockId}`))

/** Заметки, которые мастер открыл партии */
export async function listSharedNotes(id: string): Promise<SharedNote[]> {
  return (await get<{ items: SharedNote[] }>(r(id, '/notes')))?.items ?? []
}

/** Страница по уровню доступа игрока */
export const getSharedNote = (id: string, noteId: string) => get<SharedNote>(r(id, `/notes/${noteId}`))
/** Правка страницы игроком с уровнем owner */
export const patchSharedNote = (id: string, noteId: string, body: { title?: string; body?: string; revision?: number }) =>
  patch<SharedNote>(r(id, `/notes/${noteId}`), body)

/* ---------- права доступа (мастер и помощник) ---------- */

export const getPermissions = (id: string, kind: PermissionKind, docId: string) => get<PermissionsView>(r(id, `/permissions/${kind}/${docId}`))
export const putPermissions = (id: string, kind: PermissionKind, docId: string, body: DocPermissions) =>
  put<PermissionsView>(r(id, `/permissions/${kind}/${docId}`), body)
/** Предмет: владелец меняет заметку, мастер — ещё и количество */
export const patchRoomItem = (id: string, itemId: string, body: { notes?: string; quantity?: number }) => patch<RoomItem>(r(id, `/items/${itemId}`), body)

/** Привал для всей партии (мастер); кости хитов на коротком каждый тратит сам */
export const partyRest = (id: string, kind: 'short' | 'long', characterIds?: string[]) =>
  post<{ kind: string; character_ids: string[]; failed: string[] }>(r(id, '/rest'), characterIds ? { kind, character_ids: characterIds } : { kind })

/* ---------- лавки базы знаний и раздел монет ---------- */

type Coins = Partial<Record<Currency, number>>
const shop = (id: string, pageId: string, path = '') => r(id, `/kb/shops/${pageId}${path}`)
/** Лавка: игроку — только открытая ему страница (иначе 404) */
export const getShop = (id: string, pageId: string) => get<ShopView>(shop(id, pageId))
/** Мастер кладёт товар: с ширмы (room_item_id), заготовку (template_id) или из каталога (kind + catalog_ref) */
export const addShopStock = (
  id: string,
  pageId: string,
  body: { room_item_id?: string; template_id?: string; kind?: string; catalog_ref?: string; quantity?: number; price_cp?: number | null },
) => post<ShopStockItem>(shop(id, pageId, '/stock'), body)
export const patchShopStock = (id: string, pageId: string, itemId: string, body: { quantity?: number; price_cp?: number | null }) =>
  patch<ShopStockItem>(shop(id, pageId, `/stock/${itemId}`), body)
export const removeShopStock = (id: string, pageId: string, itemId: string) => del<RoomItem>(shop(id, pageId, `/stock/${itemId}`))
export interface ShopDeal {
  name: string
  quantity: number
  price_cp: number
  currency: Record<Currency, number>
}
export const buyFromShop = (id: string, pageId: string, body: { item_id: string; quantity?: number; character_id?: string }) =>
  post<ShopDeal & { left: number }>(shop(id, pageId, '/buy'), body)
export const sellToShop = (id: string, pageId: string, body: { instance_id: string; quantity?: number; character_id?: string }) =>
  post<ShopDeal>(shop(id, pageId, '/sell'), body)

export interface SplitResult {
  amount: Record<Currency, number>
  share: Record<Currency, number>
  /** что не поделилось; null — поделилось без остатка */
  remainder: Record<Currency, number> | null
  remainder_to: string | null
  character_ids: string[]
  from_character_id: string | null
}
/** Мастер делит монеты поровну; from_character_id — взять из чьего-то кошелька */
export const splitCurrency = (id: string, body: { amount: Coins; character_ids: string[]; from_character_id?: string | null; remainder_to?: string | null }) =>
  post<SplitResult>(r(id, '/currency/split'), body)

/* ---------- ширма (только мастер) ---------- */

type NoteBody = Partial<Omit<ScreenNote, 'id' | 'room_id'>>
export const createNote = (id: string, body: NoteBody) => post<ScreenNote>(r(id, '/screen/notes'), body)
export async function listNotes(id: string): Promise<ScreenNote[]> {
  return (await get<{ items: ScreenNote[] }>(r(id, '/screen/notes')))?.items ?? []
}
export const patchNote = (id: string, noteId: string, body: NoteBody) => patch<ScreenNote>(r(id, `/screen/notes/${noteId}`), body)
export const deleteNote = (id: string, noteId: string) => del(r(id, `/screen/notes/${noteId}`))

type TemplateBody = Partial<Omit<ScreenItemTemplate, 'id' | 'room_id'>>
export const createTemplate = (id: string, body: TemplateBody) => post<ScreenItemTemplate>(r(id, '/screen/items'), body)
export async function listTemplates(id: string): Promise<ScreenItemTemplate[]> {
  return (await get<{ items: ScreenItemTemplate[] }>(r(id, '/screen/items')))?.items ?? []
}
export const patchTemplate = (id: string, templateId: string, body: TemplateBody) =>
  patch<ScreenItemTemplate>(r(id, `/screen/items/${templateId}`), body)
export const deleteTemplate = (id: string, templateId: string) => del(r(id, `/screen/items/${templateId}`))
export const issueTemplate = (id: string, templateId: string, body: { quantity?: number; target?: string; notes?: string } = {}) =>
  post<RoomItem>(r(id, `/screen/items/${templateId}/issue`), body)

type MapBody = Partial<Omit<BattleMap, 'id' | 'room_id'>>
export const createMap = (id: string, body: MapBody) => post<BattleMap>(r(id, '/screen/maps'), body)
export async function listMaps(id: string): Promise<BattleMap[]> {
  return (await get<{ items: BattleMap[] }>(r(id, '/screen/maps')))?.items ?? []
}
export const patchMap = (id: string, mapId: string, body: MapBody) => patch<BattleMap>(r(id, `/screen/maps/${mapId}`), body)
export const deleteMap = (id: string, mapId: string) => del(r(id, `/screen/maps/${mapId}`))

export async function getDashboard(id: string): Promise<DashboardWidget[]> {
  return (await get<{ widgets: DashboardWidget[] }>(r(id, '/screen/dashboard')))?.widgets ?? []
}
/** Сетка из 12 колонок; выход за край и пересечения дают 422 */
export const saveDashboard = (id: string, widgets: DashboardWidget[]) =>
  put<{ widgets: DashboardWidget[] }>(r(id, '/screen/dashboard'), { widgets })

/* ---------- контент для всех сразу ---------- */

export const preloadContent = (id: string, body: ContentPreloadBody) =>
  post<{ content_id: string; expected: number }>(r(id, '/content/preload'), body)
export const revealContent = (id: string, contentId: string) =>
  post<{ content_id: string }>(r(id, `/content/${contentId}/reveal`))

/* ---------- состояния вне боя (запрошено у бэкенда, см. docs/BACKEND_REQUESTS.md) ---------- */

type EffectBody = { label: string; code?: string | null; expires: string; rounds_left: number | null; concentration?: boolean; save_ability?: string | null; save_dc?: number | null; modifiers?: unknown[] }
type EffectTarget = { kind: 'character' | 'creature'; id: string }
const effPath = (id: string, t: EffectTarget) => r(id, `/${t.kind === 'character' ? 'characters' : 'creatures'}/${t.id}/effects`)
/** Наложить эффект на героя или существо (мастер) */
export const addEffect = (id: string, target: EffectTarget, body: EffectBody) => post<unknown>(effPath(id, target), { modifiers: [], ...body })
/** Снять эффект по id (мастер) */
export const removeEffect = (id: string, target: EffectTarget, effectId: string) => del(`${effPath(id, target)}/${effectId}`)

/* ---------- заклинания по механике сервера ---------- */

/** Сотворить в бою: сервер сам берёт урон, Сл, усиление и состояние из механики заклинания */
export const castSpell = (id: string, combat: string, body: CastRequest) =>
  post<{ spell: CastPlan; actions: CombatActionResult[] }>(cb(id, combat, '/cast'), body)
/** Что будет: Сл, формулы и шанс по каждой цели. Ничего не тратит */
export const castPreview = (id: string, combat: string, body: CastRequest) => post<CastPreview>(cb(id, combat, '/cast/preview'), body)
/** Сотворить с листа в комнате, вне боя: ячейка, концентрация, лечение и эффекты на себя */
export const castFromSheet = (
  id: string,
  cid: string,
  body: { spell_name: string; slot_level?: number | null; pool?: 'spell' | 'pact'; ritual?: boolean; repeat?: boolean; damage_type?: string | null; target?: 'self' | 'other'; summon_count?: number | null },
) => post<{ spell?: CastPlan; rolls?: unknown[]; log?: unknown[] }>(r(id, `/characters/${cid}/cast`), body)

/** Состояние на участников боя без действующего (мастер) */
export const combatEffects = (id: string, combat: string, targetIds: string[], effect: Record<string, unknown>) =>
  post<unknown>(cb(id, combat, '/effects'), { target_ids: targetIds, effect: { modifiers: [], ...effect } })

/** Пакетная правка заметок: всё или ничего; при расхождении revision — 409 */
export const patchNotesBatch = (id: string, items: (Partial<ScreenNote> & { id: string })[]) =>
  request<{ items: ScreenNote[] }>(r(id, '/screen/notes/batch'), { method: 'PATCH', body: items, auth: true })

/* ---------- звук комнаты ---------- */

export type AudioView = import('../types/rooms').RoomAudioState & { position_now?: number; server_time?: string }
export const getAudio = (id: string) => get<AudioView>(r(id, '/audio'))
/** музыкой управляет /music; здесь — только общая громкость атмосферы */
export const audioControl = (id: string, body: { action: 'ambience_volume'; volume: number }) => post<AudioView>(r(id, '/audio/control'), body)
export const putPads = (id: string, pads: { id?: string; label?: string; asset_id?: string; url?: string; icon?: string | null }[]) =>
  request<AudioView>(r(id, '/audio/pads'), { method: 'PUT', body: { pads }, auth: true })
/** слой для PUT /audio/ambience: id сохраняет слой, тот же url продолжает звучать без перезапуска */
export type LayerInput = {
  id?: string
  name?: string
  asset_id?: string
  url?: string
  mode?: 'loop' | 'random'
  volume?: number
  every_min?: number
  every_max?: number
  muted?: boolean
}
export const putAmbience = (id: string, body: { layers: LayerInput[]; fade_sec?: number; mix_id?: string | null }) =>
  request<AudioView>(r(id, '/audio/ambience'), { method: 'PUT', body, auth: true })
export const patchLayer = (id: string, layerId: string, body: { volume?: number; muted?: boolean; every_min?: number; every_max?: number; live?: boolean }) =>
  request<unknown>(r(id, `/audio/ambience/${encodeURIComponent(layerId)}`), { method: 'PATCH', body, auth: true })
export const stopAmbience = (id: string, fade_sec = 3) => post<AudioView>(r(id, '/audio/ambience/stop'), { fade_sec })

/** Атмосферы мастера (в аккаунте, не в комнате) */
export type SoundMix = {
  id: string
  title: string
  icon: string | null
  visibility: 'private' | 'official'
  mine: boolean
  layers: { id: string; name: string; url: string; asset_id?: string | null; mode: 'loop' | 'random'; volume: number; every_min: number; every_max: number }[]
}
export type SoundMixInput = Pick<SoundMix, 'title' | 'icon' | 'layers'>
export const listSoundMixes = () => request<{ items: SoundMix[] }>('/sound-mixes', { auth: true })
export const createSoundMix = (body: SoundMixInput) => request<SoundMix>('/sound-mixes', { method: 'POST', body, auth: true })
export const updateSoundMix = (mixId: string, body: SoundMixInput) => request<SoundMix>(`/sound-mixes/${mixId}`, { method: 'PUT', body, auth: true })
export const deleteSoundMix = (mixId: string) => request<void>(`/sound-mixes/${mixId}`, { method: 'DELETE', auth: true })

export const playSfx = (id: string, body: { asset_id?: string; url?: string; pad_id?: string; volume?: number; duck?: boolean }) => post<unknown>(r(id, '/audio/sfx'), body)

/* ---------- адаптивная музыка (docs/MUSIC.md на сервере) ---------- */

export type MusicPatch = { pillar?: Pillar; intensity?: number; held?: boolean; vocals?: boolean; volume?: number; live?: boolean }
export const listMusicPacks = () => request<{ items: MusicPackSummary[] }>('/music-packs', { auth: true })
export const getMusic = (id: string) => get<MusicView>(r(id, '/music'))
export const getRoomMusicPack = (id: string) => get<FullMusicPack>(r(id, '/music/pack'))
export const startMusic = (id: string, body: { pack_id: string; pillar?: Pillar; intensity?: number; vocals?: boolean; volume?: number }) =>
  put<MusicView>(r(id, '/music'), body)
export const patchMusic = (id: string, body: MusicPatch) => patch<MusicView | { intensity: number; held?: boolean }>(r(id, '/music'), body)
export const stopMusic = (id: string, fade_sec = 3) => post<MusicView>(r(id, '/music/stop'), { fade_sec })
export const pauseMusic = (id: string) => post<MusicView>(r(id, '/music/pause'))
export const resumeMusic = (id: string) => post<MusicView>(r(id, '/music/resume'))

/* ---------- проверка по просьбе мастера, предмет из сумки ---------- */

export interface CheckBody {
  character_ids: string[]
  /** skill:stealth, save:dex, ability:str */
  check: string
  label: string
  dc?: number | null
  hidden?: boolean
}
export const askCheck = (id: string, body: CheckBody) => post<{ id: string }>(r(id, '/checks'), body)
/** Потратить один: зелье лечит, остальное просто убывает */
export const consumeItem = (id: string, cid: string, inst: string) =>
  post<{ name: string; healed?: number | null }>(r(id, `/characters/${cid}/inventory/${inst}/use`))
