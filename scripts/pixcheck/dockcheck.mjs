/**
 * Сверка меню кубиков (DiceRoller) на двух версиях кода: разметка `.dice-dock`, сцены и итога броска
 * после каждого шага — открыть меню наведением, выбрать d6, «Больше» ×2, d20 с преимуществом, бросок,
 * закрыть итог, журнал. Math.random — с зерном; значения граней зависят от физики, поэтому итог броска
 * сравнивается без чисел (только разметка), а журнал — по формулам. Состояние «бросок» может разойтись и у одной
 * версии с самой собой: какая кость выиграла при преимуществе (is-winner / is-cracking) — тоже от физики.
 * В прод уходят только GET (через общий кэш); всё остальное обрывается.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/dockcheck.mjs <старый> <новый> [/адрес]
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [OLD, NEW, PATH = '/tools'] = process.argv.slice(2)
const cache = new Map()
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})

async function run(base) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } })
  await ctx.addInitScript(`(() => {
    let s = 12345
    Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
  })()`)
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    if (!u.pathname.startsWith('/api') && !u.pathname.startsWith('/media')) return route.continue()
    if (req.method() !== 'GET' && req.method() !== 'HEAD') return route.abort()
    const key = u.pathname + u.search
    if (!cache.has(key)) {
      const r = await route.fetch()
      cache.set(key, { status: r.status(), headers: r.headers(), body: await r.body() })
    }
    const c = cache.get(key)
    return route.fulfill({ status: c.status, headers: c.headers, body: c.body })
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(base + PATH, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  await page.goto(base + PATH, { waitUntil: 'networkidle' })
  await page.waitForSelector('.dice-dock')
  const out = {}
  const snap = async (name, wait = 600) => {
    await page.waitForTimeout(wait)
    out[name] = await page.evaluate(() =>
      [...document.querySelectorAll('.dice-dock, #dice-box-stage, .dice-reveal, [class*="dice-result"], [class*="dice-clash"]')]
        .filter((e, i, all) => !all.some((o) => o !== e && o.contains(e)))
        .map((e) => e.outerHTML.replace(/<canvas[^>]*>/g, '<canvas>'))
        .join('\n'),
    )
    // числа на гранях — от физики броска
    out[name] = out[name]
      .replace(/(dice-reveal-value[^>]*>)\d+/g, '$1#')
      .replace(/(<b[^>]*>)\d+(<\/b>)/g, '$1#$2')
      .replace(/(dq-calc[^>]*>)([^<]*)/g, (_, a, t) => a + t.replace(/\d+/g, '#'))
  }
  const row = (type) => page.locator('.dq-row').filter({ has: page.locator(`[aria-label^="Бросить "][aria-label$="d${type}"], [aria-label*="d${type} с"]`) })
  await snap('закрыто')
  await page.hover('.dice-action-bar button')
  await snap('меню', 4000)
  await row(6).hover()
  await snap('d6 выбран')
  await row(6).getByRole('button', { name: 'Больше' }).click()
  await row(6).getByRole('button', { name: 'Больше' }).click()
  await snap('d6 ×3')
  await row(20).hover()
  await row(20).getByRole('radio', { name: 'Преимущество' }).click()
  await snap('d20 преимущество')
  await row(20).locator('.dq-die').click()
  await snap('бросок', 9000)
  await page.keyboard.press('Escape')
  await page.mouse.click(700, 300)
  await snap('итог закрыт', 1500)
  await page.mouse.move(10, 10)
  await page.waitForTimeout(800)
  const j = page.locator('.dq-journal-btn')
  if (await j.count()) {
    await j.click()
    await snap('журнал')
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
