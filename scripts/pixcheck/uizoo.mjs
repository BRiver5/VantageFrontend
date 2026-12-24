/**
 * Витрина видов контролов (план, задача 6.1): обходит сайт, снимает каждый вид каждой роли и собирает
 * docs/ui-zoo/index.html. В витрине по каждому виду отмечается «канон», «вариант» или «убрать», выбор выгружается
 * в choices.json (кнопка вверху страницы) — по нему собирается кит (6.2).
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> [CHROME=<путь>] node scripts/pixcheck/uizoo.mjs <адрес dev-сервера> [/адрес…]
 *         UIZOO_ONLY=<подстрока> — только сцены, в подписи которых она есть (для отладки)
 *
 * Что обходится (сцены):
 * - адреса сайта (ROUTES) и по одному экземпляру каждого адреса с параметром (/spells/:id, /homebrew/:id/edit…):
 *   их скрипт находит сам по ссылкам на страницах;
 * - лист героя, повышение уровня, печать и карточки заклинаний — на публичных листах прода (как livecheck.mjs);
 * - комната /rooms/r1 на стенде roomstand.mjs: мастер и игрок, с боем и без (сокет поддельный);
 * - стенды частей: редактор сцены, книга заклинаний, список-каталог, шаг характеристик, ширма, живой редактор, бой.
 * На обычных страницах нажимаются открывашки меню и окон (aria-haspopup, aria-expanded). В сценах «исследовать»
 * нажимается каждая кнопка (одна кнопка с той же подписью и классом — один раз на весь обход): снимается то, что
 * открылось, Esc, и если страница изменилась — открывается заново.
 *
 * Роли и «свой класс» — как в uiaudit.mjs. Контрол без класса относится к родителю, который его оформляет.
 * Похожие виды (одинаковые фон, рамка, скругление, срез, шрифт, цвет и то же у ::before/::after; размер не в счёт)
 * витрина ставит рядом: это кандидаты слиться без спора. Только GET (dev-прокси ведёт в прод), вход подставной,
 * анимации остановлены. Чего не нашлось — в витрине списком «не снято», с файлом и строкой.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { audit, ROLES } from './uiaudit.mjs'
import { ROOM_INIT, ROOM_VARIANTS, HERO_SHEETS, roomRoute } from './roomstand.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [BASE, ...own] = process.argv.slice(2)
if (!BASE) throw new Error('адрес dev-сервера, например http://localhost:5193')
const OUT = 'docs/ui-zoo'
const ONLY = process.env.UIZOO_ONLY ?? ''
const ROUTES = own.length
  ? own
  : (
      '/ /classes /races /feats /backgrounds /spells /bestiary /equipment /items /termins /languages /terms /tools /tools/initiative ' +
      '/tools/encounter /tools/encounter/how /tools/generators /tools/quests /tools/puzzles /feed /homebrew /favorites /dice /characters ' +
      '/rooms /library /login /register /me /moderation /demo/scene /demo/sound /__cw-preview'
    ).split(' ')
// адреса с параметром: по одному экземпляру каждого, найденному по ссылкам. edit — исследовать (там формы)
const PATTERNS = [
  '/classes/:id',
  '/subclasses/:id',
  '/races/:id',
  '/subraces/:id',
  '/backgrounds/:id',
  '/feats/:id',
  '/spells/:id',
  '/equipment/:id',
  '/items/:id',
  '/bestiary/:id',
  '/tools/generators/:id',
  '/tools/quests/:id',
  '/collections/:id',
  '/homebrew/:id',
  '/homebrew/:id/map',
  '/homebrew/:id/city/:id',
  '/posts/:id',
  '/terms/:id',
  '/languages/:id',
  '/termins/:id',
  '/u/:id',
  '/books/:id',
  '/books/:id/read',
  '/settings/:id',
  '/library/:id/:id',
  '/library/:id/:id/read',
].map((p) => ({ p, re: new RegExp('^' + p.replace(/:id/g, '[^/?#]+') + '$') }))
const HB_KINDS = ['creature', 'spell', 'item', 'race', 'subclass', 'feat', 'background', 'book', 'setting', 'quest']
const H = HERO_SHEETS.c1
const HX = '/scripts/pixcheck'
const EXTRA = [
  { url: `/characters/${H}`, explore: true, phone: true },
  { url: `/characters/${HERO_SHEETS.c2}`, explore: true },
  { url: `/characters/${H}/level-up`, explore: true },
  { url: `/characters/${H}/print`, explore: true },
  { url: `/characters/${H}/spell-cards` },
  { url: '/characters/new', explore: true },
  ...HB_KINDS.map((k) => ({ url: `/homebrew/new/${k}`, explore: true })),
  ...ROOM_VARIANTS.map((v) => ({ url: '/rooms/r1', label: `комната: ${v.name}`, room: v, explore: true, phone: !v.dm })),
  { url: `${HX}/se-harness/index.html`, label: 'стенд: редактор сцены', room: ROOM_VARIANTS[0], explore: true },
  { url: `${HX}/sb-harness/index.html?tabbed=1`, label: 'стенд: книга заклинаний (вкладки)', explore: true },
  { url: `${HX}/sb-harness/index.html?prep=list`, label: 'стенд: книга заклинаний (подготовка)', explore: true },
  { url: `${HX}/dl-harness/index.html`, label: 'стенд: список-каталог', explore: true },
  { url: `${HX}/ab-harness/index.html?ed=2024&m=pointbuy`, label: 'стенд: характеристики', explore: true },
  { url: `${HX}/ro-harness/index.html?c=screen`, label: 'стенд: ширма мастера', room: ROOM_VARIANTS[0], explore: true },
  { url: `${HX}/ro-harness/index.html?c=live`, label: 'стенд: живой редактор', room: ROOM_VARIANTS[0], explore: true },
  { url: `${HX}/ro-harness/index.html?c=battle`, label: 'стенд: сцена боя', room: ROOM_VARIANTS[1], explore: true },
  { url: `${HX}/ro-harness/index.html?c=spell&v=fireball`, label: 'стенд: сотворение', room: ROOM_VARIANTS[1], explore: true },
  { url: `${HX}/at-harness/index.html?v=atk-hero`, label: 'стенд: карточка действия', room: ROOM_VARIANTS[1], explore: true },
]
const ADMIN = {
  id: 'u-test',
  email: 'test@example.com',
  nickname: 'tester',
  display_name: 'Тестер',
  avatar_url: null,
  bio: '',
  role: 'admin',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  last_login_at: null,
  preferences: {},
}
const HOVER = new Set(['button', 'icon', 'close', 'tab', 'toggle'])
const PER_KEY = 2 // снимков одного вида: с разных страниц
const EXPLORE_MAX = 120 // нажатий на одну сцену, со вторым уровнем
const OPENERS_MAX = 10
const RISKY = /выйти|удалить|сбросить|delete|logout|покинуть|закрыть комнату|завершить кампанию/i

/* ---------- что ищем: из описи ---------- */
const { roles } = audit()
const known = {} // класс -> роль (класс бывает в нескольких ролях — берём ту, где он чаще)
for (const [role, r] of Object.entries(roles)) for (const e of r.list) if (!known[e.cls] || known[e.cls].n < e.n) known[e.cls] = { role, n: e.n }
const parents = Object.fromEntries(Object.entries(roles).map(([role, r]) => [role, r.parentList.map((p) => p.owner.slice(1))]))

