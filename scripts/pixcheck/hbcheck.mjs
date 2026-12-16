/**
 * Сверка «Ленты» (/feed) и «Мастерской» (/homebrew) на двух версиях кода: разметка section.hb-page
 * во всех разделах ленты, в видах «строки»/«плитка», сортировке, поиске, с меню разделов, и в Мастерской
 * со всеми статусами. Без входа — лента; для Мастерской вход подставляется локально, а «свои» записи —
 * это записи ленты с is_mine (первая половина — черновики). В прод уходят только GET, остальное блокируется.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> [CHROME=<путь>] node scripts/pixcheck/hbcheck.mjs <старый> <новый>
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

async function run(base, login) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } })
  await ctx.addInitScript(`(() => {
    let s = 12345
    Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
    ${login ? "try { localStorage.setItem('vantage-access-token', 'test-token') } catch {}" : ''}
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
    if (login && u.pathname === '/api/auth/me') return route.fulfill(json(USER))
    if (login && u.pathname.startsWith('/api/me/')) return route.fulfill(json({ detail: 'нет' }, 404))
    if (login && u.pathname === '/api/homebrew') {
      // «свои» записи: записи ленты нужного вида
      const feedUrl = new URL(base + '/api/homebrew/feed?limit=40' + (u.searchParams.get('kind') ? '&kinds=' + u.searchParams.get('kind') : ''))
      const fakeReq = { headers: () => ({}) }
      const c = await real({ fetch: (o) => route.fetch({ url: feedUrl.toString(), method: 'GET', ...o }) }, feedUrl, fakeReq)
      let items = []
      try {
        items = JSON.parse(c.body.toString()).items ?? []
      } catch {}
      const q = (u.searchParams.get('q') ?? '').toLowerCase()
      items = items
        .map((h, i) => ({ ...h, is_mine: true, owner_id: 'u-test', visibility: i % 2 ? 'public' : 'private' }))
        .filter(
          (h) =>
            !q ||
            JSON.stringify(h.name ?? '')
              .toLowerCase()
              .includes(q),
        )
      return route.fulfill(json({ items }))
    }
    const c = await real(route, u, req)
    return route.fulfill({ status: c.status, headers: c.headers, body: c.body })
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const out = {}
  const snap = async (name, ms = 1500) => {
    await page.waitForLoadState('networkidle').catch(() => {})
    await page.waitForTimeout(ms)
    out[name] = (await page.evaluate(() => document.querySelector('section.hb-page')?.outerHTML ?? 'нет страницы')) + '|адрес ' + new URL(page.url()).search
  }
  const go = async (path, name) => {
    await page.goto(base + path, { waitUntil: 'networkidle' })
    await snap(name)
  }
  // прогрев: dev-сервер при первом заходе может пересобрать зависимости и перезагрузить страницу
  await page.goto(base + (login ? '/homebrew' : '/feed'), { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  if (!login) {
    await go('/feed', 'лента')
    await go('/feed?sort=top', 'лента лучшее')
    for (const s of ['creature', 'item', 'spell', 'setting', 'race', 'subclass', 'feat', 'background', 'adventure']) {
      await go('/feed?s=' + s, 'раздел ' + s)
      await go('/feed?s=' + s + '&view=grid', 'раздел ' + s + ' плитка')
    }
    await go('/feed?s=creature&sort=top', 'существа лучшие')
    await go('/feed?s=creature', 'существа снова')
    const btns = await page.$$('section.hb-page header button, section.hb-page .cmty-head button')
    for (let i = 0; i < Math.min(btns.length, 4); i++) {
      try {
        await btns[i].click()
        await snap('кнопка шапки ' + i, 800)
        await page.keyboard.press('Escape')
      } catch {
        out['кнопка шапки ' + i] = 'нет'
      }
    }
  } else {
    await go('/homebrew', 'мастерская')
    for (const st of ['draft', 'pub']) await go('/homebrew?st=' + st, 'мастерская ' + st)
    for (const s of ['creature', 'setting', 'item']) await go('/homebrew?s=' + s, 'мастерская ' + s)
    await go('/homebrew?s=creature&view=grid', 'мастерская плитка')
  }
  out.errors = errors.join('\n')
  await ctx.close()
  return out
}

let diff = 0
let states = 0
for (const login of [false, true]) {
  const a = await run(OLD, login)
  const b = await run(NEW, login)
  for (const k of Object.keys({ ...a, ...b })) {
    states++
    if (a[k] !== b[k]) {
      diff++
      const [x, y] = [a[k] ?? '', b[k] ?? '']
      let i = 0
      while (i < x.length && x[i] === y[i]) i++
      console.log('РАЗЛИЧИЕ', login ? 'вход' : 'гость', k, '…' + x.slice(Math.max(0, i - 80), i + 80), '\n   против …' + y.slice(Math.max(0, i - 80), i + 80))
    }
  }
  console.log(login ? 'вход:' : 'гость:', 'ошибки старый:', a.errors || 'нет', '| новый:', b.errors || 'нет')
  console.log(
    'длины:',
    Object.entries(b)
      .map(([k, v]) => k + '=' + v.length)
      .join(', '),
  )
}
console.log('состояний', states, 'различий', diff)
await browser.close()
