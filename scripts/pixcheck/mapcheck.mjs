/**
 * Сверка редактора карты мира (/homebrew/:id/map) на двух версиях кода: разметка .wm-page и снимок
 * сцены (WebGL-рельеф, значки, векторы) после действий: случайный мир, мазки всеми инструментами,
 * правая кнопка (стирание), пробел + перетаскивание, колесо, клавиши ([ ] E 0 + - Esc Delete),
 * отмена и повтор, выбор подписи и правка текста, стиль «Пергамент», Ctrl+S.
 *
 * Вход и мир подставляются локально (выдуманный пользователь и пустой мир с одной статьёй): в прод
 * уходят только GET, всё остальное блокируется — сохранение заканчивается ошибкой в обеих версиях одинаково.
 * Math.random — с фиксированным зерном.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> [CHROME=<путь>] node scripts/pixcheck/mapcheck.mjs <старый> <новый>
 * DUMP=<папка> — сохранить снимки сцены нового сервера.
 */
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [OLD, NEW] = process.argv.slice(2)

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
const WORLD = {
  id: 'w-test',
  kind: 'setting',
  name: 'Тестовый мир',
  visibility: 'private',
  owner_id: 'u-test',
  owner_name: 'Тестер',
  is_mine: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  data: {
    name: 'Тестовый мир',
    pages: [{ id: 'p1', title: 'Столица', body: '', tags: [], category: 'place', parent_id: null }],
    map: null,
  },
}
const json = (body) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
const cache = new Map()
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const INIT = `(() => {
  let s = 12345
  Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
  try { localStorage.setItem('vantage-access-token', 'test-token') } catch {}
})()`

