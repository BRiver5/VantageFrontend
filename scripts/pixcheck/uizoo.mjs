/**
 * Витрина видов контролов (план, задача 6.1): обходит страницы, снимает каждый вид каждой роли и собирает
 * docs/ui-zoo/index.html. В витрине по каждому виду отмечается «канон», «вариант» или «убрать», выбор выгружается
 * в choices.json (кнопка вверху страницы) — по нему собирается кит (6.2).
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> [CHROME=<путь>] node scripts/pixcheck/uizoo.mjs <адрес dev-сервера> [/адрес…]
 *
 * Роли и «свой класс» — как в uiaudit.mjs. Контрол без класса относится к родителю, который его оформляет.
 * Похожие виды (одинаковые вычисленные фон, рамка, скругление, срез, шрифт, цвет; размер не в счёт) витрина ставит рядом:
 * это кандидаты слиться без спора. Только GET, вход подставной (админ), анимации остановлены. Компьютер и телефон.
 * Чего на обойдённых страницах нет (окна, меню, комната) — в витрине списком «не снято», с файлом и строкой.
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { audit, ROLES } from './uiaudit.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [BASE, ...own] = process.argv.slice(2)
if (!BASE) throw new Error('адрес dev-сервера, например http://localhost:5193')
const OUT = 'docs/ui-zoo'
const ROUTES = own.length
  ? own
  : (
      '/ /classes /races /feats /backgrounds /spells /bestiary /equipment /items /termins /languages /terms /tools /tools/initiative ' +
      '/tools/encounter /tools/generators /tools/quests /tools/puzzles /feed /homebrew /favorites /dice /characters ' +
      '/characters/new /rooms /library /login /register /me /settings /demo/scene /demo/sound /__cw-preview'
    ).split(' ')
// с каталогов заходим ещё в первую карточку: там свои вкладки, кнопки и переключатели
const DEEP = [
  '/classes',
  '/races',
  '/spells',
  '/bestiary',
  '/items',
  '/equipment',
  '/backgrounds',
  '/feats',
  '/library',
  '/feed',
  '/languages',
  '/tools/generators',
]
const USER = {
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

/* ---------- что ищем: из описи ---------- */
const { roles } = audit()
const known = {} // класс -> роль (класс бывает в нескольких ролях — берём ту, где он чаще)
for (const [role, r] of Object.entries(roles)) for (const e of r.list) if (!known[e.cls] || known[e.cls].n < e.n) known[e.cls] = { role, n: e.n }
const parents = Object.fromEntries(Object.entries(roles).map(([role, r]) => [role, r.parentList.map((p) => p.owner.slice(1))]))

/* ---------- браузер ---------- */
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--mute-audio', '--disable-accelerated-2d-canvas'],
})
const cache = new Map()
async function context(phone) {
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
  await ctx.addInitScript(() => {
    localStorage.setItem('vantage-access-token', 'x')
    let s = 7
    Math.random = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648
    window.open = () => null
    window.print = () => {}
  })
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    const api = u.pathname.startsWith('/api') || u.pathname.startsWith('/media')
    // dev-прокси ведёт /api в прод: всё, кроме GET, обрываем
    if (req.method() !== 'GET' && req.method() !== 'HEAD') return route.abort()
    if (!api) return route.continue()
    if (u.pathname === '/api/auth/me') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(USER) })
    if (u.pathname.startsWith('/api/me/')) return route.fulfill({ status: 200, contentType: 'application/json', body: '{"items":[],"total":0}' })
    const key = u.pathname + u.search
    if (!cache.has(key))
      cache.set(
        key,
        route
          .fetch({ headers: { ...req.headers(), authorization: '' } })
          .then(async (r) => ({ status: r.status() === 401 ? 404 : r.status(), headers: r.headers(), body: await r.body() }))
          .catch(() => ({ status: 502, headers: {}, body: '' })),
      )
    return route.fulfill(await cache.get(key)).catch(() => {})
  })
  const page = await ctx.newPage()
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

// в странице: найти контролы, определить роль и вид, вернуть рамки и подпись стилей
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
  for (const el of document.querySelectorAll('[data-uizoo]')) el.removeAttribute('data-uizoo')
  const out = []
  const sel =
    'button, [role=button], [role=tab], [role=switch], [role=dialog], [role=alertdialog], [aria-modal=true], [role=menu], [role=listbox], input, select, textarea'
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest('[role=menu] [role=menuitem], [role=listbox] [role=option]') && el.getAttribute('role') !== 'menu') continue
    const b = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    if (b.width < 6 || b.height < 6 || cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue
    let base = roleOf(el)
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
    // подпись вида: что видно глазом
    const sig = [
      cs.backgroundColor,
      cs.backgroundImage.slice(0, 80),
      cs.borderTopWidth,
      cs.borderTopStyle,
      cs.borderTopColor,
      cs.borderTopLeftRadius,
      cs.clipPath === 'none' ? '' : 'clip',
      cs.fontFamily.split(',')[0],
      cs.fontWeight,
      cs.color,
      cs.textTransform,
      cs.boxShadow === 'none' ? '' : 'shadow',
    ].join('|')
    el.setAttribute('data-uizoo', String(out.length))
    out.push({ role, cls, sig, w: b.width, h: b.height, text: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40) })
  }
  return out
}

const shots = new Map() // role|cls -> { role, cls, sig, samples: [{ img, hover, route, phone, text }] }
fs.rmSync(`${OUT}/img`, { recursive: true, force: true })
fs.mkdirSync(`${OUT}/img`, { recursive: true })
const slug = (s) => s.replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '') || 'base'

