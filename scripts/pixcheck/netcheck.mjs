/**
 * Сверка «сети» связей атласа (AtlasNetwork, canvas) на двух версиях кода. requestAnimationFrame подменён
 * ручным: кадры идут только по __tick(n) с меткой времени 1000/60 · номер, Math.random — с зерном,
 * поэтому раскладка и камера на обеих версиях совпадают до пикселя. Снимок — canvas.toDataURL().
 * Сценарий: раскладка, наведение, щелчок по узлу, колесо, перетаскивание фона, «Скрыть мелкие», «Вся сеть», «Встряхнуть».
 * У одной и той же версии между прогонами бывает шум сглаживания в единицы пикселей — поэтому различия
 * печатаются числом отличающихся пикселей и наибольшей разницей канала.
 * В прод уходят только GET (через общий кэш); всё остальное обрывается.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/netcheck.mjs <старый> <новый> [/адрес]
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const [OLD, NEW, PATH = '/settings/f0154e65-9f27-49eb-a951-025ef97ba4fd?tab=graph'] = process.argv.slice(2)
const cache = new Map()
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })

async function run(base) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } })
  await ctx.addInitScript(`(() => {
    let s = 12345
    Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
    let q = [], frame = 0, id = 0
    window.requestAnimationFrame = (cb) => { q.push([++id, cb]); return id }
    window.cancelAnimationFrame = (x) => { q = q.filter(([i]) => i !== x) }
    window.__tick = (n) => { for (let k = 0; k < n; k++) { const run = q; q = []; frame++; for (const [, cb] of run) cb(frame * 1000 / 60) } }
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
  // прогрев: dev-сервер при первом заходе может пересобрать зависимости и перезагрузить страницу
  await page.goto(base + PATH, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  await page.goto(base + PATH, { waitUntil: 'networkidle' })
  await page.waitForSelector('.atlas-net-canvas', { state: 'attached', timeout: 20000 })
  await page.waitForTimeout(500)
  // холст ниже первого экрана — прокручиваем, чтобы мышь попадала в него целиком
  await page.$eval('.atlas-net-canvas', (c) => window.scrollBy(0, c.getBoundingClientRect().top - 100))
  const out = {}
  const tick = (n) => page.evaluate((k) => window.__tick(k), n)
  const snap = async (name, n = 30) => {
    await tick(n)
    out[name] = await page.evaluate(() => document.querySelector('.atlas-net-canvas').toDataURL())
    out[name + ' url'] = new URL(page.url()).search
  }
  const box = await page.$eval('.atlas-net-canvas', (c) => {
    const r = c.getBoundingClientRect()
    return { x: r.left, y: r.top, w: r.width, h: r.height }
  })
  const cx = box.x + box.w / 2
  const cy = box.y + box.h / 2
  await snap('кадр 1', 1)
  await snap('кадр 60', 59)
  await snap('раскладка', 600)
  // наведение и щелчок: точка под курсором ищется по сетке от центра
  let hit = null
  for (let r = 0; r < 300 && !hit; r += 6) {
    for (const [dx, dy] of [
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ]) {
      await page.mouse.move(cx + dx, cy + dy)
      if ((await page.$eval('.atlas-net-canvas', (c) => c.style.cursor)) === 'pointer') {
        hit = [cx + dx, cy + dy]
        break
      }
    }
  }
  out['узел найден'] = String(!!hit)
  await snap('наведение')
  if (hit) {
    await page.mouse.down()
    await page.mouse.up()
    await snap('щелчок', 120)
    await page.mouse.move(hit[0], hit[1])
    await page.mouse.down()
    await page.mouse.move(hit[0] + 60, hit[1] + 40, { steps: 4 })
    await page.mouse.up()
    await snap('узел перетащен', 60)
  }
  await page.mouse.move(box.x + 40, box.y + box.h - 40)
  await page.mouse.wheel(0, -300)
  await snap('колесо')
  await page.mouse.down()
  await page.mouse.move(box.x + 140, box.y + box.h - 100, { steps: 4 })
  await page.mouse.up()
  await snap('фон перетащен')
  for (const label of ['Скрыть мелкие', 'Вся сеть', 'Встряхнуть', 'Показать мелкие']) {
    await page.getByRole('button', { name: label }).click()
    await snap(label, 30)
    await snap(label + ' +120', 120)
  }
  out['ошибки'] = errors.join('\n')
  await ctx.close()
  return out
}

const A = await run(OLD)
const B = await run(NEW)
// сколько пикселей разные и насколько (у одной и той же версии бывает шум сглаживания в несколько пикселей)
const pix = await browser.newPage()
const pixDiff = (a, b) =>
  pix.evaluate(
    async ([a, b]) => {
      const load = async (src) => {
        const im = new Image()
        im.src = src
        await im.decode()
        const c = document.createElement('canvas')
        c.width = im.width
        c.height = im.height
        const g = c.getContext('2d')
        g.drawImage(im, 0, 0)
        return g.getImageData(0, 0, c.width, c.height).data
      }
      const [x, y] = [await load(a), await load(b)]
      let n = 0
      let max = 0
      for (let i = 0; i < x.length; i += 4) {
        const d = Math.max(...[0, 1, 2, 3].map((j) => Math.abs(x[i + j] - y[i + j])))
        if (d) n++
        if (d > max) max = d
      }
      return `пикселей ${n}, наибольшая разница ${max}`
    },
    [a, b],
  )
let diff = 0
for (const k of Object.keys({ ...A, ...B })) {
  if (A[k] === B[k]) continue
  diff++
  const both = A[k]?.startsWith('data:') && B[k]?.startsWith('data:')
  console.log('РАЗЛИЧИЕ', k, both ? await pixDiff(A[k], B[k]) : `${A[k]} против ${B[k]}`)
}
console.log('состояний', Object.keys(A).length, 'различий', diff, '| узел найден', A['узел найден'])
console.log('ошибки старый:', A['ошибки'] || 'нет', '| новый:', B['ошибки'] || 'нет')
await browser.close()
