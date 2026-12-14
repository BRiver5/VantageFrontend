/**
 * Портреты официальных наборов кубиков: public/assets/dice/portraits/<id>.webp.
 * Копия набора класса в профиле показывает портрет оригинала (по origin), свои наборы
 * снимаются при сохранении в редакторе (src/dice/design/portrait.ts).
 *
 * Перезапуск, когда поменялся набор в vantageserver/data/dice_sets:
 *   npm run dev -- --port 5199                      (в другом окне)
 *   npx -p playwright-core node scripts/dice/portraits.mjs ../vantageserver/data/dice_sets
 * Нужен установленный Google Chrome (снимает WebGL).
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright-core')

const dir = process.argv[2] ?? '../vantageserver/data/dice_sets'
const base = process.env.DEV_URL ?? 'http://localhost:5199'
const out = path.resolve('public/assets/dice/portraits')
fs.mkdirSync(out, { recursive: true })

const sets = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-angle=metal'] })
const page = await browser.newPage()
await page.goto(base, { waitUntil: 'domcontentloaded' })
for (const set of sets) {
  const url = await page.evaluate(async (data) => {
    const [{ snapshotDesign }, { sanitizeDesign }] = await Promise.all([import('/src/dice/design/portrait.ts'), import('/src/dice/design/sanitize.ts')])
    return snapshotDesign(sanitizeDesign(data))
  }, set.data)
  const bytes = Buffer.from(url.split(',')[1], 'base64')
  fs.writeFileSync(path.join(out, `${set.id}.webp`), bytes)
  console.log(set.id, Math.round(bytes.length / 1024), 'КБ')
}
await browser.close()