/* ---------- браузер ---------- */
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--mute-audio', '--disable-accelerated-2d-canvas', '--use-angle=metal'],
})
const cache = new Map()
const prod = (route, req, key) => {
  if (!cache.has(key))
    cache.set(
      key,
      route
        .fetch({ url: BASE + key, headers: { ...req.headers(), authorization: '' } })
        .then(async (r) => ({ status: r.status() === 401 ? 404 : r.status(), headers: r.headers(), body: await r.body() }))
        .catch(() => ({ status: 502, headers: {}, body: '' })),
    )
  return cache.get(key)
}

// room — вариант стенда комнаты (свой вход и ответы /api/rooms), иначе — админ на данных прода
async function context(phone, room) {
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
  await ctx.addInitScript(ROOM_INIT)
  await ctx.addInitScript(() => {
    let s = 7
    Math.random = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648
    window.open = () => null
    window.print = () => {}
  })
  const variant = room ?? { dm: true, battle: false }
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    const api = u.pathname.startsWith('/api') || u.pathname.startsWith('/media')
    // dev-прокси ведёт /api в прод: всё, кроме GET, обрываем
    if (req.method() !== 'GET' && req.method() !== 'HEAD') return route.abort()
    if (!api) return route.continue()
    if (u.pathname === '/api/auth/me' && !room) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ADMIN) })
    const r = roomRoute(u, variant)
    if (r && !r.fetch) return route.fulfill(r)
    return route.fulfill(await prod(route, req, r?.fetch ?? u.pathname + u.search)).catch(() => {})
  })
  const page = await ctx.newPage()
  page.on('dialog', (d) => d.dismiss().catch(() => {}))
  page.on('filechooser', () => {})
  let flying = 0
  page.on('request', () => flying++)
  page.on('requestfinished', () => flying--)
  page.on('requestfailed', () => flying--)
  page.idle = async (max = 12000) => {
    const end = Date.now() + max
    let quiet = 0
    while (Date.now() < end && quiet < 4) {
      await page.waitForTimeout(200)
      quiet = flying <= 0 ? quiet + 1 : 0
    }
  }
  return { ctx, page }
}

