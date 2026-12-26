/**
 * Снимки боевой карты: все этажи днём, ночью и глазами игрока.
 *
 *   PLAYWRIGHT=<путь к playwright-core> node scripts/battles/shot.mjs <адрес dev-сервера> <кампания> <карта> <папка> [вид…]
 *
 * Вид — параметры адреса: "floor=upper&dark=0". Без видов снимаются земной этаж днём и он же глазами игрока.
 * Первый запуск медленный: локальная библиотека режет картинки паков, снимок ждёт их до двух минут.
 * В прод уходят только GET.
 */
import { createRequire } from 'node:module'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT)
const [HOST, CAMPAIGN, BATTLE, OUT, ...VIEWS] = process.argv.slice(2)
fs.mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11'] })
const views = VIEWS.length ? VIEWS : ['dark=0', 'eyes=1']
await Promise.all(
  views.map(async (view) => {
    const page = await browser.newPage({ viewport: { width: 1500, height: 1350 } })
    page.on('pageerror', (e) => console.log(view, 'ОШИБКА', e.message))
    await page.route('**/api/**', (r) => (r.request().method() === 'GET' ? r.continue() : r.abort()))
    await page.goto(`${HOST}/tools/quests/campaigns/${CAMPAIGN}/map/${BATTLE}?${view}`, { timeout: 60000 })
    await page.waitForSelector('.bm-panel', { timeout: 90000 })
    // мебель на месте, когда картинки перестали грузиться; потом кадр на отрисовку
    await page.waitForLoadState('networkidle', { timeout: 120000 }).catch(() => console.log(view, 'картинки ещё грузятся, повтори снимок'))
    await page.waitForTimeout(3000)
    const missing = await page.locator('.bm-panel small').allInnerTexts()
    const file = `${OUT}/${BATTLE}-${view.replace(/\W+/g, '-')}.png`
    await page.screenshot({ path: file })
    console.log(file, missing.join(' '))
  }),
)
await browser.close()
