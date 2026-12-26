/**
 * Официальная кампания в браузере: все акты на телефоне и компьютере, ошибки страницы, вылезшие за край блоки, снимки.
 *
 *   PLAYWRIGHT=<путь к playwright-core> node scripts/official/look.mjs <адрес dev-сервера> <id> <папка снимков> [id сцены…]
 *
 * Без списка сцен снимается начало каждого акта. В прод уходят только GET, остальное обрывается.
 */
import { createRequire } from 'node:module'
import fs from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [HOST, ID, OUT, ...SCENES] = process.argv.slice(2)
fs.mkdirSync(OUT, { recursive: true })

const audit = () => {
  const W = innerWidth
  const out = []
  const inScroll = (e) => {
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) return true
    return false
  }
  if (document.documentElement.scrollWidth > W) out.push(`страница шире экрана: ${document.documentElement.scrollWidth}`)
  for (const e of document.querySelectorAll('.qb-dossier *')) {
    const r = e.getBoundingClientRect()
    if (r.width && r.right > W + 2 && !inScroll(e)) out.push(`за краем: ${e.tagName.toLowerCase()}.${e.className} ${Math.round(r.right)}`)
  }
  return out.slice(0, 6)
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })
let bad = 0
const run = async (w) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: w > 700 ? 1000 : 844 }, isMobile: w < 700, hasTouch: w < 700 })
  await ctx.addInitScript((id) => localStorage.setItem('vantage.quests.opened', JSON.stringify([id])), ID)
  await ctx.route('**/*', (r) => (r.request().method() === 'GET' ? r.continue() : r.abort()))
  const page = await ctx.newPage()
  page.on('pageerror', (e) => {
    bad++
    console.log(w, 'ОШИБКА', e.message)
  })
  const url = (q) => `${HOST}/tools/quests/campaigns/${ID}?${q}`
  await page.goto(url('a=1'))
  await page.waitForSelector('.qb-act', { timeout: 60000 })
  const acts = await page
    .locator('.qb-camp-tabs')
    .getByText(/^Акт \d+$/)
    .count()
  const stops = Array.from({ length: acts }, (_, i) => i + 1).flatMap((a) => {
    const mine = SCENES.filter((s) => s.match(/(\d+)_/)?.[1] === String(a))
    return mine.length ? mine.map((s) => [a, s]) : SCENES.length ? [] : [[a, '']]
  })
  for (const [a, s] of stops) {
    await page.goto(url(`a=${a}${s ? `&sc=${s}` : ''}`))
    await page.waitForSelector('.qb-act')
    await page.waitForTimeout(600)
    const found = await page.evaluate(audit)
    bad += found.length
    console.log(w, `акт ${a}`, await page.locator('.qb-map-node.is-on').innerText(), found.length ? found : 'ок')
    const box = await page
      .locator(s ? `[data-scene="${s}"]` : '.qb-act')
      .evaluate((e) => ({ y: e.getBoundingClientRect().top + scrollY, h: e.getBoundingClientRect().height }))
    await page.screenshot({
      path: `${OUT}/${ID}-${a}${s && `-${s}`}-${w}.png`,
      fullPage: true,
      clip: { x: 0, y: box.y, width: w, height: Math.min(3500, box.h) },
    })
  }
}
await Promise.all([run(390), run(1440)])
await browser.close()
console.log(bad ? `замечаний: ${bad}` : 'всё чисто')
process.exitCode = bad ? 1 : 0
