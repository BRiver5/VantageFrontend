/**
 * Сверка карточки действия в бою (rooms/table/battle/ActionTray) на двух версиях кода: стенд
 * scripts/pixcheck/at-harness рисует ActionTray в настоящем RoomProvider; снимок комнаты с боем подставляется
 * здесь, сокет комнаты поддельный. Справочники и каталог заклинаний — GET из прода через общий кэш.
 * POST …/combat/… записываются; отправка действия отвечается здесь, остальные (и прочие не-GET) обрываются.
 *
 * Состояние — разметка карточки, журнал стенда (onSlot, onTargets, onClose) и тела отправленных действий.
 * Сценарий на каждый вариант (атака героя, атака существа мастером, действие мастера, заклинание героя):
 * приёмы по очереди, форма «ещё» со спасброском, эффектом, ячейкой и скрытностью, «в приёмы», свои кубики, бросок.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/atcheck.mjs <старый> <новый>
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [OLD, NEW] = process.argv.slice(2)

const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })
const user = (id) => ({
  id,
  email: id + '@example.com',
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
const ACTIONS = [
  { name: 'Скимитар', description: 'Рукопашная атака оружием: +4 к попаданию, досягаемость 5 фт., одна цель. Попадание: 5 (1d6 + 2) рубящего урона.' },
  { name: 'Короткий лук', description: 'Дальнобойная атака оружием: +4 к попаданию, дистанция 80/320 фт., одна цель. Попадание: 5 (1d6 + 2) колющего урона.' },
]
const card = { id: 'c1', name: 'Герой', avatar_url: null, user_id: 'u-pl', hp: { current: 9, max: 12, temp: 0 }, ac: 14, conditions: [] }
const gob = { id: 'cr1', name: 'Гоблин', hp: { current: 5, max: 7 }, conditions: [], revealed: true, snapshot: { actions: ACTIONS }, actions: ACTIONS }
const unit = (id, kind, ref, side, slot, extra) => ({
  id,
  kind,
  ref_id: ref,
  side,
  slot,
  initiative: 10,
  initiative_bonus: 0,
  defeated: false,
  hidden: false,
  ...extra,
})
const state = (dm) => ({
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
    active_combat_id: 'cb1',
    active_map_id: null,
    audio: {},
  },
  me: { user_id: dm ? 'u-dm' : 'u-pl', role: dm ? 'dm' : 'player', room_character_id: dm ? null : 'c1' },
  members: [],
  characters: [card],
  table: [],
  creatures: [gob],
  combat: {
    id: 'cb1',
    status: 'active',
    round: 1,
    revision: 1,
    map_id: null,
    current_combatant_id: 'cb-hero',
    combatants: [
      unit('cb-hero', 'character', 'c1', 'party', 0, { card }),
      unit('cb-ally', 'character', 'c2', 'party', 1, { card: { ...card, id: 'c2', name: 'Союзник' } }),
      unit('cb-gob', 'creature', 'cr1', 'enemies', 0, { creature: gob }),
    ],
  },
  online: [],
})
const INIT = `(() => {
  let s = 12345
  Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
  try { localStorage.setItem('vantage-access-token', 'test-token') } catch {}
  const Real = window.WebSocket
  class FakeWS {
    constructor(url) { this.url = url; this.readyState = 0; setTimeout(() => { this.readyState = 1; this.onopen && this.onopen({}) }, 5) }
    reply(m) { setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify(m) }), 5) }
    send(s) {
      const m = JSON.parse(s)
      if (m.type === 'auth') return this.reply({ type: 'hello', seq: 5, role: 'x', user_id: 'x' })
      if (m.type === 'sync') return this.reply({ type: 'sync.done', seq: 5, has_more: false })
      if (m.type === 'ping') return this.reply({ type: 'pong' })
    }
    close() { this.readyState = 3 }
  }
  FakeWS.CONNECTING = 0; FakeWS.OPEN = 1; FakeWS.CLOSING = 2; FakeWS.CLOSED = 3
  window.WebSocket = function (url, p) { return String(url).includes('/rooms/') ? new FakeWS(url) : new Real(url, p) }
  Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 })
})()`
const cache = new Map()
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })

async function run(base, variant) {
  const dm = variant === 'other' || variant === 'atk-beast'
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 1400 } })
  await ctx.addInitScript(INIT)
  const posted = []
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    if (!u.pathname.startsWith('/api') && !u.pathname.startsWith('/media')) return route.continue()
    const p = u.pathname
    if (p === '/api/auth/me') return route.fulfill(json(user(dm ? 'u-dm' : 'u-pl')))
    if (p === '/api/rooms/r1/state') return route.fulfill(json(state(dm)))
    if (p.startsWith('/api/rooms/r1/combat') && req.method() === 'POST') {
      posted.push(p + ' ' + req.postData())
      // предпросмотр заклинания не подделываем: обе версии получают одну ошибку
      return p.endsWith('/actions') ? route.fulfill(json({})) : route.abort()
    }
    if (req.method() !== 'GET') return route.abort()
    if (p.startsWith('/api/me') || p.startsWith('/api/rooms')) return route.fulfill(json({ detail: 'нет' }, 404))
    const key = p + u.search
    if (!cache.has(key)) {
      const r = await route.fetch({ headers: { ...req.headers(), authorization: '' } })
      cache.set(key, { status: r.status(), headers: r.headers(), body: await r.body() })
    }
    const c = cache.get(key)
    return route.fulfill({ status: c.status, headers: c.headers, body: c.body })
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const out = {}
  const snap = async (name, ms = 400) => {
    await page.waitForTimeout(ms)
    out[variant + ': ' + name] = await page.evaluate(
      (posted) => (document.getElementById('root')?.innerHTML ?? '') + '\n' + (document.getElementById('log')?.textContent ?? '') + '\n' + posted.join('\n'),
      posted,
    )
  }
  const has = async (loc) => (await loc.count()) > 0
  await page.goto(base + '/scripts/pixcheck/at-harness/index.html?v=' + variant, { waitUntil: 'networkidle' })
  // на столе карточка прижата к краю экрана — на стенде ставим её в поток, чтобы до кнопок дотягивалась мышь
  await page.addStyleTag({
    content: '.bt-tray { position: static !important; inset: auto !important; transform: none !important; max-height: none !important; }',
  })
  await page.waitForTimeout(1500)
  await snap('открыта')
  const presets = page.locator('.bt-presets li > button:first-child')
  const n = await presets.count()
  for (let i = 0; i < n; i++) {
    if (!(await has(presets.nth(i)))) break
    await presets.nth(i).click()
    await snap('приём ' + i)
    if (await has(page.locator('.bt-tray[aria-label="Заклинание"]'))) break
  }
  // заклинание с механикой открывает свою карточку — дальше форма не нужна
  if (process.env.DEBUG) console.log(variant, Object.values(out).at(-1).slice(0, 1500))
  if (await has(page.locator('.bt-tray[aria-label="Заклинание"]'))) {
    out['ошибки ' + variant] = errors.join('\n')
    await ctx.close()
    return out
  }
  const more = page.locator('.bt-more')
  if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click()
  await snap('ещё')
  await page.getByText('Цели делают спасбросок').click()
  await snap('спасбросок')
  await page.locator('select[aria-label="Характеристика"]').selectOption('con')
  await page.locator('input[aria-label="Сложность"]').first().fill('15')
  await page.getByText('половина урона при успехе').click()
  await snap('спасбросок заполнен')
  await page.getByText('Наложить эффект на цели').click()
  await snap('эффект')
  await page.locator('input[aria-label="Название эффекта"]').fill('Отравлен')
  await page.locator('input[aria-label="Раундов"]').fill('3')
  await snap('эффект раунды')
  await page.locator('select[aria-label="Сколько длится"]').selectOption('save_ends')
  await snap('до спасброска')
  await page.locator('select[aria-label="Спасбросок"]').selectOption('str')
  await page.getByText('Требует концентрации').click()
  await snap('концентрация')
  const slotSel = page.locator('.bt-moreform select').filter({ has: page.locator('option[value="9"]') })
  if (await has(slotSel)) {
    await slotSel.selectOption('2')
    await page
      .locator('.bt-moreform select')
      .filter({ has: page.locator('option[value="pact"]') })
      .selectOption('pact')
    await snap('ячейка')
  }
  if (await has(page.getByText('Скрытое действие'))) {
    await page.getByText('Скрытое действие').click()
    await snap('скрытое')
  }
  await page.locator('.bt-moreform input[placeholder="2d4+2"]').fill('1d4')
  await snap('лечение')
  await page.locator('input[aria-label="Название"]').fill('Пинок')
  await page.locator('.bt-pair input[placeholder="без броска"]').fill('3')
  await page.locator('.bt-pair input[placeholder="2d6+3"]').fill('1d6+1')
  await snap('своё')
  if (await has(page.locator('.bt-save'))) {
    await page.locator('.bt-save').click()
    await snap('в приёмы', 800)
  }
  await page.getByRole('radio', { name: 'Преимущество' }).first().click()
  await page.getByRole('radio', { name: /ввожу сам/ }).click()
  await snap('свои кубики')
  await page.getByRole('radio', { name: /бросает сервер/ }).click()
  await page.locator('.tb-goldbtn').click()
  await snap('бросок', 800)
  out['ошибки ' + variant] = errors.join('\n')
  await ctx.close()
  return out
}

const LAST = {}
let total = 0
let diff = 0
for (const variant of ['atk-hero', 'atk-beast', 'other', 'spell']) {
  const A = await run(OLD, variant)
  const B = await run(NEW, variant)
  Object.assign(LAST, B)
  for (const k of Object.keys({ ...A, ...B })) {
    total++
    if (A[k] === B[k]) continue
    diff++
    const [x, y] = [A[k] ?? '', B[k] ?? '']
    let i = 0
    while (i < x.length && x[i] === y[i]) i++
    console.log('РАЗЛИЧИЕ', k, '…' + x.slice(Math.max(0, i - 80), i + 160), '\n   против …' + y.slice(Math.max(0, i - 80), i + 160))
  }
  console.log(variant, 'состояний', Object.keys(A).length, '| ошибки:', A['ошибки ' + variant] || 'нет', '/', B['ошибки ' + variant] || 'нет')
}
console.log('всего', total, 'различий', diff, '| пример формы «ещё»:', (LAST['atk-hero: концентрация'] ?? '').includes('bt-moreform'))
await browser.close()