async function visit(page, route) {
  try {
    await page.goto(BASE + route, { waitUntil: 'load', timeout: 30000 })
  } catch {
    console.log(`  ${route}: не открылась`)
    return false
  }
  await page.idle()
  // докрутить до низа: ленивые блоки
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight && y < 30000; y += 700) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 60))
    }
    window.scrollTo(0, 0)
  })
  await page.idle(4000)
  await page
    .addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' })
    .catch(() => {})
  return true
}

const sameRoute = (page, route) => new URL(page.url()).pathname === route.split('?')[0]

async function capture(page, route, phone, label = route) {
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
      const clip = {
        x: Math.max(0, box.x - pad),
        y: Math.max(0, box.y - pad),
        width: Math.min(vp.width - Math.max(0, box.x - pad), box.width + pad * 2, big ? 900 : 600),
        height: Math.min(vp.height - Math.max(0, box.y - pad), box.height + pad * 2, big ? 700 : 300),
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
        if (!sameRoute(page, route)) {
          await visit(page, route)
          break // наведение увело со страницы — дальше на этой странице не снимаем
        }
      }
      e.samples.push({ img: `img/${name}.jpg`, hover, route: label, phone, text: f.text })
      shots.set(key, e)
      fresh++
    } catch {
      /* элемент исчез или перекрыт — снимем на другой странице */
    }
  }
  console.log(`  ${phone ? 'телефон ' : ''}${label}: ${found.length} контролов, новых видов ${fresh}`)
}

// открывашки окон и меню: нажать, снять открывшееся, закрыть Esc. Запись на сервер всё равно оборвана
const OPENERS = '[aria-haspopup]:not([aria-haspopup=false]), [aria-expanded=false]'
const RISKY = /выйти|удалить|сбросить|delete|logout|закончить|покинуть/i
const popups = (page) =>
  page
    .evaluate(
      () =>
        [...document.querySelectorAll('[role=dialog], [role=alertdialog], [aria-modal=true], [role=menu], [role=listbox]')].filter(
          (el) => el.getClientRects().length,
        ).length,
    )
    .catch(() => -1)

async function openers(page, route, phone, start = 0, max = 10) {
  const list = await page
    .evaluate(
      ({ sel, risky }) => {
        const out = []
        for (const el of document.querySelectorAll(sel)) {
          const b = el.getBoundingClientRect()
          const t = (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30)
          if (b.width < 6 || b.height < 6 || new RegExp(risky, 'i').test(t) || el.closest('a[href]')) continue
          el.setAttribute('data-uizoo-open', String(out.length))
          out.push(t)
        }
        return out
      },
      { sel: OPENERS, risky: RISKY.source },
    )
    .catch(() => [])
  const before = await popups(page)
  for (let i = start; i < Math.min(list.length, max); i++) {
    const loc = page.locator(`[data-uizoo-open="${i}"]`)
    try {
      await loc.click({ timeout: 1500 })
    } catch {
      continue
    }
    await page.waitForTimeout(300)
    await page.idle(1500)
    if (sameRoute(page, route)) await capture(page, route, phone, `${route} → «${list[i] || '…'}»`)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(150)
    // не закрылось или увело со страницы — открыть страницу заново и идти дальше со следующей открывашки
    if (!sameRoute(page, route) || (await popups(page)) > before) {
      if (!(await visit(page, route))) return
      return openers(page, route, phone, i + 1, max)
    }
  }
}

for (const phone of [false, true]) {
  const { ctx, page } = await context(phone)
  const routes = [...ROUTES]
  for (let i = 0; i < routes.length; i++) {
    const route = routes[i]
    if (!(await visit(page, route))) continue
    await capture(page, route, phone)
    if (!phone) await openers(page, route, phone)
    if (!phone && !own.length && DEEP.includes(route)) {
      const href = await page
        .evaluate(
          (r) => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')).find((h) => h.startsWith(r + '/') && h.length > r.length + 1),
          route,
        )
        .catch(() => null)
      if (href && !routes.includes(href)) routes.splice(i + 1, 0, href)
    }
  }
  await ctx.close()
}
await browser.close()

/* ---------- витрина ---------- */
const sigGroups = new Map()
for (const e of shots.values()) sigGroups.set(`${e.role}|${e.sig}`, [...(sigGroups.get(`${e.role}|${e.sig}`) ?? []), e.cls])
const data = Object.entries(roles).map(([role, r]) => {
  const meta = new Map(r.list.map((e) => [e.cls, e]))
  const pmeta = new Map(r.parentList.map((p) => [p.owner, p]))
  const seen = [...shots.values()].filter((e) => e.role === role)
  const groups = new Map()
  for (const e of seen) {
    const g = sigGroups.get(`${role}|${e.sig}`)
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
    void g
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
const tpl = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'uizoo.html'), 'utf8')
fs.writeFileSync(`${OUT}/index.html`, tpl.replace('/*DATA*/null', JSON.stringify(data)).replace('/*DATE*/', new Date().toISOString().slice(0, 10)))
const total = data.reduce((s, d) => s + d.groups.reduce((t, g) => t + g.length, 0), 0)
const looks = data.reduce((s, d) => s + d.groups.length, 0)
console.log(`\nснято видов: ${total}, на глаз различных: ${looks}; не снято: ${data.reduce((s, d) => s + d.missing.length, 0)} → ${OUT}/index.html`)
