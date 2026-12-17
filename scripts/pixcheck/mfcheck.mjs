/**
 * Сверка карты на столе (maps/MapField) на двух версиях кода: стенд scripts/pixcheck/mf-harness
 * рисует MapField в настоящем RoomProvider. Снимок комнаты, карта, «мои существа» и предпросмотр хода
 * подставляются здесь, сокет комнаты поддельный: он отвечает hello/sync.done, записывает всё, что
 * карта шлёт (пинги, перетаскивание, наведение), и подаёт события карты (сообщения, триггеры,
 * чужие пинги и наведение, предметы, шаги).
 *
 * Состояние — разметка .mp-field, журнал стенда и отправленное в сокет, плюс снимок поля с допуском.
 * Действия: мастер — круговое меню, пинги, «Сценарий», «Авторы», события, перетаскивание, выбор
 * и ход, меню объекта; игрок — свой юнит, предметы, события; наведение — мышь, закрепление, джойстик;
 * выбор целей — клик по жетону. В прод не уходит ничего: всё /api отвечается здесь, кроме чужих
 * GET-запросов (ассеты), а не-GET без подстановки обрывается — обе версии получают одну ошибку.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> [CHROME=<путь>] node scripts/pixcheck/mfcheck.mjs <старый> <новый>
 * DUMP=<папка> — сохранить снимки и разметку (каждая версия пишет поверх: остаётся новая).
 */
import { createRequire } from 'node:module'
import fs from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [OLD, NEW] = process.argv.slice(2)