// в странице: найти контролы, определить роль и вид, вернуть подпись стилей
function collect({ known, parents }) {
  const own = (el) => [...el.classList].find((c) => /^[a-z][\w-]*$/i.test(c) && !/^(is|has)-/.test(c)) ?? null
  const textTypes = new Set(['text', 'number', 'search', 'email', 'password', 'url', 'tel', ''])
  const roleOf = (el) => {
    const tag = el.tagName.toLowerCase()
    const r = el.getAttribute('role')
    const type = (el.getAttribute('type') ?? '').toLowerCase()
    if (r === 'dialog' || r === 'alertdialog' || el.getAttribute('aria-modal') === 'true') return 'dialog'
    if (r === 'menu' || r === 'listbox') return 'menu'
    if (tag === 'select') return 'select'
    if (tag === 'textarea') return 'textarea'
    if (tag === 'input') return type === 'checkbox' || type === 'radio' ? 'check' : type === 'range' ? 'range' : textTypes.has(type) ? 'field' : null
    if (tag === 'button' || r === 'button' || r === 'tab' || r === 'switch') return r === 'tab' ? 'tab' : 'button'
    return null
  }
  const look = (cs) => [
    cs.backgroundColor,
    cs.backgroundImage.slice(0, 60),
    cs.borderTopWidth,
    cs.borderTopStyle,
    cs.borderTopColor,
    cs.borderTopLeftRadius,
    cs.clipPath === 'none' ? '' : cs.clipPath.slice(0, 40),
    cs.boxShadow === 'none' ? '' : 'shadow',
  ]
  for (const el of document.querySelectorAll('[data-uizoo]')) el.removeAttribute('data-uizoo')
  const out = []
  const sel =
    'button, [role=button], [role=tab], [role=switch], [role=dialog], [role=alertdialog], [aria-modal=true], [role=menu], [role=listbox], input, select, textarea'
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest('[role=menu] [role=menuitem], [role=listbox] [role=option]') && el.getAttribute('role') !== 'menu') continue
    const b = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    if (b.width < 6 || b.height < 6 || cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue
    const base = roleOf(el)
    if (!base) continue
    let cls = own(el)
    let role = cls && known[cls] ? known[cls].role : null
    if (role === 'content') continue
    if (!cls || !role) {
      // нет своего класса (или класс не из описи): вид задаёт родитель
      const list = parents[base] ?? []
      let p = el.parentElement
      let owner = null
      while (p && !owner) {
        owner = [...p.classList].find((c) => list.includes(c)) ?? null
        p = p.parentElement
      }
      if (cls && !owner) continue // свой класс, но не контрол по описи (содержимое, строка)
      role = base
      cls = owner ? `.${owner}` : '(база)'
    }
    // подпись вида: что видно глазом, вместе с ::before/::after (шестигранники рисуются там)
    const pseudo = ['::before', '::after'].flatMap((ps) => {
      const p = getComputedStyle(el, ps)
      return p.content === 'none' || p.content === 'normal' ? [''] : look(p)
    })
    const sig = [...look(cs), cs.fontFamily.split(',')[0], cs.fontWeight, cs.color, cs.textTransform, ...pseudo].join('|')
    el.setAttribute('data-uizoo', String(out.length))
    out.push({ role, cls, sig, text: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40) })
  }
  return out
}

