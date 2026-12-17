/**
 * Лишние перерисовки React: сколько компонентов отрисовалось и сколько это заняло на одно событие.
 * Настоящие страницы: комната (/rooms/r1 — стол, стол с картой, бой, лист поверх стола; мастер и игрок)
 * и живой лист (/characters/:id). Комната подставная (как в rocheck), сокет поддельный; герой — публичный лист
 * прода: GET один раз на адрес, все остальные методы отвечаются здесь и до прода не доходят.
 *
 * Счёт — через хук React DevTools, поставленный до загрузки страницы: на каждом коммите обходим новые волокна
 * и берём те, что действительно выполнялись (флаг PerformedWork). Время — actualDuration корня; это dev-сборка со
 * StrictMode, поэтому миллисекунды годятся только для сравнения «до» и «после», число компонентов — точное.
 * «JS» — всё время скриптов за действие (ScriptDuration). На боевой сборке (vite build + vite preview) actualDuration
 * нет (0), имена сжаты, зато JS — то, что увидит игрок: по нему и решать, стоит ли правка того.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> CHROME=<путь к Chrome> node scripts/pixcheck/renderbench.mjs <адрес> [сцена…]
 * RENDERBENCH_TOP=<n> — сколько самых частых компонентов печатать (по умолчанию 8).
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [BASE, ...ONLY] = process.argv.slice(2)
const TOP = Number(process.env.RENDERBENCH_TOP ?? 8)
const REPEAT = 8

const HERO = 'b11424eb-0ec9-4542-8f24-a54514ae0899'
const OWNER = 'c9dfd1c7-3e7b-4039-bb23-5319312212f4'
const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })
const user = (id) => ({
  id,
  email: 'stend@example.com',
  nickname: id,
  display_name: id,
  avatar_url: null,
  bio: '',
  role: 'user',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  last_login_at: null,
  preferences: {},
})

/* ---------- подставная комната: четыре героя, шесть существ, находки, часы, чат ---------- */