const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })
const user = (id) => ({ id, email: id + '@example.com', nickname: id, display_name: id, avatar_url: null, bio: '', role: 'user', is_active: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', last_login_at: null, preferences: {} })
const C = 70
const tok = (id, x, y, extra = {}) => ({ id, label: id, x: C * x + C / 2, y: C * y + C / 2, elevation_ft: 0, size: 1, rotation: 0, vision_mode: 'normal', senses: {}, flying: false, hidden: false, ...extra })
const wall = (id, a, b, extra = {}) => ({ id, a, b, kind: 'wall', height_ft: 10, base_ft: 0, blocks: { move: true, sight: true, light: true, sound: true }, ...extra })
const MAP = {
  id: 'm1',
  room_id: 'r1',
  name: 'Поляна',
  description: '',
  revision: 3,
  revealed: true,
  grid: { kind: 'square', cell_px: C, feet_per_cell: 5, cols: 24, rows: 16, offset_x: 0, offset_y: 0, area_rule: 'touch', diagonal: '5' },
  layers: [],
  terrain: { elevation: {}, difficult: ['6,6', '7,6'], water: [], climbable: [] },
  objects: [
    { id: 'o-chest', name: 'Сундук', x: C * 10 + C / 2, y: C * 4 + C / 2, w: C, h: C, rotation: 0, z: 1, height_ft: 3, base_ft: 0, climbable: false, cover: 'half', blocks_move: true, blocks_sight: false, blocks_light: false, walkable_top: false, container: true, interactions: [{ id: 'search', label: 'Обыскать', economy: 'action', reach_ft: 5 }, { id: 'open', label: 'Открыть', economy: 'object', reach_ft: 5 }] },
  ],
  walls: [wall('w1', { x: C * 14, y: C * 2 }, { x: C * 14, y: C * 6 }), wall('w-door', { x: C * 14, y: C * 6 }, { x: C * 14, y: C * 7 }, { kind: 'door', door: { open: false, locked: false } })],
  lights: [],
  ambient: { level: 'bright', color: null },
  tokens: [
    tok('t-hero', 4, 4, { character_id: 'c1', combatant_id: 'cb-hero', side: 'party', asset_id: 'a-hero' }),
    tok('t-gob', 8, 8, { creature_id: 'cr1', combatant_id: 'cb-gob', side: 'enemies' }),
    tok('t-wolf', 16, 10, { creature_id: 'cr2', group: 'Логово', dormant: true, hidden: true }),
  ],
  items: [{ id: 'i1', name: 'Кинжал', x: C * 5 + C / 2, y: C * 4 + C / 2 }],
  zones: [],
  fog: { mode: 'manual', honest: true, shared_party_vision: true },
  triggers: [{ id: 'tr1', name: 'Обвал', enabled: true, event: 'manual', match: {}, actions: [], once: true, cooldown_rounds: 0 }],
}
const state = (dm) => ({
  seq: 5,
  room: { id: 'r1', name: 'Комната', description: '', cover_url: null, dm_id: 'u-dm', status: 'active', settings: {}, seq: 5, active_combat_id: null, active_map_id: 'm1', audio: {} },
  me: { user_id: dm ? 'u-dm' : 'u-pl', role: dm ? 'dm' : 'player', room_character_id: dm ? null : 'c1' },
  members: [],
  characters: [{ id: 'c1', name: 'Герой', avatar_url: null, user_id: 'u-pl', hp: { current: 9, max: 12, temp: 0 }, conditions: [] }],
  table: [],
  creatures: [
    { id: 'cr1', name: 'Гоблин', hp: { current: 5, max: 7 }, conditions: [], revealed: true },
    { id: 'cr2', name: 'Волк', hp: { current: 11, max: 11 }, conditions: [], revealed: false },
  ],
  combat: null,
  online: [],
})
const UNITS = { map_id: 'm1', units: [{ token_id: 't-hero', label: 'Герой', x: MAP.tokens[0].x, y: MAP.tokens[0].y, elevation_ft: 0, vision_mode: 'normal', kind: 'character', speed: { walk: 30, fly: 0 }, reach_items: ['i1'], carried: [], hp: { current: 9, max: 12 }, ac: 14 }] }
const PREVIEW = { speed: 30, budget: 30, cells: [] }
for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) PREVIEW.cells.push({ cell: [4 + dx, 4 + dy], cost: Math.max(Math.abs(dx), Math.abs(dy)) * 5, elevation_ft: 0 })

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
// Math.random с зерном, токен входа, поддельный сокет комнаты (остальные сокеты — настоящие: HMR vite)
const INIT = `(() => {
  let s = 12345
  Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
  try { localStorage.setItem('vantage-access-token', 'test-token') } catch {}
  const Real = window.WebSocket
  window.__sent = []
  class FakeWS {
    constructor(url) {
      this.url = url
      this.readyState = 0
      window.__ws = this
      setTimeout(() => { this.readyState = 1; this.onopen && this.onopen({}) }, 5)
    }
    reply(m) { setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify(m) }), 5) }
    send(s) {
      const m = JSON.parse(s)
      if (m.type === 'auth') return this.reply({ type: 'hello', seq: 5, role: 'x', user_id: 'x' })
      if (m.type === 'sync') return this.reply({ type: 'sync.done', seq: 5, has_more: false })
      if (m.type === 'ping') return this.reply({ type: 'pong' })
      window.__sent.push(m)
    }
    close() { this.readyState = 3 }
  }
  FakeWS.CONNECTING = 0; FakeWS.OPEN = 1; FakeWS.CLOSING = 2; FakeWS.CLOSED = 3
  window.WebSocket = function (url, p) { return String(url).includes('/rooms/') ? new FakeWS(url) : new Real(url, p) }
  Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 })
  window.__emit = (m) => window.__ws && window.__ws.onmessage && window.__ws.onmessage({ data: JSON.stringify({ v: 1, seq: null, ...m }) })
})()`

async function run(base, variant) {
  const dm = variant === 'dm'
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, deviceScaleFactor: 1 })
  await ctx.addInitScript(INIT)
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    if (!u.pathname.startsWith('/api') && !u.pathname.startsWith('/media')) return route.continue()
    const p = u.pathname
    if (p === '/api/auth/me') return route.fulfill(json(user(dm ? 'u-dm' : 'u-pl')))
    if (p === '/api/rooms/r1/state') return route.fulfill(json(state(dm)))
    if (p === '/api/rooms/r1/maps/m1') return route.fulfill(json(MAP))
    if (p === '/api/rooms/r1/my-units') return route.fulfill(json(dm ? { map_id: 'm1', units: [] } : UNITS))
    if (p.endsWith('/move/preview') && req.method() === 'POST') return route.fulfill(json(PREVIEW))
    if (p === '/api/assets/attribution') return route.fulfill(json({ items: [{ id: 'a-hero', attribution: 'Художник А. (CC-BY)', license: { attribution: null } }] }))
    if (req.method() !== 'GET') return route.abort()
    return route.fulfill(json({ detail: 'нет' }, 404))
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  if (process.env.DEBUG) page.on('console', (m) => m.type() === 'error' && console.log('console:', m.text().slice(0, 300)))
  const out = {}
  const shots = {}
  const snap = async (name, ms = 500) => {
    await page.waitForTimeout(ms)
    const field = await page.$('.mp-field')
    let png = field ? await field.screenshot() : Buffer.from('')
    for (let i = 0; field && i < 8; i++) {
      await page.waitForTimeout(300)
      const next = await field.screenshot()
      if (next.equals(png)) break
      png = next
    }
    const html = await page.evaluate(() => (document.querySelector('.mp-field')?.outerHTML ?? 'нет поля') + '\n' + (document.getElementById('log')?.textContent ?? '') + '\n' + JSON.stringify(window.__sent))
    out[variant + ': ' + name] = html
    if (process.env.DUMP) fs.writeFileSync(`${process.env.DUMP}/${variant}-${String(Object.keys(out).length).padStart(2, '0')}-${name.replace(/[^\wа-я]+/gi, '_')}.png`, png)
    if (process.env.DUMP) fs.writeFileSync(`${process.env.DUMP}/${variant}-${String(Object.keys(out).length).padStart(2, '0')}.txt`, html)
    shots[variant + ': ' + name] = png
  }
  // точка карты → экран (вписывание как в MapCanvas: 0,95 от меньшей стороны, по центру)
  const at = async (x, y) => {
    const cv = await page.$('.mp-field canvas')
    if (!cv) throw new Error('нет поля: ' + errors.join(' | ') + ' | ' + (await page.evaluate(() => document.body.innerHTML.slice(0, 600))))
    const r = await cv.boundingBox()
    const mw = 24 * C
    const mh = 16 * C
    const k = Math.min(r.width / mw, r.height / mh) * 0.95
    return { x: r.x + (r.width - mw * k) / 2 + x * k, y: r.y + (r.height - mh * k) / 2 + y * k }
  }
  const cell = (cx, cy) => at(C * cx + C / 2, C * cy + C / 2)
  const click = async (pt, opts = {}) => {
    await page.mouse.move(pt.x, pt.y)
    if (opts.modifiers) for (const m of opts.modifiers) await page.keyboard.down(m)
    await page.mouse.down({ button: opts.button ?? 'left' })
    await page.mouse.up({ button: opts.button ?? 'left' })
    if (opts.modifiers) for (const m of opts.modifiers) await page.keyboard.up(m)
  }
  const emit = (m) => page.evaluate((m) => window.__emit(m), m)
  const btn = async (sel, text) => {
    const h = await page.evaluateHandle(([sel, text]) => [...document.querySelectorAll(sel)].find((b) => b.textContent.includes(text)) ?? null, [sel, text])
    const el = h.asElement()
    if (el) await el.click()
    return !!el
  }

  const q = variant === 'aim' ? '?aim=1' : variant === 'targeting' ? '?targeting=1' : ''
  const url = base + '/scripts/pixcheck/mf-harness/index.html' + q
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForSelector('.mp-field canvas', { timeout: 20000 })
  await snap('старт', 1500)

  if (dm) {
    await click(await cell(12, 12), { button: 'right' })
    await snap('круговое меню')
    await page.keyboard.press('Escape')
    await snap('меню закрыто')
    await click(await cell(12, 12), { modifiers: ['Alt'] })
    await snap('пинг внимание')
    await click(await cell(13, 12), { modifiers: ['Shift'] })
    await snap('пинг сюда')
    await btn('.mp-dmtools-btn', 'Сценарий')
    await snap('сценарий')
    await btn('.mp-dmtools-pop button', 'Логово')
    await snap('разбудить', 800)
    await btn('.mp-dmtools-pop button', 'Обвал')
    await snap('триггер', 800)
    await btn('.mp-dmtools-pop button', 'снять')
    await snap('туман', 800)
    await page.click('.mp-credits button', { timeout: 3000 }).catch(() => {})
    await snap('авторы', 800)
    await emit({ type: 'map.message', payload: { text: 'Ветер стих' } })
    await emit({ type: 'map.trigger_fired', payload: { name: 'Обвал', log: [1, 2] } })
    await snap('сообщение и триггер')
    // сообщение живёт 7 с, триггер 6 с: ждём, пока оба погаснут, чтобы дальше не зависеть от длины снимков
    await snap('сообщение и триггер погасли', 7500)
    await emit({ type: 'map.drag', payload: { user_id: 'u-pl', map_id: 'm1', token_id: 't-hero', x: 600, y: 300 } })
    await snap('чужое перетаскивание', 300)
    await emit({ type: 'map.aim', payload: { user_id: 'u-pl', map_id: 'm1', token_id: 't-hero', shape: 'cone', origin: [315, 315], size_ft: 15, angle_deg: 30, width_ft: 5 } })
    await snap('чужое наведение', 300)
    await emit({ type: 'map.ping', payload: { user_id: 'u-pl', map_id: 'm1', x: 900, y: 500, kind: 'basic' } })
    await emit({ type: 'map.item', payload: { action: 'handed', name: 'Кинжал', token_id: 't-hero' } })
    await snap('чужой пинг и предмет', 3000)
    await emit({ type: 'map.token_moved', payload: { token_id: 't-gob', path: [[8, 8], [9, 8], [10, 8]] } })
    await snap('шаги', 1500)
    // перетаскивание гоблина: ход уходит POST — обрыв, ошибка одинаковая
    const g = await cell(8, 8)
    await page.mouse.move(g.x, g.y)
    await page.mouse.down()
    const g2 = await cell(11, 9)
    await page.mouse.move(g2.x, g2.y, { steps: 8 })
    await snap('тянем жетон', 300)
    await page.mouse.up()
    await snap('отпустили жетон', 1000)
    // клик по герою: выбор и досягаемые клетки, наведение на клетку, ход
    await click(await cell(4, 4))
    await snap('выбор героя', 1000)
    const h = await cell(6, 5)
    await page.mouse.move(h.x, h.y, { steps: 4 })
    await snap('цена клетки')
    await click(h)
    await snap('ход', 1000)
    await click(await cell(10, 4))
    await snap('меню объекта')
    await btn('.mp-objmenu button', 'Обыскать')
    await snap('обыскать', 1000)
    await click(await cell(10, 4))
    await page.click('.mp-objmenu-x', { timeout: 3000 }).catch(() => {})
    await snap('меню закрыто крестиком')
    await click(await at(C * 14, C * 6.5))
    await snap('дверь', 1000)
  }
  if (variant === 'player') {
    await click(await cell(4, 4))
    await snap('свой герой', 1000)
    await click(await cell(5, 4))
    await snap('поднять предмет', 1000)
    await click(await cell(8, 8))
    await snap('чужой жетон')
    await click(await cell(12, 12), { button: 'right' })
    await snap('пинг правой')
    await emit({ type: 'map.message', payload: { text: 'Дверь скрипнула' } })
    await emit({ type: 'map.trigger_fired', payload: { name: 'Обвал' } })
    await emit({ type: 'map.updated', payload: {} })
    await snap('сообщение игроку', 800)
    await click(await cell(10, 4))
    await snap('меню объекта игрока')
  }
  if (variant === 'aim') {
    const m = await cell(9, 6)
    await page.mouse.move(m.x, m.y, { steps: 5 })
    await snap('наведение')
    await click(m)
    await snap('закреплено')
    const m2 = await cell(2, 2)
    await page.mouse.move(m2.x, m2.y, { steps: 5 })
    await snap('закреплено, мышь ушла')
    // джойстик виден только на сенсорных экранах: показываем его стилем
    await page.addStyleTag({ content: '.mp-joy { display: block !important; }' })
    const joy = await page.$('.mp-joy')
    if (joy) {
      const b = await joy.boundingBox()
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
      await page.mouse.down()
      await page.mouse.move(b.x + b.width, b.y + b.height / 3, { steps: 4 })
      await page.mouse.up()
    }
    await snap('джойстик')
  }
  if (variant === 'targeting') {
    await click(await cell(8, 8))
    await snap('цель')
    await click(await cell(4, 4))
    await snap('свой жетон в выборе целей')
  }
  out[variant + ': ошибки'] = errors.join('\n')
  await ctx.close()
  return { out, shots }
}

