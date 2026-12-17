/**
 * Сверка панелей редактора кубиков (/dice): для каждого инструмента на рельсе — разметка правой
 * колонки (.dw-right-scroll) и образцы на её 2D-холстах (фигуры, узоры, шрифты, проба кисти).
 * Ещё: выбор слоя-узора (свойства слоя) и раскрытие вариантов в панелях.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/panelcheck.mjs <старый> <новый>
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const bases = process.argv.slice(2)

async function snap(page) {
  return page.evaluate(async () => {
    const root = document.querySelector('.dw-right-scroll')
    if (!root) return 'нет колонки'
    const canv = [...root.querySelectorAll('canvas')].map((c) => {
      try {
        return c.toDataURL()
      } catch {
        return 'x'
      }
    })
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(root.outerHTML + '|' + canv.join('|')))
    return [...new Uint8Array(b)]
      .slice(0, 8)
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  })
}

async function probe(page) {
  const out = {}
  const rail = await page.$$eval('nav.dw-rail button', (bs) => bs.map((b) => b.getAttribute('aria-label')))
  for (const label of rail) {
    await page.click(`nav.dw-rail button[aria-label="${label}"]`)
    await page.waitForTimeout(1200)
    out[label] = await snap(page)
    // раскрыть всё, что раскрывается в колонке (кнопки-переключатели вариантов), и снять ещё раз
    const toggles = await page.$$('.dw-right-scroll button[aria-expanded="false"]')
    for (const t of toggles.slice(0, 6)) await t.click().catch(() => {})
    if (toggles.length) {
      await page.waitForTimeout(400)
      out[label + ' (раскрыто)'] = await snap(page)
    }
  }
  // добавить узор и посмотреть свойства слоя, затем список слоёв
  await page.click('nav.dw-rail button[aria-label="Узоры"]')
  await page.waitForTimeout(300)
  const firstPattern = await page.$('.dw-right-scroll button:has(canvas)')
  if (firstPattern) {
    await firstPattern.click()
    await page.waitForTimeout(500)
    out['узор добавлен'] = await snap(page)
  }
  out['вся страница без холстов'] = await page.evaluate(async () => {
    const el = document.querySelector('.dw-page')?.cloneNode(true)
    if (!el) return 'нет'
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(el.outerHTML))
    return [...new Uint8Array(b)]
      .slice(0, 8)
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  })
  return out
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--disable-accelerated-2d-canvas'],
})
const results = []
// хрустальные наборы (панель картинки внутри) — только у админа, без входа их не открыть
const PATHS = ['/dice', '/dice?preset=wizard', '/dice?preset=bard']
for (const base of bases) {
  const all = {}
  for (const path of PATHS) {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } })
    const page = await ctx.newPage()
    // новый слой получает случайный seed (Math.random) — для сверки случайность одна и та же
    await page.addInitScript(() => {
      let s = 12345
      Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647
    })
    await page.route('**/*', (r) => (['GET', 'HEAD'].includes(r.request().method()) ? r.continue() : r.abort()))
    const errs = []
    page.on('pageerror', (e) => errs.push(e.message))
    await page.goto(base + path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1500)
    const r = await probe(page)
    for (const [k, v] of Object.entries(r)) all[path + ' ' + k] = v
    console.log(base + path, Object.keys(r).length, 'состояний', errs.length ? errs : 'без ошибок')
    await ctx.close()
  }
  results.push(all)
}
await browser.close()
if (results.length === 2) {
  const [a, b] = results
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])]
  const diff = keys.filter((k) => a[k] !== b[k])
  console.log(diff.length ? 'РАЗНИЦА: ' + diff.join(', ') : 'SAME (' + keys.length + ' состояний)')
}