const card = (i) => ({
  id: 'c' + i,
  name: 'Герой ' + i,
  avatar_url: null,
  user_id: i === 1 ? 'u-pl' : 'u-' + i,
  level: 5,
  hp: { current: 30, max: 40, temp: 0 },
  ac: 15,
  conditions: [],
  effects: i === 2 ? ['Отравлен'] : [],
  effect_codes: i === 2 ? ['poisoned'] : [],
  passive_perception: 12,
  passive_insight: 11,
  passive_investigation: 10,
})
const CARDS = [1, 2, 3, 4].map(card)
const CREATURES = [1, 2, 3, 4, 5, 6].map((i) => ({
  id: 'cr' + i,
  name: 'Гоблин ' + i,
  hp: { current: 7, max: 7 },
  conditions: [],
  revealed: true,
  snapshot: {},
  actions: [],
}))
const MEMBERS = [
  { user_id: 'u-dm', role: 'dm', status: 'approved', room_character_id: null, nickname: 'dm', display_name: 'Мастер', avatar_url: null, online: true },
  ...CARDS.map((c) => ({
    user_id: c.user_id,
    role: 'player',
    status: 'approved',
    room_character_id: c.id,
    nickname: c.user_id,
    display_name: 'Игрок ' + c.id,
    avatar_url: null,
    online: true,
  })),
]
const unit = (id, kind, ref, side, slot, extra) => ({
  id,
  kind,
  ref_id: ref,
  side,
  slot,
  initiative: 20 - slot,
  initiative_bonus: 0,
  defeated: false,
  hidden: false,
  ...extra,
})
const COMBAT = {
  id: 'cb1',
  status: 'active',
  round: 2,
  revision: 1,
  map_id: null,
  current_combatant_id: 'u-c1',
  combatants: [
    ...CARDS.map((c, i) => unit('u-' + c.id, 'character', c.id, 'party', i, { card: c })),
    ...CREATURES.map((c, i) => unit('u-' + c.id, 'creature', c.id, 'enemies', i, { creature: c })),
  ],
}
const C = 70
const MAP = {
  id: 'm1',
  room_id: 'r1',
  name: 'Поляна',
  description: '',
  revision: 3,
  revealed: true,
  grid: { kind: 'square', cell_px: C, feet_per_cell: 5, cols: 24, rows: 16, offset_x: 0, offset_y: 0, area_rule: 'touch', diagonal: '5' },
  layers: [],
  terrain: { elevation: {}, difficult: [], water: [], climbable: [] },
  objects: [],
  walls: [],
  lights: [],
  tokens: [...CARDS, ...CREATURES].map((c, i) => ({
    id: 't-' + c.id,
    label: c.name,
    x: C * (3 + i) + C / 2,
    y: C * 5 + C / 2,
    elevation_ft: 0,
    size: 1,
    rotation: 0,
    vision_mode: 'normal',
    senses: {},
    flying: false,
    hidden: false,
    ...(c.id.startsWith('cr') ? { creature_id: c.id, side: 'enemies' } : { character_id: c.id, side: 'party' }),
  })),
  items: [],
  zones: [],
  fog: { mode: 'manual', honest: true, shared_party_vision: true },
  triggers: [],
}
const CLOCK = { id: 'k1', name: 'Тревога', size: 6, filled: 2, visible: true, order: 0 }
const state = ({ dm, map, battle }) => ({
  seq: 5,
  room: {
    id: 'r1',
    name: 'Комната',
    description: '',
    cover_url: null,
    dm_id: 'u-dm',
    status: 'active',
    settings: {},
    seq: 5,
    active_combat_id: battle ? 'cb1' : null,
    active_map_id: map ? 'm1' : null,
    audio: {},
  },
  me: { user_id: dm ? 'u-dm' : 'u-pl', role: dm ? 'dm' : 'player', room_character_id: dm ? null : 'c1' },
  members: MEMBERS,
  characters: CARDS,
  table: [],
  items: [1, 2, 3].map((i) => ({ id: 'i' + i, name: 'Находка ' + i, quantity: 1, holder: 'table' })),
  creatures: CREATURES,
  combat: battle ? COMBAT : null,
  online: MEMBERS.map((m) => ({ user_id: m.user_id })),
})

/** События комнаты: то, что приходит за столом чаще всего */
const EVENTS = [
  ['сообщение чата', 'chat.message', (n) => ({ id: 'msg' + n, text: 'Привет ' + n, to: 'all' })],
  ['кто в сети', 'presence.changed', (n) => ({ online: MEMBERS.slice(0, 3 + (n % 2)).map((m) => ({ user_id: m.user_id })) })],
  ['хиты союзника', 'character.updated', (n) => ({ card: { ...CARDS[2], hp: { current: 10 + n, max: 40, temp: 0 } } })],
  ['хиты существа', 'creature.updated', (n) => ({ creature: { ...CREATURES[1], hp: { current: n % 7, max: 7 } } })],
  ['часы', 'clock.updated', (n) => ({ clock: { ...CLOCK, filled: n % 6 } })],
  ['служебное (noop)', 'noop', () => ({})],
]
const MAP_EVENTS = [['ход фигуры', 'map.token_moved', (n) => ({ map_id: 'm1', token_id: 't-cr1', x: C * (6 + (n % 8)) + C / 2, y: C * 8 + C / 2 })]]
const BATTLE_EVENTS = [['ход в бою', 'combat.turn', (n) => ({ ...COMBAT, revision: 2 + n, current_combatant_id: COMBAT.combatants[n % 10].id })]]

/* ---------- страница ---------- */