const A = { out: {}, shots: {} }
const B = { out: {}, shots: {} }
for (const v of (process.env.ONLY ?? 'dm,player,aim,targeting').split(',')) {
  const a = await run(OLD, v)
  const b = await run(NEW, v)
  Object.assign(A.out, a.out)
  Object.assign(A.shots, a.shots)
  Object.assign(B.out, b.out)
  Object.assign(B.shots, b.shots)
}
// снимки поля сравниваем попиксельно с допуском (канал ±8, не больше 0,1% пикселей), разметку — точно
const page = await (await browser.newContext()).newPage()
const pixDiff = (a, b) =>
  page.evaluate(
    async ([a, b]) => {
      const load = async (s) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + s
        await img.decode()
        const c = document.createElement('canvas')
        c.width = img.width
        c.height = img.height
        const x = c.getContext('2d')
        x.drawImage(img, 0, 0)
        return x.getImageData(0, 0, c.width, c.height)
      }
      const [p, q] = await Promise.all([load(a), load(b)])
      if (p.width !== q.width || p.height !== q.height) return { share: 1, max: 255 }
      let bad = 0
      let max = 0
      for (let i = 0; i < p.data.length; i += 4) {
        const d = Math.max(Math.abs(p.data[i] - q.data[i]), Math.abs(p.data[i + 1] - q.data[i + 1]), Math.abs(p.data[i + 2] - q.data[i + 2]))
        if (d > max) max = d
        if (d > 8) bad++
      }
      return { share: bad / (p.width * p.height), max }
    },
    [a.toString('base64'), b.toString('base64')],
  )
