/**
 * Сверка страницы генераторов (/tools/generators) на двух версиях кода: разметка .gen-page у каждого
 * инструмента списка, по старому адресу раздела, в поиске и с открытыми отложенными.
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
  await go('/tools/generators', 'начало')
  const ids = await page.evaluate(() => [...new Set([...document.querySelectorAll('.gen-rail a')].map((a) => a.getAttribute('href')))])
  out.links = ids.join(' ')
  for (const g of ids) await go(g, 'gen ' + g)
  await go('/tools/generators?cat=items', 'старый адрес раздела')
  await go('/tools/generators?q=' + encodeURIComponent('эльф'), 'поиск')
  await go('/tools/generators?cat=saved', 'отложенные')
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