const INIT = `(() => {
  let s = 12345
  Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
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
  window.WebSocket = function (url, p) { return String(url).includes('/rooms/') ? new FakeWS(url) : new Real(url, p) }
  Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 })

  // счётчик перерисовок
  const rec = (window.__rec = { commits: 0, ms: 0, n: 0, by: {} })
  window.__recReset = () => { rec.commits = 0; rec.ms = 0; rec.n = 0; rec.by = {} }
  const COMPONENT = new Set([0, 1, 11, 14, 15])
  const nameOf = (f) => {
    const t = f.type
    return (t && (t.displayName || t.name || (t.render && t.render.name) || (t.type && t.type.name))) || '?'
  }
  const mount = (f) => { for (; f; f = f.sibling) { hit(f); mount(f.child) } }
  const hit = (f) => {
    if (!COMPONENT.has(f.tag) || !(f.flags & 1)) return
    rec.n++
    const k = nameOf(f)
    rec.by[k] = (rec.by[k] || 0) + 1
  }
  const update = (next, prev) => {
    hit(next)
    if (next.child === prev.child) return
    for (let c = next.child; c; c = c.sibling) {
      const was = c.alternate
      if (!was) { hit(c); mount(c.child) }
      else if (was !== c && prevHas(prev, was)) update(c, was)
    }
  }
  // волокно обновлялось в этом коммите, если его прошлая версия висит в прошлом дереве родителя
  const prevHas = (prev, was) => { for (let c = prev.child; c; c = c.sibling) if (c === was) return true; return false }
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    renderers: new Map(), supportsFiber: true, inject(r) { this.renderers.set(1, r); return 1 },
    onScheduleFiberRoot() {}, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, checkDCE() {},
    onCommitFiberRoot(id, root) {
      const cur = root.current
      if (!cur.alternate) return
      rec.commits++
      rec.ms += cur.actualDuration || 0
      update(cur, cur.alternate)
    },
  }
})()`

const cache = new Map()
async function prod(route, url, as) {
  if (!cache.has(url)) {
    const h = { ...route.request().headers() }
    delete h.authorization
    const resp = await route.fetch({ url, headers: h, timeout: 60000 }).catch(() => null)
    cache.set(url, !resp || resp.status() === 401 ? json({ detail: 'нет' }, 404) : { status: resp.status(), headers: resp.headers(), body: await resp.body() })
  }
  const hit = cache.get(url)
  // копия героя в комнате: id — как в пути, а не как у источника
  return route.fulfill(as && hit.status === 200 ? json(JSON.parse(hit.body.toString().replaceAll(HERO, as))) : hit)
}

const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1]

async function open(browser, { path, me, room }) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } })
  const page = await ctx.newPage()
  const hits = { sheet: null }
  await page.addInitScript(INIT)
  page.on('pageerror', (e) => console.log('  ошибка страницы:', e.message))
  await page.route('**/*', async (r) => {
    const req = r.request()
    const u = new URL(req.url())
    const p = u.pathname
    if (!p.startsWith('/api/') && !p.startsWith('/media/')) return ['GET', 'HEAD'].includes(req.method()) ? r.continue() : r.abort()
    if (p === '/api/auth/me') return r.fulfill(json(me))
    if (p.endsWith('/vitals') && req.method() === 'POST') {
      // урон: тот же лист с новыми хитами и следующей ревизией — как отвечает сервер
      const b = JSON.parse(req.postData() ?? '{}')
      const s = hits.sheet
      s.revision++
      s.values['char.hp.current'] = Math.max(1, Number(s.values['char.hp.current']) + (b.op === 'heal' ? b.amount : -b.amount))
      return r.fulfill(json({ status: 'completed', sheet: s, log: [], event_id: 'e' + s.revision }))
    }
    if (room) {
      const hero = p.match(/^\/api\/rooms\/r1\/characters\/c1(\/.*)?$/)
      if (p === '/api/rooms/r1/state') return r.fulfill(json(state(room)))
      if (p === '/api/rooms/r1/clocks') return r.fulfill(json({ items: [CLOCK] }))
      if (p === '/api/rooms/r1/maps/m1') return r.fulfill(json(MAP))
      if (p === '/api/rooms/r1/my-units') return r.fulfill(json({ map_id: 'm1', units: [] }))
      if (hero && req.method() === 'GET' && ['', '/sheet'].includes(hero[1] ?? '')) return prod(r, `${u.origin}/api/characters/${HERO}${hero[1] ?? ''}`, 'c1')
      if (p.startsWith('/api/rooms/')) return r.fulfill(json(req.method() === 'GET' ? { items: [] } : {}, 200))
    }
    if (req.method() !== 'GET') return r.abort()
    return prod(r, req.url())
  })
  await page.goto(BASE + path, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(9000)
  const key = [...cache.keys()].find((k) => k.endsWith(`/${HERO}/sheet`))
  if (key) hits.sheet = JSON.parse(cache.get(key).body.toString())
  return { page, close: () => ctx.close() }
}

