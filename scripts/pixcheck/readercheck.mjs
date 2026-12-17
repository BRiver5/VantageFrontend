/**
 * Сверка читалки PDF (/books/:id/read, reader/ReaderPage.tsx) на двух версиях кода.
 * Книга — стендовая: скрипт сам печатает PDF из HTML в Chrome (12 страниц, оглавление, слова для поиска),
 * а ответы /api/book-pdfs/:id/links, /api/books/:id/full и сам файл подставляет. /api/auth/me — подставной
 * читатель (или гость, тогда читалка уводит на вход). Остальные GET приложения уходят на прод и кэшируются в
 * скрипте (обе версии видят одно), всё, кроме GET и HEAD, обрывается.
 * Сценарии: компьютер 1400×900 (режимы, листание кнопками, клавишами, колесом и кликом по краю, номер страницы,
 * бегунок, масштаб и меню предустановок, панель страниц и оглавления, поиск, полный экран, повторное открытие
 * из кеша браузера), телефон 390×844 (узкий экран: разворот недоступен, панель со шторкой), ошибки ссылок (404,
 * 500) и гость. После шага — разметка body (атрибуты по алфавиту, id из useId перенумерованы, картинки миниатюр —
 * меткой); снимок берётся, когда видимые страницы нарисованы и разметка перестала меняться (PDF.js рисует асинхронно).
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/readercheck.mjs <старый> <новый>
 * READERCHECK_DUMP=<папка> — сохранить снимки прогонов.
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const bases = process.argv.slice(2)

const BOOK = 'stend-book'
const me = {
  id: '00000000-0000-0000-0000-00000000000c',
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
const T = { timeout: 3000 }

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--disable-accelerated-2d-canvas'],
})

// стендовая книга: одна на прогон, обе версии читают те же байты
async function makePdf() {
  const ctx = await browser.newContext()
  const page = await ctx.newPage()
  const words = ['дракон', 'гоблин', 'таверна', 'клинок', 'свиток', 'портал']
  const body = Array.from({ length: 12 }, (_, i) => {
    const lines = Array.from(
      { length: 14 },
      (_, j) => `<p>Строка ${j + 1} страницы ${i + 1}: ${words[(i + j) % words.length]} и ${words[(i * 3 + j) % words.length]}.</p>`,
    )
    return `<section style="page-break-after: always"><h1>Глава ${i + 1}</h1>${i % 3 === 0 ? '<h2>Раздел ' + (i + 1) + '.1</h2>' : ''}${lines.join('')}${i === 7 ? '<p>единорог</p>' : ''}</section>`
  }).join('')
  await page.setContent(`<html><body style="font-family: Georgia, serif">${body}</body></html>`)
  const pdf = await page.pdf({ format: 'A5', outline: true, tagged: true })
  await ctx.close()
  return pdf
}
const PDF = await makePdf()
const LINKS = {
  book_id: BOOK,
  size: PDF.length,
  filename: 'stend.pdf',
  version: 'v1',
  read_url: `/api/book-pdfs/${BOOK}/file`,
  download_url: `/api/book-pdfs/${BOOK}/download`,
  expires_in: 3600,
}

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
      resp = await route.fetch({ headers: h })
      if (resp.status() < 500) break
    }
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

const json = (status, obj) => ({ status, contentType: 'application/json', body: JSON.stringify(obj) })

async function snapOnce(page) {
  return page.evaluate(() => {
    const ser = (node) => {
      if (node.nodeType === 3) return node.data
      if (node.nodeType !== 1 || node.tagName === 'SCRIPT' || node.classList.contains('tour-toast')) return ''
      // картинки миниатюр не сверяются: Thumbnails теряет недорисованные при смене рядов, и какие именно — дело случая
      if (node.tagName === 'IMG' && node.parentElement?.classList.contains('reader-thumb-img')) return '<img thumb>'
      const attrs = [...node.attributes]
        // «selecting» у текстового слоя PDF.js ставит по mousedown и снимает по selectionchange — после клика бывает и так и так
        .map((a) => [a.name, a.name === 'class' && node.classList.contains('textLayer') ? a.value.replace(/ selecting\b/, '') : a.value])
        .map(([n, v]) => `${n}="${v.startsWith('data:') ? 'data#' + v.length + ':' + v.slice(-40) : v}"`)
        .sort()
        .join(' ')
      return `<${node.tagName.toLowerCase()}${attrs ? ' ' + attrs : ''}>${[...node.childNodes].map(ser).join('')}</>`
    }
    const ids = new Map()
    const dom = ser(document.body).replace(/_r_[0-9a-z]+_/g, (m) => (ids.has(m) ? ids.get(m) : (ids.set(m, `_id${ids.size}_`), ids.get(m))))
    const st = document.querySelector('.reader-scroll')
    const extra = {
      path: location.pathname + location.search,
      fullscreen: !!document.fullscreenElement,
      scrollTop: st ? Math.round(st.scrollTop) : null,
      focus: document.activeElement?.tagName + '.' + (document.activeElement?.className || ''),
      mode: localStorage.getItem('vantage.reader.mode'),
      pos: JSON.parse(localStorage.getItem('vantage.reader.pos.stend-book') ?? 'null')?.page ?? null,
    }
    return JSON.stringify(extra) + '|DOM ' + dom
  })
}

// видимые страницы PDF.js ещё рисуются
const busy = (page) =>
  page.evaluate(() => {
    const box = document.querySelector('.reader-scroll')?.getBoundingClientRect()
    const seen = (el) => {
      const r = el.getBoundingClientRect()
      return box && r.width > 0 && r.bottom > box.top && r.right > box.left && r.top < box.bottom && r.left < box.right
    }
    return [...document.querySelectorAll('.pdfViewer .page')].some((el) => seen(el) && el.dataset.loaded !== 'true')
  })

// разметка, которая перестала меняться: всё видимое нарисовано и три одинаковых снимка подряд
async function snap(page) {
  let prev = await snapOnce(page)
  for (let i = 0, same = 0; i < 60; i++) {
    await page.waitForTimeout(250)
    const cur = await snapOnce(page)
    same = cur === prev && !(await busy(page)) ? same + 1 : 0
    if (same >= 2) return cur
    prev = cur
  }
  return 'НЕСТАБИЛЬНО ' + prev
}

async function desktop(page, step) {
  const modeBtn = (label) => page.click(`.reader-seg button:has-text("${label}")`, T)
  await step('режим страница', () => modeBtn('Страница'))
  await step('вперёд кнопкой', () => page.click('.reader-flip--next', T))
  await step('вперёд стрелкой', () => page.keyboard.press('ArrowRight'))
  await step('пробел', () => page.keyboard.press(' '))
  await step('shift+пробел', () => page.keyboard.press('Shift+ ')) // назад
  await step('PageUp', () => page.keyboard.press('PageUp'))
  await step('End', () => page.keyboard.press('End'))
  await step('Home', () => page.keyboard.press('Home'))
  await step('клик по правому краю', () => page.mouse.click(1300, 500))
  await step('клик по левому краю', () => page.mouse.click(420, 500))
  await step('колесо вниз', async () => {
    await page.mouse.move(800, 500)
    await page.mouse.wheel(0, 120)
  })
  await step('колесо вверх', async () => {
    await page.waitForTimeout(400)
    await page.mouse.wheel(0, -120)
  })
  await step('номер страницы', async () => {
    await page.fill('.reader-page input', '6')
    await page.press('.reader-page input', 'Enter')
  })
  await step('номер страницы 0', async () => {
    await page.fill('.reader-page input', '0')
    await page.press('.reader-page input', 'Enter')
  })
  await step('номер страницы, уход фокуса', async () => {
    await page.fill('.reader-page input', '9')
    await page.click('.reader-pct', T)
  })
  await step('бегунок: тянем', () => page.fill('.reader-scrub input', '8'))
  await step('бегунок: отпустили', () => page.dispatchEvent('.reader-scrub input', 'pointerup'))
  await step('режим разворот', () => modeBtn('Разворот'))
  await step('разворот: вперёд', () => page.click('.reader-flip--next', T))
  await step('зум +', () => page.click('.reader-zoom button[title^="Крупнее"]', T))
  await step('зум −', () => page.click('.reader-zoom button[title^="Мельче"]', T))
  await step('меню масштаба', () => page.click('.reader-zoom-value', T))
  await step('масштаб 150%', () => page.click('.reader-menu button:has-text("150%")', T))
  await step('меню масштаба: шторка', async () => {
    await page.click('.reader-zoom-value', T)
    await page.click('.reader-menu-scrim', T)
  })
  await step('ctrl+=', () => page.keyboard.press('Control+='))
  await step('ctrl+-', () => page.keyboard.press('Control+-'))
  await step('ctrl+0', () => page.keyboard.press('Control+0'))
  await step('режим лента', () => modeBtn('Лента'))
  await step('лента: PageDown', () => page.keyboard.press('PageDown'))
  await step('лента: прокрутка колесом', async () => {
    await page.mouse.move(800, 500)
    await page.mouse.wheel(0, 900)
  })
  await step('лента: клик по краю', () => page.mouse.click(1300, 500))
  await step('по ширине', async () => {
    await page.click('.reader-zoom-value', T)
    await page.click('.reader-menu button:has-text("По ширине")', T)
  })
  await step('страница целиком', async () => {
    await page.click('.reader-zoom-value', T)
    await page.click('.reader-menu button:has-text("Страница целиком")', T)
  })
  await step('оглавление', () => page.click('.reader-tabs button:has-text("Оглавление")', T))
  await step('пункт оглавления', () => page.locator('.reader-panel button, .reader-panel a').nth(4).click(T))
  await step('страницы', () => page.click('.reader-tabs button:has-text("Страницы")', T))
  await step('миниатюра', () => page.locator('.reader-panel button').nth(5).click(T))
  await step('панель закрыть', () => page.click('.reader-bar button[title="Страницы и оглавление"]', T))
  await step('панель открыть', () => page.click('.reader-bar button[title="Страницы и оглавление"]', T))
  await step('ctrl+f', () => page.keyboard.press('Control+f'))
  await step('поиск: ввод', () => page.keyboard.type('дракон'))
  await step('поиск: enter', () => page.keyboard.press('Enter'), 1500)
  await step('поиск: enter ещё', () => page.keyboard.press('Enter'))
  await step('поиск: следующее', () => page.click('.reader-search button[title="Следующее"]', T))
  await step('поиск: предыдущее', () => page.click('.reader-search button[title="Предыдущее"]', T))
  await step('поиск: shift+enter', () => page.press('.reader-search input', 'Shift+Enter'))
  await step('поиск: правка запроса', () => page.press('.reader-search input', 'Backspace'))
  await step('поиск: очистить', async () => {
    await page.press('.reader-search input', 'Enter')
    await page.waitForTimeout(800)
    await page.click('.reader-search button[title="Очистить"]', T)
  })
  await step(
    'поиск: одно совпадение',
    async () => {
      await page.fill('.reader-search input', 'единорог')
      await page.press('.reader-search input', 'Enter')
    },
    1500,
  )
  await step(
    'поиск: нет',
    async () => {
      await page.fill('.reader-search input', 'бегемот')
      await page.press('.reader-search input', 'Enter')
    },
    1500,
  )
  await step('поиск: escape', () => page.press('.reader-search input', 'Escape'))
  await step('клавиша f', () => page.keyboard.press('f'), 800)
  await step('кнопка полного экрана', () => page.click('.reader-foot button[title^="Во весь экран"]', T), 800)
  await step('повторное открытие', () => page.reload({ waitUntil: 'networkidle' }), 2500)
}

async function phone(page, step) {
  await step('панель открыть', () => page.click('.reader-bar button[title="Страницы и оглавление"]', T))
  await step('миниатюра (панель закрывается)', () => page.locator('.reader-panel button').nth(4).click(T))
  await step('панель и шторка', async () => {
    await page.click('.reader-bar button[title="Страницы и оглавление"]', T)
    await page.waitForTimeout(500)
    await page.click('.reader-panel-scrim', { ...T, position: { x: 370, y: 400 } })
  })
  await step('оглавление', async () => {
    await page.click('.reader-bar button[title="Страницы и оглавление"]', T)
    await page.click('.reader-tabs button:has-text("Оглавление")', T)
  })
  await step('пункт оглавления', () => page.locator('.reader-panel button, .reader-panel a').nth(3).click(T))
  await step('вперёд стрелкой', () => page.keyboard.press('ArrowRight'))
  await step('режим лента', () => page.click('.reader-seg button:has-text("Лента")', T))
}

const RUNS = [
  { name: 'компьютер', viewport: { width: 1400, height: 900 }, flow: desktop },
  { name: 'телефон, разворот', viewport: { width: 390, height: 844 }, mobile: true, mode: 'spread', flow: phone },
  { name: 'нет PDF', viewport: { width: 1400, height: 900 }, links: 404 },
  { name: 'ошибка сервера', viewport: { width: 1400, height: 900 }, links: 500 },
  { name: 'гость', viewport: { width: 1400, height: 900 }, guest: true },
]

const results = []
for (const base of bases) {
  const out = {}
  const errs = []
  for (const run of RUNS) {
    const ctx = await browser.newContext({ viewport: run.viewport, ...(run.mobile ? { isMobile: true, hasTouch: true } : {}) })
    const page = await ctx.newPage()
    await page.addInitScript(
      ({ guest, mode }) => {
        if (!guest) localStorage.setItem('vantage-access-token', 'fake')
        // режим и пройденные туры — один раз на вкладку (повторное открытие видит сохранённое читалкой)
        if (mode && !sessionStorage.getItem('stend')) localStorage.setItem('vantage.reader.mode', JSON.stringify(mode))
        sessionStorage.setItem('stend', '1')
        let s = 12345
        Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647
        window.open = () => null
        window.print = () => {}
        window.confirm = () => false
      },
      { guest: !!run.guest, mode: run.mode ?? null },
    )
    await page.route('**/*', (r) => {
      const req = r.request()
      const u = new URL(req.url())
      if (!['GET', 'HEAD'].includes(req.method())) return r.abort()
      if (u.pathname === '/api/auth/me') return r.fulfill(run.guest ? json(404, {}) : json(200, me))
      if (u.pathname === `/api/book-pdfs/${BOOK}/links`)
        return r.fulfill(run.links ? json(run.links, { detail: run.links === 404 ? 'нет файла' : 'сервер упал' }) : json(200, LINKS))
      if (u.pathname === `/api/book-pdfs/${BOOK}/file` || u.pathname === `/api/book-pdfs/${BOOK}/download`)
        return r.fulfill({ status: 200, headers: { 'content-type': 'application/pdf', 'content-length': String(PDF.length) }, body: PDF })
      if (u.pathname === `/api/books/${BOOK}/full`) return r.fulfill(json(200, { id: BOOK, title: 'Книга стенда [Stand Book]' }))
      if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/media/')) return serve(r)
      return r.continue()
    })
    page.on('pageerror', (e) => errs.push(run.name + ': ' + e.message))
    let n = 0
    const key = (name) => `${run.name} ${String(++n).padStart(2, '0')} ${name}`
    const step = async (name, fn, ms = 300) => {
      const k = key(name)
      try {
        await fn()
        await page.waitForTimeout(ms)
        out[k] = await snap(page)
      } catch (e) {
        out[k] = 'нет: ' + String(e.message).split('\n')[0].slice(0, 80)
      }
    }
    await page.goto(`${base}/books/${BOOK}/read`, { waitUntil: 'networkidle' })
    // открылась и сохранилась в кеш браузера
    await page
      .waitForFunction(() => !document.querySelector('.reader-cache.is-busy') && !document.querySelector('.reader-status:not(.is-error)'), null, {
        timeout: 15000,
      })
      .catch(() => {})
    await page.waitForTimeout(1000)
    out[key('начало')] = await snap(page)
    if (run.flow) {
      try {
        await run.flow(page, step)
      } catch (e) {
        out[run.name + ' сбой'] = String(e.message).split('\n')[0]
      }
    }
    process.stderr.write(`${base} ${run.name}: ${Object.keys(out).length}\n`)
    await ctx.close()
  }
  const missing = Object.entries(out).filter(([, v]) => v.startsWith('нет'))
  const unstable = Object.keys(out).filter((k) => out[k].startsWith('НЕСТАБИЛЬНО'))
  console.log(
    base,
    Object.keys(out).length,
    'состояний, пропущено',
    missing.length,
    missing.map(([k, v]) => k + ' ' + v).slice(0, 5),
    'нестабильно',
    unstable,
    errs.length ? errs.slice(0, 5) : 'без ошибок',
  )
  results.push(out)
}
await browser.close()
if (process.env.READERCHECK_DUMP) {
  const fs = await import('node:fs')
  results.forEach((r, i) => fs.writeFileSync(`${process.env.READERCHECK_DUMP}/run${i}.json`, JSON.stringify(r, null, 1)))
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
    console.log('  ' + k + ':\n    было  …' + x.slice(Math.max(0, i - 150), i + 150) + '\n    стало …' + y.slice(Math.max(0, i - 150), i + 150))
  }
}
