/**
 * Сверка лобби «Мои персонажи» (/characters) на двух версиях кода: разметка section.chars-page,
 * сохранённые настройки (порядок, папка, редакция) и тексты alert/confirm/prompt после действий:
 * фильтр редакции, поиск, класс, раса, уровень, порядок, папки и их меню, выбор нескольких,
 * «Расставить» со стрелками, меню героя, удаление, импорт файлов, редакция нового героя, прокрутка ряда.
 *
 * Вход и список героев подставляются локально (герои ссылаются на настоящие классы и расы каталога,
 * каталог — GET из прода через общий кэш). Всё, кроме GET, обрывается — копия, папки и удаление
 * кончаются одной и той же ошибкой в обеих версиях. Диалоги: confirm и prompt отклоняются.
 * Варианты — сохранённая на устройстве сортировка и папка (custom, name, level-desc, updated + папка).
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> [CHROME=<путь>] node scripts/pixcheck/heroescheck.mjs <старый> <новый>
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [OLD, NEW] = process.argv.slice(2)
const cache = new Map()
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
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

// герои строятся один раз, когда каталог классов и рас уже в кэше (после прогрева)
let HEROES = null
const listOf = (re) => {
  const out = []
  for (const [k, v] of cache) {
    if (!re.test(k) || v.status !== 200) continue
    try {
      const b = JSON.parse(v.body.toString())
      out.push(...(Array.isArray(b) ? b : (b.items ?? [])))
    } catch {}
  }
  return out
}
const heroes = () => {
  if (HEROES) return HEROES
  const cls = listOf(/^\/api\/classes/).filter((c) => c.id)
  const races = listOf(/^\/api\/races/).filter((r) => r.id)
  if (cls.length < 3 || races.length < 3) return []
  const names = ['Арвен', 'Борин', 'Велес', 'Гвин', 'Дара', 'Ёрш', 'Жанна', 'Зорн']
  HEROES = names.map((n, i) => ({
    id: 'h' + i,
    character_name: i === 5 ? '' : n,
    classes: [{ class_id: cls[(i * 3) % cls.length].id, level: 1 + ((i * 5) % 20) }, ...(i % 3 === 0 ? [{ class_id: cls[(i + 1) % cls.length].id, level: 2 }] : [])],
    race_id: races[(i * 2) % races.length].id,
    subrace_id: null,
    edition: i % 2 ? '2024' : '2014',
    visibility: ['private', 'public', 'link'][i % 3],
    folder: [null, 'Кампания А', 'Ваншоты', 'Кампания А'][i % 4],
    avatar_url: null,
    created_at: `2026-0${1 + (i % 9)}-1${i}T10:00:00Z`,
    updated_at: `2026-1${i % 3}-0${1 + i}T10:00:00Z`,
  }))
  return HEROES
}

async function run(base, prefs) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } })
  await ctx.addInitScript(`(() => {
    let s = 12345
    Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
    try {
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1')
        localStorage.setItem('vantage-access-token', 'test-token')
        const p = ${JSON.stringify(prefs)}
        for (const k of Object.keys(p)) localStorage.setItem(k, JSON.stringify(p[k]))
      }
    } catch {}
  })()`)
  const real = async (route, u, req) => {
    const key = u.pathname + u.search
    if (!cache.has(key)) {
      const headers = { ...req.headers() }
      delete headers.authorization
      const r = await route.fetch({ headers })
      cache.set(key, { status: r.status() === 401 ? 404 : r.status(), headers: r.headers(), body: await r.body() })
    }
    return cache.get(key)
  }
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    if (!u.pathname.startsWith('/api') && !u.pathname.startsWith('/media')) return route.continue()
    if (req.method() !== 'GET' && req.method() !== 'HEAD') return route.abort()
    if (u.pathname === '/api/auth/me') return route.fulfill(json(USER))
    if (u.pathname === '/api/me/characters') return route.fulfill(json(heroes()))
    if (u.pathname.startsWith('/api/me/')) return route.fulfill(json({ detail: 'нет' }, 404))
    const c = await real(route, u, req)
    return route.fulfill({ status: c.status, headers: c.headers, body: c.body })
  })
  const page = await ctx.newPage()
  const errors = []
  const dialogs = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('dialog', async (d) => {
    dialogs.push(d.type() + ': ' + d.message())
    await d.dismiss()
  })
  const out = {}
  const tag = JSON.stringify(prefs)
  const snap = async (name, ms = 400) => {
    await page.waitForTimeout(ms)
    const html = await page.evaluate(() => {
      const ls = Object.keys(localStorage)
        .filter((k) => k.startsWith('vantage-heroes') || k.includes('edition'))
        .sort()
        .map((k) => k + '=' + localStorage.getItem(k))
      return (document.querySelector('section.chars-page')?.outerHTML ?? 'нет страницы') + '\n' + ls.join('\n') + '\n' + (document.querySelector('[role="menu"]')?.outerHTML ?? '')
    })
    // стрелки прокрутки зависят от того, куда браузер докрутил ряд после кликов (плавно, по фокусу):
    // сверяем их только в «старте» и после явной прокрутки
    const keep = name === 'старт' || name === 'прокрутка'
    // у картинки пропорция (--ar) появляется после загрузки — гонка сети, не кода
    const loaded = html.replace(/ style="--ar: [^"]*"/g, '')
    const norm = keep ? loaded : loaded.replace(/<button type="button" class="lobby-scroll[^"]*"[^>]*>.*?<\/button>/g, '')
    out[tag + ' ' + name] = norm + '\n' + dialogs.splice(0).join('\n')
  }
  const click = async (sel, i = 0) => {
    const els = await page.$$(sel)
    if (els[i]) await els[i].click()
    return !!els[i]
  }
  const byText = async (sel, text) => {
    const h = await page.evaluateHandle(([sel, text]) => [...document.querySelectorAll(sel)].find((b) => b.textContent.includes(text)) ?? null, [sel, text])
    const el = h.asElement()
    if (el) await el.click()
    return !!el
  }
  const hex = async (label, i) => {
    if (await click(`.hex-select-btn[aria-label^="${label}:"]`)) await click('.hex-select-menu li', i)
  }

  await page.goto(base + '/characters', { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  await page.goto(base + '/characters', { waitUntil: 'networkidle' })
  await page.waitForSelector('section.chars-page', { timeout: 20000 })
  await page.waitForSelector('.lobby-hero, .lobby-slot--main', { timeout: 20000 })
  await snap('старт', 1200)

  // редакция и поиск
  for (let i = 0; i < 3; i++) {
    await click('.lobby-ed-filter button', i)
    await snap('редакция ' + i)
  }
  await click('.lobby-ed-filter button', 0)
  await page.fill('.lobby-search input', 'а')
  await snap('поиск')
  await page.fill('.lobby-search input', 'нет-такого')
  await snap('поиск пустой')
  await click('.lobby-search button')
  await snap('поиск очищен')
  // класс, раса, уровень
  await hex('Класс', 1)
  await snap('класс')
  await hex('Класс', 0)
  await hex('Раса', 1)
  await snap('раса')
  await hex('Раса', 0)
  for (const i of [1, 2, 0]) {
    await hex('Уровень', i)
    await snap('уровень ' + i)
  }
  // папки: каждая, меню папки правой кнопкой и «⋯», переименование (prompt отклоняется), удаление
  const folderCount = (await page.$$('.lobby-folders [role="radio"]')).length
  for (let i = 0; i < folderCount; i++) {
    await click('.lobby-folders [role="radio"]', i)
    await snap('папка ' + i)
  }
  const fb = await page.$$('.lobby-folder')
  if (fb[0]) {
    await fb[0].click({ button: 'right' })
    await snap('меню папки')
    await byText('[role="menu"] button, [role="menuitem"]', 'Переименовать')
    await snap('переименовать')
    await fb[0].click()
    await click('.lobby-folder-more')
    await snap('меню папки «⋯»')
    await byText('[role="menu"] button, [role="menuitem"]', 'Удалить папку')
    await snap('удалить папку', 800)
  }
  await click('.lobby-folders [role="radio"]', 0)
  // выбор нескольких
  await byText('.lobby-tools button', 'Выбрать')
  await snap('выбор')
  await click('.lobby-hero-link', 0)
  await click('.lobby-hero-link', 2)
  await snap('отмечены двое')
  await click('.lobby-hero-link', 2)
  await snap('снята отметка')
  await byText('.lobby-picked button', 'В папку')
  await snap('меню выбранных')
  await page.keyboard.press('Escape')
  await byText('.lobby-picked button', 'Отметить всех')
  await snap('все отмечены')
  await byText('.lobby-picked button', 'В папку')
  await byText('[role="menu"] button, [role="menuitem"]', 'В папку «')
  await snap('переложить выбранных', 800)
  await byText('.lobby-picked button', 'Отмена')
  await snap('выбор отменён')
  // свой порядок
  if (await byText('.lobby-tools button', 'Расставить')) {
    await snap('расставить')
    await click('.lobby-arrange button:not([disabled])', 0)
    await snap('сдвиг 1')
    await click('.lobby-arrange button:not([disabled])', 3)
    await snap('сдвиг 2')
    await byText('.lobby-tools button', 'Готово')
    await snap('порядок готов')
  }
  // порядок через список
  for (const i of [1, 4, 0]) {
    await hex('Порядок', i)
    await snap('порядок ' + i)
  }
  // меню героя: правая кнопка и «⋯», копия, в новую папку, выбрать несколько; удаление
  await click('.lobby-hero-menu', 1)
  await snap('меню героя')
  await byText('[role="menu"] button, [role="menuitem"]', 'Сделать копию')
  await snap('копия', 800)
  const h = await page.$$('.lobby-hero')
  if (h[3]) await h[3].click({ button: 'right' })
  await snap('меню героя правой')
  await byText('[role="menu"] button, [role="menuitem"]', 'В новую папку')
  await snap('новая папка')
  await click('.lobby-hero-menu', 0)
  await byText('[role="menu"] button, [role="menuitem"]', 'Убрать из папки')
  await snap('убрать из папки', 800)
  await click('.lobby-hero-menu', 2)
  await byText('[role="menu"] button, [role="menuitem"]', 'Выбрать несколько')
  await snap('выбрать из меню')
  await byText('.lobby-picked button', 'Отмена')
  await click('.lobby-hero-del', 1)
  await snap('удаление (confirm)')
  // прокрутка ряда, редакция нового героя
  await click('.lobby-scroll.is-right')
  await snap('прокрутка', 900)
  await click('.lobby-start-ed button', 1)
  await snap('редакция нового')
  // импорт: не тот файл
  const inputs = await page.$$('.lobby-import input[type=file]')
  for (let i = 0; i < inputs.length; i++) {
    await inputs[i].setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"oops": 1}') })
    await snap('импорт ' + i, 800)
  }
  out[tag + ' ошибки'] = errors.join('\n')
  await ctx.close()
  return out
}

const variants = process.env.ONLY ? JSON.parse(process.env.ONLY) : [{}, { 'vantage-heroes-sort': 'name' }, { 'vantage-heroes-sort': 'level-desc', 'vantage-heroes-folder': 'Кампания А' }, { 'vantage-heroes-sort': 'updated', 'vantage-heroes-order': ['h5', 'h2'] }]
const A = {}
const B = {}
for (const v of variants) {
  Object.assign(A, await run(OLD, v))
  Object.assign(B, await run(NEW, v))
}
let diff = 0
for (const k of Object.keys({ ...A, ...B })) {
  if (A[k] !== B[k]) {
    diff++
    const [x, y] = [A[k] ?? '', B[k] ?? '']
    let i = 0
    while (i < x.length && x[i] === y[i]) i++
    console.log('РАЗЛИЧИЕ', k, '…' + x.slice(Math.max(0, i - 80), i + +(process.env.CTX ?? 100)), '\n   против …' + y.slice(Math.max(0, i - 80), i + +(process.env.CTX ?? 100)))
  }
}
console.log('героев', HEROES?.length ?? 0, '| состояний', Object.keys(A).length, 'различий', diff)
for (const k of Object.keys(A).filter((k) => k.endsWith('ошибки'))) console.log(k, 'старый:', A[k] || 'нет', '| новый:', B[k] || 'нет')
await browser.close()