const shots = new Map() // role|cls -> { role, cls, sig, samples: [{ img, hover, route, phone, text }] }
fs.rmSync(`${OUT}/img`, { recursive: true, force: true })
fs.mkdirSync(`${OUT}/img`, { recursive: true })
const slug = (s) => s.replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '') || 'base'
const sameRoute = (page, url) => new URL(page.url()).pathname === url.split('?')[0]

async function visit(page, url) {
  try {
    await page.goto(BASE + url, { waitUntil: 'load', timeout: 30000 })
  } catch {
    console.log(`  ${url}: не открылась`)
    return false
  }
  await page.idle()
  // докрутить до низа: ленивые блоки
  await page
    .evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight && y < 30000; y += 700) {
        window.scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 50))
      }
      window.scrollTo(0, 0)
    })
    .catch(() => {})
  await page.idle(4000)
  await page
    // предложение тура всплывает по таймеру и перекрывает нижние кнопки
    .addStyleTag({
      content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}.tour-toast{display:none!important}',
    })
    .catch(() => {})
  return true
}

async function capture(page, scene, phone, label = scene.label) {
  const found = await page.evaluate(collect, { known, parents }).catch(() => [])
  let fresh = 0
  for (let i = 0; i < found.length; i++) {
    const f = found[i]
    const key = `${f.role}|${f.cls}`
    const e = shots.get(key) ?? { role: f.role, cls: f.cls, sig: f.sig, samples: [] }
    if (e.samples.length >= PER_KEY || e.samples.some((s) => s.route === label)) continue
    const loc = page.locator(`[data-uizoo="${i}"]`)
    const name = `${slug(f.role)}/${slug(f.cls)}-${e.samples.length}${phone ? '-m' : ''}`
    fs.mkdirSync(`${OUT}/img/${slug(f.role)}`, { recursive: true })
    const big = f.role === 'dialog' || f.role === 'menu'
    try {
      await loc.scrollIntoViewIfNeeded({ timeout: 1500 })
      const box = await loc.boundingBox()
      if (!box) continue
      const pad = big ? 0 : 10
      const vp = page.viewportSize()
      const x = Math.max(0, box.x - pad)
      const y = Math.max(0, box.y - pad)
      const clip = {
        x,
        y,
        width: Math.min(vp.width - x, box.width + pad * 2, big ? 900 : 600),
        height: Math.min(vp.height - y, box.height + pad * 2, big ? 700 : 300),
      }
      if (clip.width < 4 || clip.height < 4) continue
      await page.mouse.move(0, 0)
      await page.screenshot({ path: `${OUT}/img/${name}.jpg`, clip, type: 'jpeg', quality: 82 })
      let hover = null
      if (HOVER.has(f.role) && !phone) {
        await loc.hover({ timeout: 1000, force: true })
        await page.waitForTimeout(60)
        await page.screenshot({ path: `${OUT}/img/${name}-h.jpg`, clip, type: 'jpeg', quality: 82 })
        hover = `img/${name}-h.jpg`
        await page.mouse.move(0, 0)
        if (!sameRoute(page, scene.url)) {
          await visit(page, scene.url)
          break // наведение увело со страницы — дальше на этой странице не снимаем
        }
      }
      e.samples.push({ img: `img/${name}.jpg`, hover, route: label, phone, text: f.text })
      shots.set(key, e)
      fresh++
    } catch {
      /* элемент исчез или перекрыт — снимем в другом месте */
    }
  }
  if (fresh || label === scene.label) console.log(`  ${phone ? 'телефон ' : ''}${label}: ${found.length} контролов, новых видов ${fresh}`)
  return fresh
}

