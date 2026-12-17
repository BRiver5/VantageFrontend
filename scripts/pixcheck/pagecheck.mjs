/**
 * Общая сверка страниц на двух версиях кода: для каждого адреса из списка — разметка `SEL` (по умолчанию
 * `#root`) после загрузки, а при CLICK=<селектор> — ещё и после щелчка по каждому такому элементу по очереди
 * (с возвратом на страницу). Подходит для статей и страниц, которые показывают данные GET без своих действий.
 *
 * В прод уходят только GET (через общий кэш, чтобы обе версии видели одни ответы); всё остальное обрывается.
 * LOGIN=1 — подставить выдуманного пользователя (/api/me/* → 404, 401 → 404, иначе страница разлогинит).
 * POST_TO=<адрес>[,<префикс>] — не-GET запросы с этим префиксом пути (по умолчанию /api/quests/) отправить на
 * локальный сервер (например, генератор без базы) вместо обрыва.
 * STORAGE=<файл JSON> — положить эти ключи в localStorage до загрузки (объекты сохраняются как JSON).
 * NOGL=1 — без WebGL и физики 3D-костей: броски идут обычным Math.random (иначе значения — от физики).
 * WAIT=<мс> — пауза перед каждым снимком (по умолчанию 700).
 * id из useId (_r_N_) не сравниваются. Щелчок по невидимому элементу ждёт не больше 3 с.
 * Math.random — с фиксированным зерном; RAND=<0..1> — всегда это число (броски не зависят от того, сколько
 * раз случайность вызвали до них). Картинки: пропорция `--ar` (ставится после загрузки) не сравнивается.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> [SEL=…] [CLICK=…] [LOGIN=1] [STORAGE=…]
 *   [POST_TO=…] node scripts/pixcheck/pagecheck.mjs <старый> <новый> /адрес1 /адрес2 …
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [OLD, NEW, ...PATHS] = process.argv.slice(2)
const SEL = process.env.SEL ?? '#root'
const CLICK = process.env.CLICK
const LOGIN = !!process.env.LOGIN
const STORAGE = process.env.STORAGE ? JSON.parse((await import('node:fs')).readFileSync(process.env.STORAGE, 'utf8')) : null
const [POST_TO, POST_PREFIX = '/api/quests/'] = (process.env.POST_TO ?? '').split(',')
const USER = {
  id: 'u-test',
  email: 'test@example.com',
  nickname: 'tester',
  display_name: 'Тестер',
  avatar_url: null,
  bio: '',
  role: 'user',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  last_login_at: null,
  preferences: {},
}
const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })
const cache = new Map()
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
})

async function run(base) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } })
  await ctx.addInitScript(`(() => {
    let s = 12345
    ${process.env.NOGL ? "const gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return String(t).startsWith('webgl') ? null : gc.call(this, t, o) }" : ''}
    Math.random = ${process.env.RAND ? `() => ${Number(process.env.RAND)}` : '() => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)'}
    ${LOGIN ? "try { localStorage.setItem('vantage-access-token', 'test-token') } catch {}" : ''}
    ${STORAGE ? `if (!sessionStorage.getItem('pc-seeded')) { sessionStorage.setItem('pc-seeded', '1'); for (const [k, v] of Object.entries(${JSON.stringify(STORAGE)})) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)) }` : ''}
  })()`)
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    // без физики 3D-кости не поднимутся (физика считает броски в воркере, мимо Math.random)
    if (process.env.NOGL && u.pathname.startsWith('/assets/ammo/')) return route.abort()
    if (!u.pathname.startsWith('/api') && !u.pathname.startsWith('/media')) return route.continue()
    if (POST_TO && req.method() === 'POST' && u.pathname.startsWith(POST_PREFIX)) {
      const r = await route.fetch({ url: POST_TO + u.pathname + u.search })
      return route.fulfill({ status: r.status(), headers: r.headers(), body: await r.body() })
    }
    if (req.method() !== 'GET' && req.method() !== 'HEAD') return route.abort()
    if (LOGIN && u.pathname === '/api/auth/me') return route.fulfill(json(USER))
    if (LOGIN && u.pathname.startsWith('/api/me/')) return route.fulfill(json({ detail: 'нет' }, 404))
    const key = u.pathname + u.search
    if (!cache.has(key)) {
      const headers = { ...req.headers() }
      delete headers.authorization
      const r = await route.fetch({ headers })
      cache.set(key, { status: r.status() === 401 ? 404 : r.status(), headers: r.headers(), body: await r.body() })
    }
    const c = cache.get(key)
    return route.fulfill({ status: c.status, headers: c.headers, body: c.body })
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const out = {}
  const snap = async (name) => {
    await page.waitForLoadState('networkidle').catch(() => {})
    await page.waitForTimeout(Number(process.env.WAIT ?? 700))
    const html = await page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => e.outerHTML).join('\n') || 'нет ' + sel, SEL)
    // id из useId — глобальный счётчик монтирования: зависит от порядка загрузки и у одной версии разный
    out[name] = html
      .replace(/ style="--ar: [^"]*"/g, '')
      .replace(/_r_[0-9a-z]+_/g, '_r_')
      .replace(/dice-canvas-\d+/g, 'dice-canvas')
  }
  // прогрев: dev-сервер при первом заходе может пересобрать зависимости и перезагрузить страницу
  await page.goto(base + PATHS[0], { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  for (const p of PATHS) {
    await page.goto(base + p, { waitUntil: 'networkidle' })
    await snap(p)
    if (!CLICK) continue
    const n = (await page.$$(CLICK)).length
    for (let i = 0; i < n; i++) {
      const el = (await page.$$(CLICK))[i]
      if (!el) break
      await el.click({ timeout: 3000 }).catch(() => {})
      await snap(`${p} щелчок ${i}`)
      if (new URL(page.url()).pathname !== p) await page.goto(base + p, { waitUntil: 'networkidle' })
    }
  }
  out['ошибки'] = errors.join('\n')
  await ctx.close()
  return out
}

const A = await run(OLD)
const B = await run(NEW)
let diff = 0
for (const k of Object.keys({ ...A, ...B })) {
  if (A[k] === B[k]) continue
  diff++
  const [x, y] = [A[k] ?? '', B[k] ?? '']
  let i = 0
  while (i < x.length && x[i] === y[i]) i++
  console.log('РАЗЛИЧИЕ', k, '…' + x.slice(Math.max(0, i - 80), i + 160), '\n   против …' + y.slice(Math.max(0, i - 80), i + 160))
}
console.log(
  'состояний',
  Object.keys(A).length,
  'различий',
  diff,
  '| длина разметки',
  Object.values(B).reduce((s, v) => s + v.length, 0),
)
console.log('ошибки старый:', A['ошибки'] || 'нет', '| новый:', B['ошибки'] || 'нет')
await browser.close()
