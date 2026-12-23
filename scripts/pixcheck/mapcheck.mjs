/**
 * Сверка редактора карты мира (/homebrew/:id/map) до и после правок. Разметка может меняться как угодно:
 * инструменты включаются клавишами, сравниваются холст, векторный слой и то, что ушло бы на сервер.
 *
 * Мир — подставной, из папки-образца (map.json — карта, рядом файлы её слоёв). В прод уходят только GET;
 * загрузка картинок и сохранение отвечаются здесь же и никуда не отправляются.
 *
 *   снять:    PLAYWRIGHT=… CHROME=… node scripts/pixcheck/mapcheck.mjs <адрес> <образец> <папка снимков>
 *   сравнить: node scripts/pixcheck/mapcheck.mjs --diff <папка старых> <папка новых>
 */
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fakeSite } from './mapfake.mjs'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const args = process.argv.slice(2)
const launch = () =>
  chromium.launch({
    executablePath: process.env.CHROME,
    headless: true,
    args: process.env.SOFT ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--ignore-gpu-blocklist'],
  })
const sha = (x) => createHash('sha256').update(x).digest('hex').slice(0, 12)

if (args[0] === '--diff') await diff(args[1], args[2])
else await take(args[0], args[1], args[2])

async function take(base, fixture, dir) {
  fs.mkdirSync(dir, { recursive: true })
  const browser = await launch()
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 })
  const site = await fakeSite(ctx, { map: JSON.parse(fs.readFileSync(path.join(fixture, 'map.json'), 'utf8')), files: fixture })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const out = {}
  let n = 0
  const vecPng = () => page.evaluate(() => [...document.querySelectorAll('.wm-world > canvas')].at(-1).toDataURL().split(',')[1])
  /** рельеф и векторы — прямо с холстов: размер и сдвиг карты на экране не важны */
  const snap = async (name) => {
    await page.waitForFunction(() => !document.querySelector('.wm-busy:not(.wm-notice) .spin'), null, { timeout: 60000 })
    await page.waitForTimeout(700)
    let png = await vecPng()
    for (let i = 0; i < 8; i++) {
      await page.waitForTimeout(300)
      const next = await vecPng()
      if (next === png) break
      png = next
    }
    const file = `${String(n++).padStart(2, '0')}-${name.replace(/[^\wа-я]+/gi, '_')}.png`
    fs.writeFileSync(path.join(dir, file), Buffer.from(png, 'base64'))
    out[name] = { file, vec: sha(png) }
  }
  /** точка карты (доли) → экран */
  const at = async (fx, fy) => {
    const r = await page.$eval('.wm-world', (e) => {
      const b = e.getBoundingClientRect()
      return [b.x, b.y, b.width, b.height]
    })
    return [r[0] + fx * r[2], r[1] + fy * r[3]]
  }
  const stroke = async (pts, button = 'left') => {
    // одинаковая случайность у каждого мазка, что бы ни делал интерфейс до него
    await page.evaluate(() => window.__reseed())
    await page.mouse.move(...(await at(...pts[0])))
    await page.mouse.down({ button })
    for (const p of pts.slice(1)) await page.mouse.move(...(await at(...p)), { steps: 6 })
    await page.mouse.up({ button })
  }
  await page.goto(base + '/homebrew/w-test/map', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.wm-stage', { timeout: 60000 })
  // холст одного размера в любой раскладке: иначе мазки попадут в карту с другим округлением
  await page.addStyleTag({ content: '.wm-stage { position: fixed !important; inset: 0 auto auto 0; width: 1000px; height: 700px; z-index: 9999 }' })
  await page.waitForTimeout(4000)
  await snap('старт')
  const keys = ['b', 'w', 'm', 'f', 'd', 'n', 'j', 's', 'h', 'r', 'i', 'q', 'o', 'g', 'c', 'k', 'u']
  for (const [i, key] of keys.entries()) {
    await page.keyboard.press('Escape')
    await page.keyboard.press(key)
    const y = 0.15 + (i % 6) * 0.11
    const x = 0.25 + Math.floor(i / 6) * 0.17
    await stroke(key === 'i' || key === 'q' ? [[0.45, 0.5]] : [[x, y], [x + 0.06, y + 0.04], [x + 0.13, y + 0.01]])
    await snap('инструмент ' + key)
  }
  await page.keyboard.press('Escape')
  await page.keyboard.press('m')
  await stroke([[0.4, 0.4], [0.55, 0.45]], 'right')
  await snap('правая кнопка стирает')
  for (let i = 0; i < 4; i++) await page.keyboard.press('Control+z')
  await snap('отмена 4')
  await page.keyboard.press('Control+Shift+z')
  await page.keyboard.press('Control+y')
  await snap('повтор 2')
  await page.keyboard.press('Control+s')
  for (let i = 0; i < 60 && !site.saved(); i++) await page.waitForTimeout(500)
  const saved = site.saved()
  out.save = saved ? { fields: Object.keys(saved.map).sort(), map: saved.map, pages: saved.pages } : null
  out.masks = site.uploads.filter((u) => /mask|height/.test(u.name)).map((u) => u.name + ' ' + sha(u.body)).sort()
  out.errors = errors
  fs.writeFileSync(path.join(dir, 'out.json'), JSON.stringify(out, null, 1))
  console.log('состояний', n, '| сохранено:', !!saved, '| ошибки:', errors.join('\n') || 'нет')
  await browser.close()
}

async function diff(a, b) {
  const A = JSON.parse(fs.readFileSync(path.join(a, 'out.json'), 'utf8'))
  const B = JSON.parse(fs.readFileSync(path.join(b, 'out.json'), 'utf8'))
  let bad = 0
  const say = (...x) => (bad++, console.log('РАЗЛИЧИЕ', ...x))
  for (const k of Object.keys(A)) {
    if (!A[k]?.file) continue
    if (A[k].vec !== B[k]?.vec) say('векторный слой:', k)
  }
  // новые id случайны, порядок загрузки файлов — тоже: сравниваем без них
  const norm = (m) => JSON.stringify(m, (k, v) => (k === 'id' ? undefined : typeof v === 'string' ? v.replace(/fx-\d+-/, '') : v))
  if (!A.save || !B.save) say('сохранение не дошло', !!A.save, !!B.save)
  else for (const f of new Set([...A.save.fields, ...B.save.fields])) if (norm(A.save.map[f]) !== norm(B.save.map[f])) say('поле карты', f, norm(A.save.map[f])?.slice(0, 120), '|', norm(B.save.map[f])?.slice(0, 120))
  if (String(A.masks) !== String(B.masks)) say('маски', A.masks, B.masks)
  if (B.errors.length) say('ошибки', B.errors)
  console.log(bad ? `различий: ${bad}` : 'совпало')
}
