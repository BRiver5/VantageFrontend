/**
 * Общая часть сверок живых страниц (сейчас classcheck; годится для любой страницы на данных прода): сценарии
 * проходят по страницам двух версий кода, после каждого шага — снимок разметки body, адреса
 * и прокрутки. Устроено как livecheck.mjs:
 * - ответы GET прода запоминаются в скрипте (обе версии видят одно; прод бывает отдаёт 502),
 *   `patch(key, json)` может подменить ответ (например, класс в старом формате описания);
 * - всё, кроме GET и HEAD, обрывается: dev-прокси ведёт /api в прод;
 * - /api/auth/me подменяется (гость — 404), 401 превращается в 404;
 * - Math.random с сидом, window.open/print/confirm/prompt — заглушки (вызовы пишутся в window.__calls);
 * - снимок — свой обход DOM: атрибуты по алфавиту, id из useId перенумерованы, тост тура вырезан;
 * - тишину в сети ждём по счётчику запросов в полёте (networkidle после первой загрузки не ждёт).
 *
 * Скрипт сверки: `await runCheck({ runs, patch, clean? })` (clean(снимок) — вычистить из снимка то, что зависит от раскладки, а не от кода), где run = { name, phone?, user?, steps(ctx) },
 * ctx = { page, go(path, name), step(name, fn, ms?), shot(name), idle() }.
 * Аргументы командной строки — адреса dev-серверов (первым старый). PAGECHECK_DUMP=<папка> — снимки в файлы,
 * PAGECHECK_RUNS=<имя|имя> — только эти сценарии.
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)

export const T = { timeout: 2500 }

export const me = (id, role = 'user') => ({
  id,
  email: 'stend@example.com',
  nickname: 'stend',
  display_name: 'Стенд',
  avatar_url: null,
  bio: '',
  role,
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  last_login_at: null,
  preferences: {},
})

const cache = new Map()
async function serve(route, patch) {
  const req = route.request()
  const u = new URL(req.url())
  const key = u.pathname + u.search
  if (!cache.has(key)) {
    const h = { ...req.headers() }
    delete h.authorization
    let resp
    for (let i = 0; i < 4; i++) {
      resp = await route.fetch({ headers: h })
      if (resp.status() < 500) break
    }
    let entry =
      resp.status() === 401
        ? { status: 404, headers: { 'content-type': 'application/json' }, body: Buffer.from('{"detail":"нет"}') }
        : { status: resp.status(), headers: resp.headers(), body: await resp.body() }
    if (patch && entry.status === 200 && String(entry.headers['content-type']).includes('json')) {
      const next = patch(u.pathname, JSON.parse(entry.body.toString('utf8')))
      if (next !== undefined) {
        const headers = { ...entry.headers }
        delete headers['content-length']
        delete headers['content-encoding']
        entry = { ...entry, headers, body: Buffer.from(JSON.stringify(next)) }
      }
    }
    cache.set(key, entry)
  }
  const c = cache.get(key)
  return route.fulfill({ status: c.status, headers: c.headers, body: c.body })
}

async function snap(page) {
  return page.evaluate(() => {
    const ser = (node) => {
      if (node.nodeType === 3) return node.data
      if (node.nodeType !== 1 || node.tagName === 'SCRIPT' || node.classList.contains('tour-toast')) return ''
      // --ar картинка ставит себе сама после загрузки (media.tsx), а ленивая загрузка зависит от прокрутки и сети
      const attrs = [...node.attributes]
        .map((a) => [a.name, a.name === 'style' ? a.value.replace(/--ar:\s*[\d.e-]+;?\s*/g, '').trim() : a.value])
        .filter(([name, value]) => name !== 'style' || value)
        .map(([name, value]) => `${name}="${value}"`)
        .sort()
        .join(' ')
      // значения полей ввода — не атрибуты, а состояние
      const val = 'value' in node && ['INPUT', 'SELECT', 'TEXTAREA'].includes(node.tagName) ? ` ·value=${node.value}` + (node.checked ? ' ·checked' : '') : ''
      return `<${node.tagName.toLowerCase()}${attrs ? ' ' + attrs : ''}${val}>${[...node.childNodes].map(ser).join('')}</>`
    }
    const ids = new Map()
    const dom = ser(document.body).replace(/_r_[0-9a-z]+_/g, (m) => (ids.has(m) ? ids.get(m) : (ids.set(m, `_id${ids.size}_`), ids.get(m))))
    return `${location.pathname}${location.search} y=${Math.round(scrollY)} calls=${JSON.stringify(window.__calls ?? [])}|DOM ${dom}`
  })
}

