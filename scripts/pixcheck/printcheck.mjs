/**
 * Сверка страницы печати листа (/characters/:id/print, print/CharacterPrintPage.tsx) на двух версиях кода.
 * Герои — публичные листы прода (как в livecheck.mjs): GET без токена, ответы запоминаются в скрипте,
 * записи обрываются, window.print подменён. Сценарий: лист как есть, «Настроить лист», линовка,
 * стрелки, пустые строки, скрытие и возврат блоков, правка текста на бумаге, перетаскивание блока
 * между колонками, сброс. После шага — разметка body (атрибуты по алфавиту, id из useId перенумерованы)
 * и настройки листа из localStorage.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/printcheck.mjs <старый> <новый>
 * PRINTCHECK_DUMP=<папка> — сохранить снимки прогонов.
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const bases = process.argv.slice(2)

const HEROES = ['b11424eb-0ec9-4542-8f24-a54514ae0899', 'd85dcca1-5d44-4cd1-8347-b9d84cb6c943']
const T = { timeout: 2000 }

// ответы прода: один раз на адрес, дальше — из памяти (и для второй версии тоже)
const cache = new Map()
async function serve(route) {
  const req = route.request()
  const u = new URL(req.url())
  const key = u.pathname + u.search
  if (!cache.has(key)) {
    let resp
    for (let i = 0; i < 4; i++) {
      resp = await route.fetch()
      if (resp.status() < 500) break
    }
    cache.set(key, { status: resp.status(), headers: resp.headers(), body: await resp.body() })
  }
  const c = cache.get(key)
  return route.fulfill({ status: c.status, headers: c.headers, body: c.body })
}

async function snap(page) {
  return page.evaluate(() => {
    const ser = (node) => {
      if (node.nodeType === 3) return node.data
      if (node.nodeType !== 1 || node.tagName === 'SCRIPT' || node.classList.contains('tour-toast')) return ''
      const attrs = [...node.attributes]
        .map((a) => `${a.name}="${a.value}"`)
        .sort()
        .join(' ')
      return `<${node.tagName.toLowerCase()}${attrs ? ' ' + attrs : ''}>${[...node.childNodes].map(ser).join('')}</>`
    }
    const ids = new Map()
    const dom = ser(document.body).replace(/_r_[0-9a-z]+_/g, (m) => (ids.has(m) ? ids.get(m) : (ids.set(m, `_id${ids.size}_`), ids.get(m))))
    const prefs = Object.keys(localStorage)
      .filter((k) => /print/i.test(k))
      .sort()
      .map((k) => k + '=' + localStorage.getItem(k))
    return JSON.stringify({ prefs, printed: window.__printed ?? 0 }) + '|DOM ' + dom
  })
}

async function scenario(page, step) {
  const tool = (prefix, i) => page.locator(`.ps-slot-tools button[aria-label^="${prefix}"]`).nth(i).click(T)
  await step('печать', () => page.click('button[data-tour="print-go"]', T))
  await step('настроить', () => page.click('button[data-tour="print-setup"]', T))
  await step('линовка вкл', () => page.click('button[data-tour="print-lined"]', T))
  for (const [prefix, i] of [
    ['Ниже', 0],
    ['Выше', 2],
    ['В колонку правее', 1],
    ['В колонку левее', 4],
    ['Добавить строку', 0],
    ['Добавить строку', 0],
    ['Добавить строку', 2],
    ['Убрать строку', 0],
    ['Скрыть', 3],
    ['Скрыть', 0],
  ])
    await step(`${prefix} ${i}`, () => tool(prefix, i))
  await step('вернуть скрытый', () => page.locator('.ps-hidden-list button').nth(0).click(T))
  await step('правка имени', async () => {
    await page.click('.ps-head .ps-name .ps-editable', T)
    await page.keyboard.press('Meta+a')
    await page.keyboard.type('Стендовый герой')
    await page.click('.ps-toolbar-hint', T)
  })
  await step('правка умения', async () => {
    const el = page.locator('.ps-features .ps-editable.ps-ml').nth(0)
    await el.click(T)
    await page.keyboard.press('End')
    await page.keyboard.type(' — дописано')
    await page.click('.ps-toolbar-hint', T)
  })
  await step('Escape в правке', async () => {
    // поле КД перекрыто прозрачной панелью блока — фокус без мыши
    await page.locator('.ps-stat .ps-editable').nth(0).focus(T)
    await page.keyboard.type('99')
    await page.keyboard.press('Escape')
  })
  await step('перетащить блок', () => page.dragAndDrop('.ps-slot-grip >> nth=0', '.ps-col >> nth=2', { ...T, force: true }))
  await step('перетащить в начало', () =>
    page.dragAndDrop('.ps-col >> nth=2 >> .ps-slot-grip >> nth=-1', '.ps-col >> nth=0 >> .ps-slot >> nth=0', {
      ...T,
      force: true,
      targetPosition: { x: 40, y: 4 },
    }),
  )
  await step('линовка выкл', () => page.click('button[data-tour="print-lined"]', T))
  await step('готово', () => page.click('button[data-tour="print-setup"]', T))
  await step('сброс', () => page.click('.ps-toolbar button[title="Вернуть исходный текст и расстановку"]', T))
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--disable-accelerated-2d-canvas'],
})
const results = []
for (const base of bases) {
  const out = {}
  const errs = []
  for (const hero of HEROES) {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } })
    const page = await ctx.newPage()
    await page.addInitScript(() => {
      let s = 12345
      Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647
      window.print = () => (window.__printed = (window.__printed ?? 0) + 1)
      window.confirm = () => true
    })
    await page.route('**/*', (r) => {
      const req = r.request()
      const u = new URL(req.url())
      if (!['GET', 'HEAD'].includes(req.method())) return r.abort()
      if (u.pathname === '/api/auth/me') return r.fulfill({ status: 404, body: '{}' })
      if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/media/')) return serve(r)
      return r.continue()
    })
    page.on('pageerror', (e) => errs.push(hero.slice(0, 4) + ': ' + e.message))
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
    const name = (s) => `${hero.slice(0, 4)} ${String(++n).padStart(2, '0')} ${s}`
    const step = async (label, fn) => {
      try {
        await fn()
        await page.waitForTimeout(500)
        await idle()
        out[name(label)] = await snap(page)
      } catch (e) {
        out[name(label)] = 'нет: ' + String(e.message).split('\n')[0].slice(0, 80)
      }
    }
    await page.goto(`${base}/characters/${hero}/print`, { waitUntil: 'load', timeout: 120000 })
    await idle()
    await page.waitForTimeout(1500)
    out[name('начало')] = await snap(page)
    try {
      await scenario(page, step)
    } catch (e) {
      out[hero + ' сбой'] = String(e.message).split('\n')[0]
    }
    await ctx.close()
  }
  const missing = Object.values(out).filter((v) => v.startsWith('нет')).length
  console.log(base, Object.keys(out).length, 'состояний, пропущено', missing, errs.length ? errs.slice(0, 5) : 'без ошибок')
  results.push(out)
}
await browser.close()
if (process.env.PRINTCHECK_DUMP) {
  const fs = await import('node:fs')
  results.forEach((r, i) => fs.writeFileSync(`${process.env.PRINTCHECK_DUMP}/run${i}.json`, JSON.stringify(r, null, 1)))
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
