/**
 * Сверка каталогов правил (CatalogList и страницы разделов) на двух версиях кода: разметка section.catalog
 * во всех разделах и после действий — поиск, сортировка, фильтр, второй лист, таблица, раскрытие и закрытие
 * предмета (?open=) и класса (/classes/:id), перезагрузка с параметрами в адресе.
 * Ответы GET общие для обеих версий (кеш), всё, кроме GET и HEAD, блокируется (dev-прокси ведёт в прод).
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> [CHROME=<путь>] node scripts/pixcheck/catcheck.mjs <старый> <новый>
 * CATCHECK_STRIP='{"spells":["description_html"]}' — во втором прогоне вырезать эти поля из записей списков
 * раздела (?view=card): так проверяется, что клиент без них рисует то же самое (облегчение ответов сервера).
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [OLD, NEW] = process.argv.slice(2)
const cache = new Map()
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const INIT = `(() => { let s = 12345; Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648) })()`

const STRIP = process.env.CATCHECK_STRIP ? JSON.parse(process.env.CATCHECK_STRIP) : null

function stripped(path, search, body) {
  const fields = STRIP?.[path.split('/')[2]]
  if (!fields || path.split('/').length !== 3 || !search.includes('view=card')) return null
  const data = JSON.parse(body.toString())
  for (const item of data.items ?? []) for (const f of fields) delete item[f]
  return Buffer.from(JSON.stringify(data))
}

async function run(base, second = false) {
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
    const slim = second && c.status === 200 ? stripped(u.pathname, u.search, c.body) : null
    if (slim) return route.fulfill({ status: 200, contentType: 'application/json', body: slim })
    return route.fulfill({ status: c.status, headers: c.headers, body: c.body })
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const out = {}
  const snap = async (name, ms = 1200) => {
    await page.waitForLoadState('networkidle').catch(() => {})
    await page.waitForTimeout(ms)
    out[name] =
      (await page.evaluate(() => document.querySelector('section.catalog')?.outerHTML ?? 'нет каталога')) +
      '|адрес ' +
      new URL(page.url()).pathname +
      new URL(page.url()).search
  }
  const go = async (path, name) => {
    await page.goto(base + path, { waitUntil: 'networkidle' })
    await snap(name)
  }
  const click = async (sel, i = 0) => {
    const all = await page.$$(sel)
    if (all[i]) await all[i].click()
    return !!all[i]
  }
  // прогрев: dev-сервер при первом заходе может пересобрать зависимости и перезагрузить страницу
  await page.goto(base + '/spells', { waitUntil: 'networkidle' })
  await page.waitForTimeout(2000)

  for (const p of ['/classes', '/races', '/feats', '/backgrounds', '/spells', '/bestiary', '/termins', '/equipment', '/items']) await go(p, 'раздел ' + p)
  // заклинания: поиск, второй лист, таблица
  await go('/spells', 'заклинания')
  const search = await page.$('section.catalog input[type="search"], section.catalog input')
  if (search) {
    await search.fill('огненный')
    await snap('поиск огненный', 2000)
    await search.fill('')
    await snap('поиск сброшен', 2000)
  } else out.search = 'нет поиска'
  if (await click('nav.pager button[aria-label="Вперёд"]')) await snap('лист 2')
  if (await click('nav.pager button[aria-label="Назад"]')) await snap('лист 1')
  await go('/spells?sort=name', 'сортировка в адресе')
  await go('/spells?level=1', 'фильтр в адресе')
  await go('/spells?page=3', 'лист 3 в адресе')
  await go('/bestiary?q=дракон', 'бестиарий поиск в адресе')
  await go('/bestiary?page=2&sort=cr', 'бестиарий лист и сортировка')
  // таблица заклинаний (переключатель вида) и обратно
  await go('/spells', 'заклинания снова')
  const toggles = await page.$$('section.catalog [role="radiogroup"] button, section.catalog .view-toggle button')
  if (toggles.length > 1) {
    await toggles[1].click()
    await snap('таблица')
    await toggles[0].click()
    await snap('карточки')
  } else out.toggle = 'нет переключателя: ' + toggles.length
  // предметы: раскрыть первую карточку, закрыть, открыть по адресу
  await go('/items', 'предметы')
  if (await click('section.catalog .card-grid a', 0)) {
    await snap('предмет открыт', 2000)
    await page.goBack().catch(() => {})
    await snap('после назад', 2000)
  }
  // классы: открыть класс на месте и вернуться
  await go('/classes', 'классы')
  if (await click('section.catalog .card-grid a', 0)) {
    await snap('класс открыт', 2500)
    await page.goBack().catch(() => {})
    await snap('классы после назад', 2500)
  }
  // черты: группы по книгам и подгруппы, фильтр-меню
  await go('/feats', 'черты')
  await go('/equipment?sort=name', 'снаряжение сортировка')
  out.errors = errors.join('\n')
  await ctx.close()
  return out
}

const a = await run(OLD)
const b = await run(NEW, true)
let diff = 0
for (const k of Object.keys({ ...a, ...b })) {
  if (a[k] !== b[k]) {
    diff++
    const [x, y] = [a[k] ?? '', b[k] ?? '']
    let i = 0
    while (i < x.length && x[i] === y[i]) i++
    console.log('РАЗЛИЧИЕ', k, '…' + x.slice(Math.max(0, i - 80), i + 80), '\n   против …' + y.slice(Math.max(0, i - 80), i + 80))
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
