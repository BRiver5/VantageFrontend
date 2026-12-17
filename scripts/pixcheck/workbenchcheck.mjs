/**
 * Сверка всей страницы редактора кубиков (/dice) на двух версиях кода: разметка .dw-page и 2D-холсты
 * (грань, образцы в колонках; 3D-превью не сверяется) после действий пользователя. На компьютере —
 * вкладки кубиков, грани, «рисовать на», перенос оформления, свет, клавиши, мазок кистью, отмена
 * и повтор, «Сохранить» без входа, «Новый». На телефоне (390×844) — шторки, инструменты, меню, крупный кубик.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/workbenchcheck.mjs <старый> <новый>
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const bases = process.argv.slice(2)

async function snap(page) {
  return page.evaluate(async () => {
    const root = document.querySelector('.dw-page')
    if (!root) return 'нет страницы'
    const canv = [...root.querySelectorAll('canvas')]
      .filter((c) => !c.closest('.dw-orb, .dw-mini'))
      .map((c) => {
        try {
          return c.toDataURL()
        } catch {
          return 'x'
        }
      })
    // разметка целиком — чтобы при расхождении показать, где оно; холсты — хешем
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canv.join('|')))
    const hash = [...new Uint8Array(b)]
      .slice(0, 8)
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
    return root.outerHTML + '|холсты ' + hash
  })
}

const wait = (page, ms = 400) => page.waitForTimeout(ms)

async function desktop(page, out) {
  const shot = async (name, ms) => {
    await wait(page, ms)
    out[name] = await snap(page)
  }
  await shot('начало', 300)
  for (const d of ['d4', 'd6', 'd8', 'd10', 'd12', 'd100', 'd20']) {
    const tab = await page.$(`.dw-dice button:has-text("${d}")`)
    if (!tab) continue
    await tab.click()
    await shot('кубик ' + d)
  }
  for (const [label, n] of [
    ['Следующая грань', 2],
    ['Предыдущая грань', 1],
  ])
    for (let i = 0; i < n; i++) {
      await page.click(`button[aria-label="${label}"]`)
      await shot(`${label} ${i + 1}`)
    }
  const scopes = await page.$$eval('.dw-scope button', (bs) => bs.map((b) => b.textContent))
  for (const s of scopes) {
    await page.click(`.dw-scope button:has-text("${s}")`)
    await shot('на: ' + s)
  }
  await page.click('.dw-scope button >> nth=1')
  await page.click('.dw-copy > button')
  await shot('перенос открыт')
  await page.click('.dw-copy-dice input >> nth=0')
  await shot('перенос без первого')
  await page.click('.dw-copy-box button.dw-link')
  await shot('перенос закрыт')
  const opts = await page.$$eval('.dw-left-rows select option', (os) => os.map((o) => o.value))
  if (opts[1]) {
    await page.selectOption('.dw-left-rows select', opts[1])
    await shot('свет 2')
  }
  await page.click('.dw-left-rows input[type="checkbox"]')
  await shot('не вращать')
  // фокус остался в поле (галочка, список) — там клавиши молчат
  await page.evaluate(() => document.activeElement?.blur())
  for (const k of ['e', ']', ']', '[', 'p', 'n', 'c', 'g', 's', 'v', 'b']) {
    await page.keyboard.press(k)
    await shot('клавиша ' + k, 250)
  }
  // мазок кистью по грани
  const box = await page.locator('.dw-board canvas').first().boundingBox()
  if (box) {
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    await page.mouse.move(cx - 60, cy - 20)
    await page.mouse.down()
    for (let i = 1; i <= 12; i++) await page.mouse.move(cx - 60 + i * 10, cy - 20 + Math.sin(i) * 15)
    await page.mouse.up()
    await shot('мазок', 600)
    await page.keyboard.press('Control+z')
    await shot('отмена клавишей', 600)
    await page.keyboard.press('Control+Shift+z')
    await shot('повтор клавишей', 600)
    await page.click('button[aria-label="Отменить"]')
    await shot('отмена кнопкой', 600)
    await page.click('button[aria-label="Повторить"]')
    await shot('повтор кнопкой', 600)
    await page.keyboard.press('v')
    await page.mouse.click(cx, cy - 20)
    await shot('выбор слоя', 500)
    await page.keyboard.press('Delete')
    await shot('слой удалён клавишей', 500)
  }
  await page.click('.dw-top-actions button:has-text("Сохранить")')
  await shot('сохранить без входа', 300)
  await page.click('.dw-top-actions button:has-text("Новый")')
  await shot('новый набор', 600)
}

async function phone(page, out) {
  const shot = async (name, ms) => {
    await wait(page, ms)
    out[name] = await snap(page)
  }
  await shot('начало', 300)
  await page.click('button[aria-label="Кубик и наборы"]')
  await shot('шторка кубика')
  await page.click('.dw-dice button >> nth=1')
  await shot('шторка: d6')
  await page.click('button[aria-label="Спрятать настройки"]')
  await shot('шторка закрыта')
  const tools = await page.$$eval('nav.dw-tools button', (bs) => bs.map((b) => b.getAttribute('aria-label')).filter((l) => l !== 'Кубик и наборы'))
  for (const t of tools) {
    await page.click(`nav.dw-tools button[aria-label="${t}"]`)
    await shot('инструмент ' + t)
  }
  await page.click(`nav.dw-tools button[aria-label="${tools[tools.length - 1]}"]`)
  await shot('повторное нажатие прячет')
  const scopes = await page.$$eval('.dw-scope button', (bs) => bs.map((b) => b.textContent))
  for (const s of scopes) {
    await page.click(`.dw-scope button:has-text("${s}")`)
    await shot('на: ' + s)
  }
  await page.click('button[aria-label="Ещё"]')
  await shot('меню')
  await page.click('.dw-menu button:has-text("Сохранить")')
  await shot('меню: сохранить', 300)
  await page.click('.dw-mini-toggle')
  await shot('кубик крупно')
  await page.click('.dw-mini-toggle')
  await shot('кубик мелко')
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--disable-accelerated-2d-canvas'],
})
const RUNS = [
  ['/dice', { width: 1400, height: 900 }, desktop],
  ['/dice?preset=wizard', { width: 1400, height: 900 }, desktop],
  ['/dice', { width: 390, height: 844 }, phone],
  ['/dice?preset=bard', { width: 390, height: 844 }, phone],
]
const results = []
for (const base of bases) {
  const all = {}
  for (const [path, viewport, run] of RUNS) {
    const ctx = await browser.newContext({ viewport })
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
    // предложение тура (вне .dw-page) перекрывает нижние кнопки телефона
    await page.addStyleTag({ content: '.tour-toast { display: none !important }' })
    await page.waitForTimeout(1500)
    const out = {}
    try {
      await run(page, out)
    } catch (e) {
      out['сбой'] = String(e.message).split('\n')[0]
    }
    const tag = `${path} ${viewport.width}`
    for (const [k, v] of Object.entries(out)) all[tag + ' ' + k] = v
    console.log(base + ' ' + tag, Object.keys(out).length, 'состояний', errs.length ? errs : 'без ошибок', out['сбой'] ?? '')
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
  for (const k of diff.slice(0, 3)) {
    const x = a[k] ?? ''
    const y = b[k] ?? ''
    let i = 0
    while (i < x.length && x[i] === y[i]) i++
    console.log('  ' + k + ':\n    было  …' + x.slice(Math.max(0, i - 80), i + 120) + '\n    стало …' + y.slice(Math.max(0, i - 80), i + 120))
  }
}
