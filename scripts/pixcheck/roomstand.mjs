/**
 * Стенд комнаты для проверок, которым нужна настоящая страница /rooms/r1 (витрина uizoo.mjs и др.).
 * Сокет комнаты поддельный (как в rocheck/atcheck): отвечает на auth/sync/ping, события шлёт проверка через window.__emit.
 * Снимок /state и ответы REST комнаты — отсюда; всё прочее (справочники, каталог) — GET прода через кэш проверки.
 * Неизвестные запросы комнаты отвечаются пустым ответом и пишутся в `unknown` — по ним стенд дополняют.
 *
 * Использование: import { ROOM_INIT, roomUser, roomRoute, ROOM_VARIANTS } from './roomstand.mjs'
 *   await ctx.addInitScript(ROOM_INIT)
 *   в route: const r = roomRoute(url, variant); if (r) return route.fulfill(r)
 */
const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })
const TS = '2026-12-01T18:00:00Z'

export const ROOM_INIT = `(() => {
  try { localStorage.setItem('vantage-access-token', 'test-token') } catch {}
  const Real = window.WebSocket
  class FakeWS {
    constructor(url) { this.url = url; this.readyState = 0; window.__ws = this; setTimeout(() => { this.readyState = 1; this.onopen && this.onopen({}) }, 5) }
    reply(m) { setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify(m) }), 5) }
    send(s) {
      const m = JSON.parse(s)
      if (m.type === 'auth') return this.reply({ type: 'hello', seq: 5, role: 'x', user_id: 'x' })
      if (m.type === 'sync') return this.reply({ type: 'sync.done', seq: 5, has_more: false })
      if (m.type === 'ping') return this.reply({ type: 'pong' })
    }
    close() { this.readyState = 3 }
  }
  window.__emit = (m) => window.__ws && window.__ws.onmessage && window.__ws.onmessage({ data: JSON.stringify({ v: 1, ...m }) })
  FakeWS.CONNECTING = 0; FakeWS.OPEN = 1; FakeWS.CLOSING = 2; FakeWS.CLOSED = 3
  window.WebSocket = function (url, p) { return String(url).includes('/rooms/') || String(url).includes('/ws') ? new FakeWS(url) : new Real(url, p) }
  Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 })
})()`

export const roomUser = (dm) => ({
  id: dm ? 'u-dm' : 'u-pl',
  email: 'stend@example.com',
  nickname: dm ? 'master' : 'player',
  display_name: dm ? 'Мастер' : 'Игрок',
  avatar_url: null,
  bio: '',
  role: 'user',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  last_login_at: null,
  preferences: {},
})

const card = (id, name, user, level, hp, extra = {}) => ({
  id,
  name,
  avatar_url: null,
  user_id: user,
  level,
  hp,
  ac: 14,
  conditions: [],
  effects: [],
  effect_codes: [],
  passive_perception: 13,
  passive_insight: 11,
  passive_investigation: null,
  ...extra,
})
const HERO = card('c1', 'Арвен', 'u-pl', 3, { current: 9, max: 12, temp: 0 })
const ALLY = card('c2', 'Борин', 'u-al', 7, { current: 2, max: 40, temp: 5 }, { effects: ['Отравлен'], effect_codes: ['poisoned'] })
const GOB = { id: 'cr1', name: 'Гоблин', hp: { current: 7, max: 7 }, conditions: [], revealed: true, snapshot: {}, actions: [] }
const OGRE = { id: 'cr2', name: 'Огр', hp: { current: 59, max: 59 }, conditions: [], revealed: true, snapshot: { size: 'Large' }, actions: [] }
const member = (id, name, role, character = null) => ({
  user_id: id,
  role,
  room_character_id: character,
  joined_at: TS,
  user: { id, nickname: name, display_name: name, avatar_url: null },
})
const unit = (id, kind, ref, side, slot, extra) => ({
  id,
  kind,
  ref_id: ref,
  side,
  slot,
  initiative: 10 + slot,
  initiative_bonus: 0,
  defeated: false,
  hidden: false,
  ...extra,
})