/** Повторить действие и взять медианы; состав компонентов — по последнему разу */
async function measure(page, name, act, wait = 350) {
  const ns = []
  const ms = []
  const commits = []
  const script = []
  let by = {}
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const cpu = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'ScriptDuration').value * 1000
  for (let i = 0; i < REPEAT; i++) {
    await page.evaluate(() => window.__recReset())
    const from = await cpu()
    await act(i)
    await page.waitForTimeout(wait)
    script.push((await cpu()) - from)
    const rec = await page.evaluate(() => window.__rec)
    ns.push(rec.n)
    ms.push(rec.ms)
    commits.push(rec.commits)
    by = rec.by
  }
  const top = Object.entries(by)
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP)
    .map(([k, v]) => `${k}×${v}`)
  console.log(
    `  ${name.padEnd(20)} компонентов ${String(median(ns)).padStart(4)}  коммитов ${median(commits)}  ${median(ms).toFixed(1).padStart(6)} мс, JS ${median(script).toFixed(1).padStart(6)} мс  | ${top.join(', ')}`,
  )
}

const roomScene = (room, path = '/rooms/r1') => ({
  path,
  me: user(room.dm ? 'u-dm' : 'u-pl'),
  room,
  run: async (page) => {
    let seq = 5
    const list = [...EVENTS, ...(room.map ? MAP_EVENTS : []), ...(room.battle ? BATTLE_EVENTS : [])]
    await measure(page, 'покой (без событий)', async () => {})
    for (const [name, type, payload] of list)
      await measure(page, name, (n) =>
        page.evaluate((m) => window.__emit(m), { seq: ++seq, type, payload: payload(n), actor: { user_id: 'u-3', label: 'Игрок' } }),
      )
  },
})
const SCENES = {
  'стол, игрок': roomScene({ dm: false }),
  'стол, мастер': roomScene({ dm: true }),
  'карта, игрок': roomScene({ dm: false, map: true }),
  'карта, мастер': roomScene({ dm: true, map: true }),
  'бой, игрок': roomScene({ dm: false, battle: true }),
  'бой, мастер': roomScene({ dm: true, battle: true }),
  'лист поверх стола': roomScene({ dm: false }, '/rooms/r1?hero=me'),
  'живой лист': {
    path: `/characters/${HERO}`,
    me: user(OWNER),
    run: async (page) => {
      await measure(page, 'покой', async () => {})
      await measure(
        page,
        'урон 1',
        async () => {
          await page.locator('form:has(.cw-hpseg-btn) input').first().fill('1')
          await page.evaluate(() => window.__recReset())
          await page.click('.cw-hpseg-btn.is-dmg', { timeout: 5000 })
        },
        700,
      )
    },
  },
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
for (const [name, scene] of Object.entries(SCENES)) {
  if (ONLY.length && !ONLY.includes(name)) continue
  console.log(name)
  const { page, close } = await open(browser, scene)
  if (process.env.RENDERBENCH_SHOT) await page.screenshot({ path: `${process.env.RENDERBENCH_SHOT}/${name}.png` })
  try {
    await scene.run(page)
  } catch (e) {
    console.log('  сорвалось:', String(e.message).split('\n')[0])
  }
  await close()
}
await browser.close()
