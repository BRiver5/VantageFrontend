/**
 * Вычисленные стили страниц старой и новой версии: каждый видимый элемент и его ::before/::after.
 * Для правок CSS, где разметка не меняется. Только GET, анимации остановлены, вход — подставной.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> [CHROME=<путь>] [PHONE=1] node scripts/pixcheck/stylecheck.mjs <старый> <новый> [/адрес…]
 */
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [OLD, NEW, ...own] = process.argv.slice(2)
const ROUTES = own.length
  ? own
  : (
      '/ /classes /races /feats /backgrounds /spells /bestiary /equipment /items /termins /languages /terms /tools /tools/initiative ' +
      '/tools/encounter /tools/encounter/how /tools/generators /tools/quests /tools/puzzles /feed /homebrew /favorites /dice /characters ' +
      '/characters/new /rooms /library /login /register /me /demo/scene /demo/sound /__cw-preview'
    ).split(' ')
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
const PROPS =
  'color background-color background-image border-top-color border-right-color border-bottom-color border-left-color border-top-width border-top-left-radius ' +
  'box-shadow text-shadow filter backdrop-filter fill stroke outline-color outline-width opacity clip-path mask-image font-size font-family font-weight line-height ' +
  'letter-spacing width height padding-top padding-left margin-top margin-left display position z-index transform caret-color accent-color text-decoration-color'

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--mute-audio'],
})
const cache = new Map()
async function open(base) {
  const ctx = await browser.newContext({
    viewport: process.env.PHONE ? { width: 390, height: 844 } : { width: 1400, height: 900 },
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
  await ctx.addInitScript(() => {
    localStorage.setItem('vantage-access-token', 'x')
    let s = 7
    Math.random = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648
  })
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    const api = u.pathname.startsWith('/api') || u.pathname.startsWith('/media')
    if (!api) return u.hostname === 'localhost' || req.method() === 'GET' ? route.continue() : route.abort()
    if (req.method() !== 'GET') return route.abort()
    if (u.pathname === '/api/auth/me') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(USER) })
    // подставной вход на проде не работает: свои списки пусты, а 401 разлогинил бы страницу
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
  return { page, ctx }
}
const dump = (props) => {
  const out = []
  const names = props.split(' ')
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('canvas, script, style, noscript') && el.tagName !== 'CANVAS') continue
    for (const pseudo of ['', '::before', '::after']) {
      const cs = getComputedStyle(el, pseudo || null)
      if (pseudo && (cs.content === 'none' || cs.content === 'normal')) continue
      if (cs.display === 'none') continue
      out.push([
        `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}${pseudo}`,
        names
          .map((n) => cs.getPropertyValue(n))
          .join('|')
          .replaceAll(location.origin, '')
          .replace(/(\d+\.\d\d)\d+/g, (v) => String(Math.round(v * 10) / 10)),
      ])
    }
  }
  return out
}
const [a, b] = await Promise.all([open(OLD), open(NEW)])
let diff = 0
let total = 0
for (const path of ROUTES) {
  const take = async ({ page }, base) => {
    await page.goto(base + path, { waitUntil: 'load', timeout: 60000 })
    let last = -1
    for (let i = 0; i < 24; i++) {
      await page.waitForTimeout(350)
      const n = await page.evaluate(() => document.querySelectorAll('*').length + document.body.innerText.length)
      if (n === last && i > 3) break
      last = n
    }
    await page.evaluate(() => document.getAnimations().forEach((x) => (x.effect?.getTiming().iterations === Infinity ? x.cancel() : x.finish())))
    return page.evaluate(dump, PROPS)
  }
  const [x, y] = await Promise.all([take(a, OLD), take(b, NEW)])
  total += x.length
  let here = 0
  if (x.length !== y.length) here = 1
  else
    for (let i = 0; i < x.length; i++)
      if (x[i][0] !== y[i][0] || x[i][1] !== y[i][1]) {
        if (here++ < 3) {
          const [p, q] = [x[i][1].split('|'), y[i][1].split('|')]
          const k = p.findIndex((v, j) => v !== q[j])
          console.log(`  ${x[i][0].slice(0, 90)}  ${PROPS.split(' ')[k]}: ${p[k]?.slice(0, 120)} → ${q[k]?.slice(0, 120)}`)
        }
      }
  if (here) diff++
  console.log(
    `${here ? 'РАЗЛИЧИЕ' : 'одинаково'} ${path}: элементов ${x.length}${x.length === y.length ? '' : ` / ${y.length}`}${here ? `, отличий ${here}` : ''}`,
  )
}
console.log(`страниц ${ROUTES.length}, элементов ${total}, с различиями ${diff}`)
await browser.close()
process.exit(diff ? 1 : 0)
