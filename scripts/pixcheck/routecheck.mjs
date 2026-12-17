/**
 * Сверка маршрутов приложения на двух версиях кода (App.tsx): для каждого адреса — разметка body после
 * загрузки (прямой заход) и после перехода кликом по ссылке внутри сайта. Нужна, когда меняется сборка
 * маршрутов (ленивые чанки, Suspense, порядок стилей), а не сами страницы.
 * Гость и вошедший игрок (/api/auth/me подменён). GET уходят на прод, ответы запоминаются в скрипте —
 * обе версии видят одни и те же данные; всё, кроме GET и HEAD, обрывается. Math.random — с зерном.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/routecheck.mjs <старый> <новый>
 * ROUTECHECK_ONLY=<подстрока> — только маршруты, в имени которых она есть; ROUTECHECK_PIXELS=1 — ещё и снимки экрана (шумят:
 * анимации и картинки); ROUTECHECK_STYLES=1 — вычисленные стили каждого элемента.
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const bases = process.argv.slice(2)

const USER = {
  id: 'c9dfd1c7-3e7b-4039-bb23-5319312212f4',
  email: 'stend@example.com',
  nickname: 'stend',
  display_name: 'Стенд',
  avatar_url: null,
  bio: '',
  role: 'user',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  last_login_at: null,
  preferences: {},
}

// прямые заходы: [адрес, вошёл ли]
const DIRECT = [
  ['/', false],
  ['/tools', false],
  ['/tools/initiative', false],
  ['/tools/encounter', false],
  ['/tools/encounter/how', false],
  ['/tools/generators', false],
  ['/tools/quests', false],
  ['/tools/puzzles', false],
  ['/feed', false],
  ['/homebrew', true],
  ['/homebrew/new/monster', true],
  ['/favorites', false],
  ['/favorites', true],
  ['/characters', true],
  ['/characters', false],
  ['/characters/new', true],
  ['/rooms', true],
  ['/rooms/join/ABCD', true],
  ['/moderation', true],
  ['/me', true],
  ['/u/stend', false],
  ['/spells', false],
  ['/classes', false],
  ['/bestiary', false],
  ['/terms', false],
  ['/languages', false],
  ['/login', false],
  ['/nowhere', false],
]
// переходы внутри сайта: старт, затем клики по ссылкам с этими href
const CLICKS = [
  ['/', true, ['/characters', '/homebrew', '/tools', '/feed']],
  ['/', false, ['/tools', '/spells', '/feed']],
  ['/tools', false, ['/tools/encounter', '/tools/generators', '/tools/quests']],
  ['/feed', false, ['first:/homebrew/', 'first:/posts/', 'first:/u/']],
]

const cache = new Map()
async function serve(route) {
  const req = route.request()
  const u = new URL(req.url())
  const key = u.pathname + u.search
  if (!cache.has(key)) {
    const h = { ...req.headers() }
    delete h.authorization
    let resp
    for (let i = 0; i < 4; i++) {
      resp = await route.fetch({ headers: h, timeout: 90000 }).catch(() => null)
      if (resp && resp.status() < 500) break
    }
    if (!resp) return route.abort()
    cache.set(
      key,
      resp.status() === 401
        ? { status: 404, headers: { 'content-type': 'application/json' }, body: Buffer.from('{"detail":"нет"}') }
        : { status: resp.status(), headers: resp.headers(), body: await resp.body() },
    )
  }
  const c = cache.get(key)
  return route.fulfill({ status: c.status, headers: c.headers, body: c.body })
}

// ROUTECHECK_PIXELS=1 — к разметке добавить хеш снимка экрана (порядок стилей в сборке видно только так)
async function snap(page) {
  const dom = await domSnap(page)
  if (!process.env.ROUTECHECK_PIXELS) return dom
  const png = await page.screenshot({ animations: 'disabled', caret: 'hide' })
  if (process.env.ROUTECHECK_SHOTS) {
    const fs = await import('node:fs')
    const name = (page.url().replace(/^https?:\/\/[^/]+/, '') || '/').replace(/[^\w-]+/g, '_')
    fs.writeFileSync(`${process.env.ROUTECHECK_SHOTS}/${new URL(page.url()).port}${name}.png`, png)
  }
  const { createHash } = await import('node:crypto')
  return dom + '|PNG ' + createHash('sha1').update(png).digest('hex')
}

// ROUTECHECK_STYLES=1 — у каждого элемента ещё и вычисленные стили (каскад: какие правила победили).
// Без того, что меняется в анимации (opacity, transform, filter…), и без размеров, зависящих от загрузки картинок
const STYLE_PROPS = [
  'display',
  'position',
  'top',
  'left',
  'z-index',
  'box-sizing',
  'margin',
  'padding',
  'border',
  'border-radius',
  'outline',
  'color',
  'background-color',
  'background-image',
  'box-shadow',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'line-height',
  'letter-spacing',
  'text-transform',
  'text-align',
  'white-space',
  'flex-direction',
  'justify-content',
  'align-items',
  'gap',
  'grid-template-columns',
  'overflow',
  'visibility',
  'cursor',
  'pointer-events',
  'clip-path',
]

async function domSnap(page) {
  return page.evaluate(
    (props) => {
      const ser = (node) => {
        if (node.nodeType === 3) return node.data
        if (node.nodeType !== 1 || node.tagName === 'SCRIPT' || node.classList.contains('tour-toast')) return ''
        const attrs = [...node.attributes]
          .map((a) => `${a.name}="${a.value}"`)
          .sort()
          .join(' ')
        let st = ''
        if (props) {
          const cs = getComputedStyle(node)
          st = ' ~{' + props.map((p) => cs.getPropertyValue(p)).join(';') + '}'
        }
        return `<${node.tagName.toLowerCase()}${attrs ? ' ' + attrs : ''}${st}>${[...node.childNodes].map(ser).join('')}</>`
      }
      const ids = new Map()
      const dom = ser(document.body).replace(/_r_[0-9a-z]+_/g, (m) => (ids.has(m) ? ids.get(m) : (ids.set(m, `_id${ids.size}_`), ids.get(m))))
      // адрес стенда (порт) попадает в url() вычисленных стилей — у двух версий он разный
      return location.pathname + location.search + '|' + document.title + '|DOM ' + dom.split(location.origin).join('ORIGIN')
    },
    process.env.ROUTECHECK_STYLES ? STYLE_PROPS : null,
  )
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--disable-accelerated-2d-canvas'],
})
const only = process.env.ROUTECHECK_ONLY
const results = []
for (const base of bases) {
  const out = {}
  const errs = []
  const open = async (user) => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } })
    const page = await ctx.newPage()
    await page.addInitScript((token) => {
      if (token) localStorage.setItem('vantage-access-token', 'fake')
      let s = 12345
      Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647
      window.prompt = () => null
      window.confirm = () => false
    }, !!user)
    await page.route('**/*', (r) => {
      const req = r.request()
      const u = new URL(req.url())
      if (!['GET', 'HEAD'].includes(req.method())) return r.abort()
      if (u.pathname === '/api/auth/me')
        return r.fulfill(user ? { status: 200, contentType: 'application/json', body: JSON.stringify(USER) } : { status: 404, body: '{}' })
      if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/media/')) return serve(r)
      return r.continue()
    })
    page.on('pageerror', (e) => errs.push(e.message))
    let inflight = 0
    page.on('request', () => inflight++)
    page.on('requestfinished', () => inflight--)
    page.on('requestfailed', () => inflight--)
    const idle = async () => {
      for (let quiet = 0, i = 0; quiet < 4 && i < 150; i++) {
        await page.waitForTimeout(200)
        quiet = inflight <= 0 ? quiet + 1 : 0
      }
      await page.waitForTimeout(800)
    }
    return { ctx, page, idle }
  }

  for (const [path, user] of DIRECT) {
    const name = `прямо ${path}${user ? ' (вошёл)' : ''}`
    if (only && !name.includes(only)) continue
    const { ctx, page, idle } = await open(user)
    try {
      await page.goto(base + path, { waitUntil: 'load', timeout: 120000 })
      await idle()
      out[name] = await snap(page)
    } catch (e) {
      out[name] = 'нет: ' + String(e.message).split('\n')[0].slice(0, 80)
    }
    await ctx.close()
    process.stderr.write('.')
  }

  for (const [start, user, hrefs] of CLICKS) {
    const name0 = `клики с ${start}${user ? ' (вошёл)' : ''}`
    if (only && !name0.includes(only)) continue
    const { ctx, page, idle } = await open(user)
    await page.goto(base + start, { waitUntil: 'load', timeout: 120000 })
    await idle()
    for (const href of hrefs) {
      const name = `${name0} → ${href}`
      try {
        const sel = href.startsWith('first:') ? `main a[href^="${href.slice(6)}"]` : `a[href="${href}"]`
        await page.locator(sel).first().click({ timeout: 4000 })
        await idle()
        out[name] = await snap(page)
        await page.goBack()
        await idle()
        out[name + ' ← назад'] = await snap(page)
      } catch (e) {
        out[name] = 'нет: ' + String(e.message).split('\n')[0].slice(0, 80)
      }
    }
    await ctx.close()
    process.stderr.write('.')
  }

  // переход сразу после загрузки, пока чанки страниц ещё не подгружены в фоне
  if (!only || 'сразу'.includes(only)) {
    const { ctx, page, idle } = await open(true)
    await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 120000 })
    try {
      await page.locator('a[href="/characters"]').first().click({ timeout: 8000 })
      await idle()
      out['сразу / → /characters'] = await snap(page)
    } catch (e) {
      out['сразу / → /characters'] = 'нет: ' + String(e.message).split('\n')[0].slice(0, 80)
    }
    await ctx.close()
  }

  const missing = Object.values(out).filter((v) => v.startsWith('нет')).length
  console.log(base, Object.keys(out).length, 'состояний, пропущено', missing, errs.length ? [...new Set(errs)].slice(0, 5) : 'без ошибок')
  results.push(out)
}
await browser.close()
if (process.env.ROUTECHECK_DUMP) {
  const fs = await import('node:fs')
  results.forEach((r, i) => fs.writeFileSync(`${process.env.ROUTECHECK_DUMP}/run${i}.json`, JSON.stringify(r, null, 1)))
}
if (results.length === 2) {
  const [a, b] = results
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])]
  const diff = keys.filter((k) => a[k] !== b[k])
  console.log(diff.length ? 'РАЗНИЦА: ' + diff.slice(0, 20).join(', ') : 'SAME (' + keys.length + ' состояний)')
  for (const k of diff.slice(0, 4)) {
    const x = a[k] ?? ''
    const y = b[k] ?? ''
    let i = 0
    while (i < x.length && x[i] === y[i]) i++
    console.log('  ' + k + ':\n    было  …' + x.slice(Math.max(0, i - 150), i + 150) + '\n    стало …' + y.slice(Math.max(0, i - 150), i + 150))
  }
}