async function run(base, dump) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 })
  await ctx.addInitScript(INIT)
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    if (!u.pathname.startsWith('/api') && !u.pathname.startsWith('/media')) return route.continue()
    if (req.method() !== 'GET' && req.method() !== 'HEAD') return route.abort()
    if (u.pathname === '/api/auth/me') return route.fulfill(json(USER))
    if (u.pathname === '/api/homebrew/w-test') return route.fulfill(json(WORLD))
    // свои коллекции и избранное — у выдуманного пользователя их нет (без токена прод ответил бы 401 и разлогинил)
    if (u.pathname.startsWith('/api/me/')) return route.fulfill({ status: 404, contentType: 'application/json', body: '{"detail":"нет"}' })
    const key = u.pathname + u.search
    if (!cache.has(key)) {
      const headers = { ...req.headers() }
      delete headers.authorization
      const r = await route.fetch({ headers })
      // 401 разлогинил бы выдуманного пользователя — такие ответы превращаем в 404
      cache.set(key, { status: r.status() === 401 ? 404 : r.status(), headers: r.headers(), body: await r.body() })
    }
    const c = cache.get(key)
    return route.fulfill({ status: c.status, headers: c.headers, body: c.body })
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const out = {}
  const shots = {}
  let n = 0
  const snap = async (name, ms = 600) => {
    await page.waitForTimeout(ms)
    const html = await page.evaluate(() => document.querySelector('.wm-page')?.outerHTML ?? 'нет страницы')
    const stage = await page.$('.wm-stage')
    // перерисовка идёт кадрами (значки — не чаще раза в 90 мс): ждём, пока два снимка подряд совпадут
    let png = stage ? await stage.screenshot() : Buffer.from('')
    for (let i = 0; stage && i < 8; i++) {
      await page.waitForTimeout(400)
      const next = await stage.screenshot()
      if (next.equals(png)) break
      png = next
    }
    if (dump) fs.writeFileSync(`${dump}/${String(n++).padStart(2, '0')}-${name.replace(/[^\wа-я]+/gi, '_')}.png`, png)
    const canv = await page.evaluate(() =>
      [...document.querySelectorAll('.wm-world canvas')]
        .slice(1)
        .map((c) => c.toDataURL())
        .join('|'),
    )
    const h = (x) => createHash('sha256').update(x).digest('hex').slice(0, 12)
    out[name] = html + '|2d ' + h(canv)
    shots[name] = png
  }
  const box = async () => (await page.$('.wm-stage')).boundingBox()
  const stroke = async (pts, button = 'left') => {
    const b = await box()
    await page.mouse.move(b.x + pts[0][0], b.y + pts[0][1])
    await page.mouse.down({ button })
    for (const [x, y] of pts.slice(1)) await page.mouse.move(b.x + x, b.y + y, { steps: 6 })
    await page.mouse.up({ button })
  }
  const toolBtns = async () => page.$$('.wm-tools .wm-tool-group:not(.wm-tool-end) button')

  // прогрев: dev-сервер при первом заходе может пересобрать зависимости и перезагрузить страницу
  await page.goto(base + '/homebrew/w-test/map', { waitUntil: 'networkidle' })
  await page.waitForTimeout(3000)
  await page.goto(base + '/homebrew/w-test/map', { waitUntil: 'networkidle' })
  await page.waitForSelector('.wm-stage', { timeout: 20000 })
  await snap('старт', 1500)
  // случайный мир из вступления
  const preset = await page.$('.wm-intro .wm-presets button')
  if (preset) await preset.click()
  await snap('случайный мир', 1200)
  // все инструменты по очереди: мазок по сцене
  const count = (await toolBtns()).length
  for (let i = 0; i < count; i++) {
    await (await toolBtns())[i].click()
    await snap('инструмент ' + i, 200)
    const k = 120 + i * 25
    await stroke([
      [300 + i * 10, k],
      [420 + i * 10, k + 60],
      [560, k + 30],
      [640, k + 120],
    ])
    await snap('мазок ' + i)
  }
  // правая кнопка — стирание кистью гор
  await page.keyboard.press('m')
  await stroke(
    [
      [500, 300],
      [700, 380],
    ],
    'right',
  )
  await snap('стирание')
  // пробел + перетаскивание, колесо, клавиши вида
  await page.keyboard.down('Space')
  await stroke([
    [600, 400],
    [520, 330],
  ])
  await page.keyboard.up('Space')
  await snap('сдвиг пробелом')
  const b = await box()
  await page.mouse.move(b.x + 500, b.y + 300)
  await page.mouse.wheel(0, -240)
  await snap('колесо')
  for (const key of ['[', '[', ']', 'e', 'e', '0', '+', '-', '=']) await page.keyboard.press(key)
  await snap('клавиши')
  // отмена и повтор
  for (let i = 0; i < 4; i++) await page.keyboard.press('Control+z')
  await snap('отмена 4')
  await page.keyboard.press('Control+Shift+z')
  await page.keyboard.press('Control+y')
  await snap('повтор 2')
  // подпись: поставить, вписать текст, наклон; метка: связать со статьёй
  await page.keyboard.press('Escape')
  await page.keyboard.press('t')
  await stroke([[350, 250]])
  await page.keyboard.type('Королевство', { delay: 10 })
  await snap('подпись')
  await page.keyboard.press('Escape')
  await page.keyboard.press('p')
  await stroke([[450, 350]])
  await page.keyboard.type('Город', { delay: 10 })
  const sel = await page.$('.wm-dock select, .wm-field select')
  if (sel) await sel.selectOption('p1').catch(() => {})
  await snap('метка')
  // выбрать подпись инструментом выбора и удалить
  await page.keyboard.press('Escape')
  await page.keyboard.press('v')
  await stroke([[350, 250]])
  await snap('выбор')
  await page.mouse.click(b.x + 5, b.y + 5)
  await page.keyboard.press('Delete')
  await snap('удаление')
  // стиль и сохранение (POST заблокирован → ошибка)
  const parch = await page.$('.wm-style button:nth-child(2)')
  if (parch) await parch.click()
  await snap('пергамент', 1200)
  await page.keyboard.press('Control+s')
  // сохранение заканчивается ошибкой (POST заблокирован) — ждём, пока кнопка снова станет доступна
  await page.waitForSelector('.wm-save:not([disabled])', { timeout: 15000 }).catch(() => {})
  await snap('сохранение', 1500)
  out.errors = errors.join('\n')
  await ctx.close()
  return { out, shots }
}

const dump = process.env.DUMP
if (dump) fs.mkdirSync(dump, { recursive: true })
const A = await run(OLD)
const B = await run(NEW, dump)
// WebGL-кадр в headless-хроме чуть плавает от прогона к прогону даже на одном коде: снимки экрана
// сравниваем попиксельно с допуском (канал ±8, не больше 0,1% пикселей), разметку и 2D-холсты — точно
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
    console.log('РАЗЛИЧИЕ', k, '…' + x.slice(Math.max(0, i - 60), i + 80), '\n   против …' + y.slice(Math.max(0, i - 60), i + 80))
  }
}
for (const k of Object.keys(A.shots)) {
  if (!B.shots[k] || A.shots[k].equals(B.shots[k])) continue
  const r = await pixDiff(A.shots[k], B.shots[k])
  worst = Math.max(worst, r.share)
  if (r.share > 0.001) {
    diff++
    console.log('РАЗЛИЧИЕ сцены', k, (r.share * 100).toFixed(3) + '% пикселей, до', r.max)
  }
}
console.log('состояний', Object.keys(A.out).length, 'различий', diff, '| худшая доля плавающих пикселей сцены', (worst * 100).toFixed(4) + '%')
console.log('ошибки старый:', A.out.errors || 'нет', '| новый:', B.out.errors || 'нет')
await browser.close()
