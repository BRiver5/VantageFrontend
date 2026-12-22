/**
 * Снимок комнаты на стенде (roomstand.mjs): стол мастера или игрока, в бою или нет, до и после правки.
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/roomshot.mjs <база> <файл.png> [вариант 0..3] [клик по тексту кнопки]
 */
import { createRequire } from 'module'
import { ROOM_INIT, ROOM_VARIANTS, roomRoute } from './roomstand.mjs'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT)
const [BASE, OUT, v = '0', click] = process.argv.slice(2)
const variant = ROOM_VARIANTS[Number(v)]
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' })
await ctx.addInitScript(ROOM_INIT)
await ctx.route('**/*', async (route) => {
  const req = route.request()
  const u = new URL(req.url())
  // dev-прокси ведёт /api в прод: всё, кроме GET, обрываем
  if (req.method() !== 'GET' && req.method() !== 'HEAD') return route.abort()
  if (!u.pathname.startsWith('/api') && !u.pathname.startsWith('/media')) return route.continue()
  const r = roomRoute(u, variant)
  if (r && !r.fetch) return route.fulfill(r)
  const res = await route.fetch({ url: u.origin + (r?.fetch ?? u.pathname + u.search), headers: { ...req.headers(), authorization: '' } }).catch(() => null)
  return res ? route.fulfill({ response: res }) : route.abort()
})
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(BASE + '/rooms/r1', { waitUntil: 'load' })
await page.waitForTimeout(4000)
await page.addStyleTag({ content: '.tour-toast{display:none!important}' })
if (click) {
  await page
    .getByRole('button', { name: click })
    .first()
    .click()
    .catch((e) => errors.push('click: ' + e.message.split('\n')[0]))
  await page.waitForTimeout(900)
}
await page.screenshot({ path: OUT })
console.log(`${variant.name}: skin=${await page.evaluate(() => document.documentElement.dataset.skin)}`, errors.length ? '\n' + errors.join('\n') : '')
await browser.close()