export async function runCheck({ runs, patch, clean = (s) => s, viewport = { width: 1400, height: 900 }, phoneViewport = { width: 390, height: 844 } }) {
  const bases = process.argv.slice(2)
  const browser = await chromium.launch({
    executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: ['--use-angle=metal', '--disable-accelerated-2d-canvas'],
  })
  const only = process.env.PAGECHECK_RUNS?.split('|')
  const results = []
  for (const base of bases) {
    const out = {}
    const errs = []
    for (const run of runs.filter((r) => !only || only.includes(r.name))) {
      const ctx = await browser.newContext(run.phone ? { viewport: phoneViewport, isMobile: true, hasTouch: true } : { viewport })
      const page = await ctx.newPage()
      await page.addInitScript((token) => {
        if (token) localStorage.setItem('vantage-access-token', 'fake')
        let s = 12345
        Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647
        const log =
          (name) =>
          (...a) => ((window.__calls = [...(window.__calls ?? []), [name, ...a.slice(0, 2).map(String)]]), name === 'confirm' ? false : null)
        window.open = log('open')
        window.print = log('print')
        window.prompt = log('prompt')
        window.confirm = log('confirm')
        window.alert = log('alert')
      }, !!run.user)
      await page.route('**/*', (r) => {
        const req = r.request()
        const u = new URL(req.url())
        if (!['GET', 'HEAD'].includes(req.method())) return r.abort()
        if (u.pathname === '/api/auth/me')
          return r.fulfill(run.user ? { status: 200, contentType: 'application/json', body: JSON.stringify(run.user) } : { status: 404, body: '{}' })
        // контекст закрывается после сценария, а ответ прода может быть ещё в пути — это не ошибка сверки
        if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/media/')) return serve(r, patch).catch(() => {})
        return r.continue()
      })
      // ссылки target=_blank открывают вкладку — закрываем её сразу, адрес пишем в снимок
      ctx.on('page', async (p) => {
        if (p === page) return
        out[`${run.name} вкладка ${Object.keys(out).length}`] = p.url()
        await p.close().catch(() => {})
      })
      page.on('pageerror', (e) => errs.push(run.name + ': ' + e.message))
      let inflight = 0
      page.on('request', () => inflight++)
      page.on('requestfinished', () => inflight--)
      page.on('requestfailed', () => inflight--)
      const idle = async () => {
        for (let quiet = 0, i = 0; quiet < 3 && i < 100; i++) {
          await page.waitForTimeout(200)
          quiet = inflight <= 0 ? quiet + 1 : 0
        }
      }
      let n = 0
      const key = (name) => `${run.name} ${String(++n).padStart(2, '0')} ${name}`
      const shot = async (name) => {
        out[key(name)] = clean(await snap(page))
      }
      const step = async (name, fn, ms = 600) => {
        try {
          await fn().catch(async (e) => {
            if (inflight <= 0) throw e
            await idle()
            await fn()
          })
          // курсор остаётся над тем, по чему кликнули, и наведение с задержкой (соты подклассов) срабатывает
          // или нет в зависимости от длительности шага — уводим его на пустой правый край
          if (!run.phone) await page.mouse.move(viewport.width - 2, viewport.height / 2)
          await page.waitForTimeout(ms)
          await idle()
          await shot(name)
        } catch (e) {
          out[key(name)] = 'нет: ' + String(e.message).split('\n')[0].slice(0, 80)
          if (process.env.PAGECHECK_SHOTS) await page.screenshot({ path: `${process.env.PAGECHECK_SHOTS}/${run.name} ${n}.png` })
        }
      }
      const go = async (path, name, ms = 1500) => {
        await page.goto(base + path, { waitUntil: 'networkidle', timeout: 120000 })
        await page.waitForTimeout(ms)
        await idle()
        await shot(name)
      }
      // прогрев: dev-сервер при первом заходе может пересобрать зависимости и перезагрузить страницу
      if (!results.length && run === runs[0]) {
        await page.goto(base + '/', { waitUntil: 'networkidle' })
        await page.waitForTimeout(2000)
      }
      try {
        await run.steps({ page, go, step, shot, idle })
      } catch (e) {
        out[run.name + ' сбой'] = String(e.message).split('\n')[0]
      }
      process.stderr.write(`${base} ${run.name}: ${Object.keys(out).length}\n`)
      await ctx.close()
    }
    const missing = Object.entries(out).filter(([, v]) => v.startsWith('нет'))
    console.log(
      base,
      Object.keys(out).length,
      'состояний, пропущено',
      missing.length,
      missing.map(([k]) => k).slice(0, 8),
      errs.length ? errs.slice(0, 5) : 'без ошибок',
    )
    results.push(out)
  }
  await browser.close()
  if (process.env.PAGECHECK_DUMP) {
    const fs = await import('node:fs')
    results.forEach((r, i) => fs.writeFileSync(`${process.env.PAGECHECK_DUMP}/run${i}.json`, JSON.stringify(r, null, 1)))
  }
  if (results.length === 2) {
    const [a, b] = results
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])]
    const diff = keys.filter((k) => a[k] !== b[k])
    console.log(diff.length ? 'РАЗНИЦА: ' + diff.slice(0, 20).join(', ') : 'SAME (' + keys.length + ' состояний)')
    for (const k of diff.slice(0, 3)) {
      const x = a[k] ?? ''
      const y = b[k] ?? ''
      let i = 0
      while (i < x.length && x[i] === y[i]) i++
      console.log('  ' + k + ':\n    было  …' + x.slice(Math.max(0, i - 200), i + 200) + '\n    стало …' + y.slice(Math.max(0, i - 200), i + 200))
    }
  }
}
