/**
 * Сверка страницы сложности боя (/tools/encounter) на двух версиях кода: разметка .en-page после действий —
 * редакции правил, счётчики партии, новая группа, поиск и добавление монстров (×1 и ×3), счётчики противников,
 * расход ресурсов в прогнозе, удаление строк, перезагрузка (состояние из localStorage).
 * Ответы GET общие для обеих версий (кеш), всё, кроме GET и HEAD, блокируется (dev-прокси ведёт в прод);
 * Math.random — с фиксированным зерном, без входа.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> [CHROME=<путь>] node scripts/pixcheck/enccheck.mjs <старый> <новый>
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [OLD, NEW] = process.argv.slice(2)
const cache = new Map()
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const INIT = `(() => { let s = 12345; Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648) })()`

async function run(base) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } })
  await ctx.addInitScript(INIT)
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    if (!u.pathname.startsWith('/api') && !u.pathname.startsWith('/media')) return route.continue()
    if (req.method() !== 'GET' && req.method() !== 'HEAD') return route.abort()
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
  const snap = async (name, ms = 500) => {
    await page.waitForTimeout(ms)
    out[name] = await page.evaluate(() => document.querySelector('.en-page')?.outerHTML ?? 'нет страницы')
  }
  const click = async (sel, i = 0) => {
    const all = await page.$$(sel)
    if (all[i]) await all[i].click()
    return !!all[i]
  }
  // прогрев: dev-сервер при первом заходе может пересобрать зависимости и перезагрузить страницу
  await page.goto(base + '/tools/encounter', { waitUntil: 'networkidle' })
  await page.waitForTimeout(2000)
  await page.goto(base + '/tools/encounter', { waitUntil: 'networkidle' })
  await snap('старт', 1000)
  const eds = await page.$$('.en-bar [role="radiogroup"] button')
  for (let i = 0; i < eds.length; i++) {
    await eds[i].click()
    await snap('редакция ' + i)
  }
  // партия: счётчики первой группы, новая группа
  const party = '.en-col[aria-label="Партия"]'
  for (let i = 0; i < 3; i++) await click(`${party} .it-stepper button[aria-label="Больше"]`, 1)
  await click(`${party} .it-stepper button[aria-label="Меньше"]`, 0)
  await snap('партия счётчики')
  await click(`${party} .en-col-add .it-btn`, 0)
  await snap('новая группа')
  // противники: поиск и добавление
  const search = await page.$('input[aria-label="Поиск существ"]')
  if (search) {
    await search.fill('гоблин')
    await page.waitForTimeout(1500)
    await snap('поиск гоблин', 300)
    await click('.it-pane .it-results .it-result', 0)
    await snap('добавлен 1', 1500)
    await click('.it-opts .it-stepper button[aria-label="Больше"]', 0)
    await click('.it-opts .it-stepper button[aria-label="Больше"]', 0)
    await search.fill('огр')
    await page.waitForTimeout(1500)
    await click('.it-pane .it-results .it-result', 0)
    await snap('добавлен огр ×3', 1500)
  } else out.search = 'нет поиска'
  // счётчики противников и расход ресурсов
  const foes = '.en-col[aria-label="Противники"]'
  await click(`${foes} .it-stepper button[aria-label="Больше"]`, 0)
  await click(`${foes} .it-stepper button[aria-label="Меньше"]`, 1)
  await snap('противники счётчики', 1500)
  const spend = await page.$$('.en-forecast button')
  for (let i = 0; i < spend.length; i++) {
    await spend[i].click()
    await snap('прогноз кнопка ' + i, 1500)
  }
  // перезагрузка: состояние из localStorage
  await page.reload({ waitUntil: 'networkidle' })
  await snap('после перезагрузки', 2000)
  // удаление строк
  await click(`${foes} .en-row-x`, 0)
  await snap('убран противник', 1000)
  await click(`${party} .en-row-x`, 1)
  await snap('убрана группа', 1000)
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
    const [x, y] = [a[k] ?? '', b[k] ?? '']
    let i = 0
    while (i < x.length && x[i] === y[i]) i++
    console.log('РАЗЛИЧИЕ', k, '…' + x.slice(Math.max(0, i - 60), i + 80), '\n   против …' + y.slice(Math.max(0, i - 60), i + 80))
  }
}
console.log('состояний', Object.keys(a).length, 'различий', diff)
console.log('ошибки старый:', a.errors || 'нет', '| новый:', b.errors || 'нет')
console.log(
  'длины разметки:',
  Object.entries(b)
    .map(([k, v]) => k + '=' + v.length)
    .join(', '),
)
await browser.close()