const popups = (page) =>
  page
    .evaluate(
      () =>
        [...document.querySelectorAll('[role=dialog], [role=alertdialog], [aria-modal=true], [role=menu], [role=listbox]')].filter(
          (el) => el.getClientRects().length,
        ).length,
    )
    .catch(() => -1)
// отпечаток состояния: адрес, открытые окна и меню, число кнопок
const print = async (page) => `${page.url()}|${await popups(page)}|${await page.evaluate(() => document.querySelectorAll('button').length).catch(() => -1)}`

// пометить, что нажимать: открывашки (aria-haspopup / aria-expanded) или все кнопки
function mark({ all, risky }) {
  for (const el of document.querySelectorAll('[data-uizoo-x]')) el.removeAttribute('data-uizoo-x')
  const sel = all ? 'button, [role=button], [role=tab], [role=switch], summary' : '[aria-haspopup]:not([aria-haspopup=false]), [aria-expanded=false]'
  const out = []
  for (const el of document.querySelectorAll(sel)) {
    const b = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    if (b.width < 6 || b.height < 6 || cs.visibility === 'hidden' || el.disabled || el.closest('a[href]')) continue
    const t = (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30)
    if (new RegExp(risky, 'i').test(t)) continue
    const cls = [...el.classList].find((c) => !/^(is|has)-/.test(c)) ?? el.parentElement?.className?.toString().split(' ')[0] ?? ''
    el.setAttribute('data-uizoo-x', String(out.length))
    out.push({ t, key: `${cls}|${t.replace(/\d+/g, '#')}` })
  }
  return out
}

const pressed = new Set() // кнопка (класс и подпись) нажимается один раз за весь обход
const DEPTH = 2 // кнопки внутри открывшегося (панель, окно) — тоже нажимаются

async function clickKey(page, key, all) {
  const list = await page.evaluate(mark, { all, risky: RISKY.source }).catch(() => [])
  const i = list.findIndex((x) => x.key === key)
  if (i < 0) return null
  try {
    await page.locator(`[data-uizoo-x="${i}"]`).click({ timeout: 1500 })
  } catch {
    return null
  }
  await page.waitForTimeout(300)
  await page.idle(1500)
  return list[i]
}

// открыть страницу и пройти путь нажатий заново
async function reopen(page, scene, all, trail) {
  if (!(await visit(page, scene.url))) return false
  for (const key of trail) if (!(await clickKey(page, key, all))) return false
  return true
}

// all=false — только открывашки (aria-haspopup, aria-expanded); all=true — каждая кнопка, на DEPTH уровней вглубь
async function press(page, scene, phone, all, trail = [], left = { n: all ? EXPLORE_MAX : OPENERS_MAX }) {
  const keys = (await page.evaluate(mark, { all, risky: RISKY.source }).catch(() => [])).map((x) => x.key)
  const base = await print(page)
  const names = trail.map((k) => k.split('|').slice(1).join('|'))
  for (const key of keys) {
    if (left.n <= 0) return
    const k = `${all ? 'x' : 'o'}|${key}`
    if (pressed.has(k)) continue
    pressed.add(k)
    left.n--
    const hit = await clickKey(page, key, all)
    if (!hit) continue
    const label = `${scene.label} → ${[...names, hit.t || '…'].map((t) => `«${t}»`).join(' → ')}`
    if (sameRoute(page, scene.url)) await capture(page, scene, phone, label)
    const changed = (await print(page)) !== base
    if (changed && all && sameRoute(page, scene.url) && trail.length + 1 < DEPTH) await press(page, scene, phone, all, [...trail, key], left)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(150)
    // не вернулось к исходному — открыть заново тем же путём
    if ((await print(page)) !== base && !(await reopen(page, scene, all, trail))) return
  }
}

