/**
 * Сверка страницы генераторов (/tools/generators) на двух версиях кода: разметка .gen-page на главной,
 * в категориях, поиске, на страницах генераторов и готовых наборов, в открытом верхнем меню.
 * Ответы GET общие для обеих версий (кеш), всё, кроме GET и HEAD, блокируется (dev-прокси ведёт в прод);
 * Math.random — с фиксированным зерном. Броски идут POST, поэтому они заблокированы в обеих версиях одинаково.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> [CHROME=<путь>] node scripts/pixcheck/gencheck.mjs <старый> <новый>
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [OLD, NEW] = process.argv.slice(2)
const cache = new Map()
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const INIT = `(() => { let s = 12345; Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648) })()`
async function run(base) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  await ctx.addInitScript(INIT)
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const m = req.method()
    if (m !== 'GET' && m !== 'HEAD') return route.abort()
    const u = new URL(req.url())
    if (!u.pathname.startsWith('/api') && !u.pathname.startsWith('/media')) return route.continue()
    const key = u.pathname + u.search
    if (!cache.has(key)) {
      const r = await route.fetch()
      cache.set(key, { status: r.status(), headers: r.headers(), body: await r.body() })
    }
    const c = cache.get(key)
    return route.fulfill({ status: c.status, headers: c.headers, body: c.body })
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const out = {}
  const snap = async (name) => {
    await page.waitForTimeout(700)
    out[name] = await page.evaluate(() => document.querySelector('.gen-page')?.outerHTML ?? 'нет страницы')
  }
  const go = async (path, name) => {
    await page.goto(base + path, { waitUntil: 'networkidle' })
    await snap(name)
  }
  await go('/tools/generators', 'hub')
  const ids = await page.evaluate(() => [...document.querySelectorAll('a[href^="/tools/generators/"]')].map((a) => a.getAttribute('href')).slice(0, 400))
  const cats = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href*="cat="]')].map((a) => a.getAttribute('href')))].slice(0, 30))
  out.links = ids.join(' ') + ' | ' + cats.join(' ')
  for (const c of cats.slice(0, 8)) await go(c, 'cat ' + c)
  await go('/tools/generators?q=' + encodeURIComponent('эльф'), 'search')
  await go('/tools/generators?cat=favs', 'favs')
  const gens = [...new Set(ids)].filter((h) => !/\?/.test(h)).slice(0, 12)
  for (const g of gens) await go(g, 'gen ' + g)
  for (const s of ['npc', 'tavern', 'shop', 'settlement', 'gang', 'hook']) await go('/tools/generators/' + s, 'set ' + s)
  await go('/tools/generators', 'hub2')
  const btns = await page.$$('.gen-page nav button')
  for (let i = 0; i < Math.min(btns.length, 6); i++) {
    try {
      await btns[i].click()
      await snap('nav ' + i)
    } catch {
      out['nav ' + i] = 'click fail'
    }
  }
  out.errors = errors.join('\n')
  await ctx.close()
  return out
}
const a = await run(OLD)
const b = await run(NEW)
let diff = 0
for (const k of Object.keys({ ...a, ...b })) {
  if (a[k] !== b[k]) {
    diff++
    console.log('РАЗЛИЧИЕ', k, (a[k] ?? '').length, (b[k] ?? '').length)
  }
}
console.log('состояний', Object.keys(a).length, 'различий', diff)
console.log('ошибки старый:', a.errors ? a.errors.slice(0, 300) : 'нет', '| новый:', b.errors ? b.errors.slice(0, 300) : 'нет')
console.log(
  'длины разметки:',
  Object.entries(b)
    .map(([k, v]) => k.slice(0, 30) + '=' + v.length)
    .join(', '),
)
await browser.close()