let diff = 0
let worst = 0
for (const k of Object.keys({ ...A.out, ...B.out })) {
  if (A.out[k] !== B.out[k]) {
    diff++
    const [x, y] = [A.out[k] ?? '', B.out[k] ?? '']
    let i = 0
    while (i < x.length && x[i] === y[i]) i++
    console.log('РАЗЛИЧИЕ', k, '…' + x.slice(Math.max(0, i - 80), i + 100), '\n   против …' + y.slice(Math.max(0, i - 80), i + 100))
  }
}
for (const k of Object.keys(A.shots)) {
  if (!B.shots[k] || A.shots[k].equals(B.shots[k])) continue
  const r = await pixDiff(A.shots[k], B.shots[k])
  worst = Math.max(worst, r.share)
  if (r.share > 0.001) {
    diff++
    console.log('РАЗЛИЧИЕ поля', k, (r.share * 100).toFixed(3) + '% пикселей, до', r.max)
  }
}
console.log('состояний', Object.keys(A.out).length, 'различий', diff, '| худшая доля плавающих пикселей', (worst * 100).toFixed(4) + '%')
for (const v of ['dm', 'player', 'aim', 'targeting']) console.log(v, 'ошибки старый:', A.out[v + ': ошибки'] || 'нет', '| новый:', B.out[v + ': ошибки'] || 'нет')
await browser.close()