async function discover(page, queue, taken) {
  const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'))).catch(() => [])
  for (const h of hrefs) {
    if (!h?.startsWith('/')) continue
    const clean = h.split(/[?#]/)[0]
    const pat = PATTERNS.find((p) => p.re.test(clean))
    if (!pat || taken.has(pat.p)) continue
    taken.add(pat.p)
    queue.push({ url: clean, label: clean })
    if (pat.p === '/homebrew/:id') queue.push({ url: `${clean}/edit`, label: `${clean}/edit`, explore: true })
  }
}

async function run(phone) {
  const queue = [...ROUTES.map((url) => ({ url })), ...EXTRA].filter((s) => !phone || s.phone || ROUTES.includes(s.url))
  const taken = new Set()
  const ctxs = new Map()
  for (let i = 0; i < queue.length; i++) {
    const scene = queue[i]
    scene.label ??= scene.url
    if (ONLY && !scene.label.includes(ONLY)) continue
    const key = scene.room?.name ?? 'admin'
    if (!ctxs.has(key)) ctxs.set(key, await context(phone, scene.room))
    const { page } = ctxs.get(key)
    if (!(await visit(page, scene.url))) continue
    await capture(page, scene, phone)
    if (!phone && !own.length) await discover(page, queue, taken)
    if (!phone) await press(page, scene, phone, false)
    if (!phone && scene.explore) {
      if (!sameRoute(page, scene.url) && !(await visit(page, scene.url))) continue
      await press(page, scene, phone, true)
    }
  }
  for (const { ctx } of ctxs.values()) await ctx.close()
}
await run(false)
await run(true)
await browser.close()

/* ---------- витрина ---------- */
const data = Object.entries(roles).map(([role, r]) => {
  const meta = new Map(r.list.map((e) => [e.cls, e]))
  const pmeta = new Map(r.parentList.map((p) => [p.owner, p]))
  const seen = [...shots.values()].filter((e) => e.role === role)
  const groups = new Map()
  for (const e of seen) {
    const m = meta.get(e.cls)
    const p = pmeta.get(e.cls)
    const item = {
      cls: e.cls,
      n: m?.n ?? null,
      files: m?.files.length ?? p?.files.length ?? null,
      at: m?.at ?? p?.files[0] ?? null,
      via: e.cls.startsWith('.') ? 'родитель' : e.cls === '(база)' ? 'база' : 'класс',
      samples: e.samples,
    }
    groups.set(e.sig, [...(groups.get(e.sig) ?? []), item])
  }
  const groupList = [...groups.values()].map((items) => items.sort((a, b) => (b.n ?? 0) - (a.n ?? 0)))
  groupList.sort((a, b) => b.reduce((s, i) => s + (i.n ?? 1), 0) - a.reduce((s, i) => s + (i.n ?? 1), 0))
  const shotCls = new Set(seen.map((e) => e.cls))
  const missing = r.list
    .filter((e) => !shotCls.has(e.cls) && !e.cls.startsWith('('))
    .map((e) => ({ cls: e.cls, n: e.n, at: e.at }))
    .concat(r.parentList.filter((p) => !shotCls.has(p.owner)).map((p) => ({ cls: p.owner, n: null, at: p.files[0] })))
  return { role, title: ROLES[role], variants: r.variants, groups: groupList, missing }
})
fs.writeFileSync(`${OUT}/data.json`, JSON.stringify(data, null, 1))
const tpl = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'uizoo.html'), 'utf8')
fs.writeFileSync(`${OUT}/index.html`, tpl.replace('/*DATA*/null', JSON.stringify(data)).replace('/*DATE*/', new Date().toISOString().slice(0, 10)))
const total = data.reduce((s, d) => s + d.groups.reduce((t, g) => t + g.length, 0), 0)
const looks = data.reduce((s, d) => s + d.groups.length, 0)
const inCode = data.reduce((s, d) => s + d.variants, 0)
console.log(
  `\nснято видов: ${total} из ${inCode}, на глаз различных: ${looks}; не снято: ${data.reduce((s, d) => s + d.missing.length, 0)} → ${OUT}/index.html`,
)
for (const d of data) console.log(`  ${d.title}: в коде ${d.variants}, снято ${d.groups.reduce((t, g) => t + g.length, 0)}, на глаз ${d.groups.length}`)