export function roomState({ dm, battle }) {
  return {
    seq: 5,
    room: {
      id: 'r1',
      name: 'Тени над Фандалином',
      description: 'Кампания по выходным',
      cover_url: null,
      dm_id: 'u-dm',
      status: 'active',
      settings: {},
      seq: 5,
      invite_code: dm ? 'ABCD12' : undefined,
      active_combat_id: battle ? 'cb1' : null,
      active_map_id: null,
      audio: {},
      created_at: TS,
      updated_at: TS,
    },
    me: { user_id: dm ? 'u-dm' : 'u-pl', role: dm ? 'dm' : 'player', room_character_id: dm ? null : 'c1' },
    members: [member('u-dm', 'Мастер', 'dm'), member('u-pl', 'Игрок', 'player', 'c1'), member('u-al', 'Союзник', 'player', 'c2')],
    characters: [HERO, ALLY],
    table: [],
    creatures: [GOB, OGRE],
    combat: battle
      ? {
          id: 'cb1',
          status: 'active',
          round: 2,
          revision: 1,
          map_id: null,
          current_combatant_id: 'cb-hero',
          combatants: [
            unit('cb-hero', 'character', 'c1', 'party', 0, { card: HERO, initiative: 15 }),
            unit('cb-ally', 'character', 'c2', 'party', 1, { card: ALLY }),
            unit('cb-gob', 'creature', 'cr1', 'enemies', 0, { creature: GOB }),
            unit('cb-ogre', 'creature', 'cr2', 'enemies', 1, { creature: OGRE }),
          ],
        }
      : null,
    online: [{ user_id: 'u-dm' }, { user_id: 'u-pl' }],
  }
}

export const ROOM_VARIANTS = [
  { name: 'мастер', dm: true, battle: false },
  { name: 'мастер, бой', dm: true, battle: true },
  { name: 'игрок', dm: false, battle: false },
  { name: 'игрок, бой', dm: false, battle: true },
]

// листы героев — настоящие публичные листы прода (как в livecheck.mjs): c1 и c2 комнаты
export const HERO_SHEETS = { c1: 'b11424eb-0ec9-4542-8f24-a54514ae0899', c2: 'd85dcca1-5d44-4cd1-8347-b9d84cb6c943' }
const clock = (id, name, kind, segments, filled, order) => ({ id, name, kind, segments, filled, ends_at: null, visible: true, order })
const note = (id, title, body, order, extra = {}) => ({
  id,
  room_id: 'r1',
  title,
  body,
  folder: null,
  pinned: order === 0,
  order,
  shared: false,
  updated_at: TS,
  revision: 1,
  ...extra,
})
const LISTS = {
  '/api/rooms/r1/clocks': [clock('k1', 'Ритуал культистов', 'progress', 6, 2, 0), clock('k2', 'Подкрепление', 'rounds', 4, 1, 1)],
  '/api/rooms/r1/screen/notes': [
    note('n1', 'Таверна «Каменный холм»', 'Хозяин — **Тоблен**. Слухи о Красноплащих.', 0),
    note('n2', 'Логово гоблинов', 'Пещера Кривозуба: 12 гоблинов, волки у входа.', 1),
  ],
  '/api/rooms/r1/notes': [note('s1', 'Карта окрестностей', 'Тропа на север, к Трезубой горе.', 0, { shared: true })],
}

/**
 * Ответ на запрос комнаты: { status, contentType, body } — отдать как есть; { fetch: путь } — взять этот GET у прода;
 * null — не комната. unknown — сюда пишутся пути без своего ответа.
 */
export function roomRoute(u, variant, unknown) {
  const p = u.pathname
  if (p === '/api/auth/me') return json(roomUser(variant.dm))
  // свои списки: прод на подставной токен ответил бы 401, и клиент вышел бы из аккаунта
  if (p.startsWith('/api/me/')) return json({ items: [], total: 0 })
  if (!p.startsWith('/api/rooms')) return null
  if (p === '/api/rooms/r1/state') return json(roomState(variant))
  if (p === '/api/rooms/r1') return json(roomState(variant).room)
  if (p === '/api/rooms' || p === '/api/rooms/') return json([{ ...roomState(variant).room, role: variant.dm ? 'dm' : 'player', members_count: 3 }])
  if (/\/events$/.test(p)) return json({ items: [], has_more: false })
  const hero = p.match(/^\/api\/rooms\/r1\/characters\/(c\d)(\/.*)?$/)
  if (hero && HERO_SHEETS[hero[1]]) return { fetch: `/api/characters/${HERO_SHEETS[hero[1]]}${hero[2] ?? ''}${u.search}` }
  if (LISTS[p]) return json({ items: LISTS[p] })
  unknown?.add(p)
  return /\/(audio|music|world)$/.test(p) ? json({ detail: 'нет' }, 404) : json({ items: [] })
}
