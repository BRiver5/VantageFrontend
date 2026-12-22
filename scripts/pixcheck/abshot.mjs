/**
 * Снимки страниц «до» и «после» для задач UI-кита (фаза 6): вид меняется намеренно, поэтому сверка глазами, а не «разница 0».
 *
 *   shoot <база> <папка> <адрес[#селектор[@клик]]>…  — снять адреса с одного dev-сервера в папку (01.png, 02.png…)
 *   pair  <папка-до> <папка-после> <итог.png>         — склеить пары до/после в один столбец (для docs/ui-kit/<раздел>.jpg)
 *
 * Вход подставной (admin), свои списки пусты, всё, кроме GET, обрывается: dev-прокси ведёт /api в прод.
 * Ширина: UI_W (по умолчанию 1400; 390 — телефон).
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/abshot.mjs …
 */
import fs from 'fs'
import { createRequire } from 'module'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT)
const [mode, ...args] = process.argv.slice(2)
const W = Number(process.env.UI_W ?? 1400)
const USER = {
  id: 'u-test',
  email: 'test@example.com',
  nickname: 'tester',
  display_name: 'Тестер',
  avatar_url: null,
  bio: '',
  role: 'admin',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  last_login_at: null,
  preferences: {},
}
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })

if (mode === 'shoot') {
  const [base, dir, ...routes] = args
  fs.mkdirSync(dir, { recursive: true })
  const ctx = await browser.newContext({ viewport: { width: W, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' })
  await ctx.addInitScript(() => localStorage.setItem('vantage-access-token', 'x'))
  await ctx.route('**/*', async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    if (req.method() !== 'GET' && req.method() !== 'HEAD') return route.abort()
    if (!u.pathname.startsWith('/api')) return route.continue()
    if (u.pathname === '/api/auth/me') return route.fulfill({ json: USER })
    // подставной токен прод не примет: 401 разлогинил бы страницу
    if (u.pathname.startsWith('/api/me/')) return route.fulfill({ json: { items: [], total: 0 } })
    const res = await route.fetch({ headers: { ...req.headers(), authorization: '' } }).catch(() => null)
    if (!res) return route.abort()
    return route.fulfill({ response: res, status: res.status() === 401 ? 404 : res.status() })
  })
  let i = 0
  for (const r of routes) {
    const page = await ctx.newPage()
    const [path, sel] = r.split('#')
    await page.goto(base + path, { waitUntil: 'load', timeout: 60000 })
    await page.waitForTimeout(2500)
    await page.addStyleTag({ content: '.tour-toast{display:none!important}' })
    if (sel) {
      const [s, click] = sel.split('@')
      const el = page.locator(s).first()
      if (await el.count()) {
        await el.evaluate((e) => e.scrollIntoView({ block: 'center' }))
        await page.waitForTimeout(300)
        if (click !== undefined) {
          await el.click().catch(() => {})
          await page.waitForTimeout(600)
        }
      } else console.log(`  нет ${s} на ${path}`)
    }
    const name = `${String(++i).padStart(2, '0')}.png`
    await page.screenshot({ path: `${dir}/${name}` })
    fs.appendFileSync(`${dir}/index.txt`, `${name} ${r}\n`)
    console.log(name, r)
    await page.close()
  }
} else if (mode === 'pair') {
  const [before, after, out] = args
  const names = fs
    .readdirSync(after)
    .filter((n) => n.endsWith('.png') && fs.existsSync(`${before}/${n}`))
    .sort()
  const img = (p) => `data:image/png;base64,${fs.readFileSync(p).toString('base64')}`
  const rows = names.map(
    (n) =>
      `<div class="r"><figure><figcaption>до · ${n}</figcaption><img src="${img(`${before}/${n}`)}"></figure><figure><figcaption>после</figcaption><img src="${img(`${after}/${n}`)}"></figure></div>`,
  )
  const page = await browser.newPage({ viewport: { width: 1600, height: 600 } })
  await page.setContent(
    `<style>body{margin:0;background:#000;color:#ccc;font:13px sans-serif}.r{display:flex;gap:6px;margin-bottom:10px}figure{margin:0;width:797px}img{width:100%;display:block}</style>${rows.join('')}`,
  )
  await page.screenshot({ path: out, fullPage: true, type: out.endsWith('.jpg') ? 'jpeg' : 'png', quality: out.endsWith('.jpg') ? 70 : undefined })
  console.log(`${names.length} пар → ${out}`)
} else console.log('режим: shoot или pair')
await browser.close()
