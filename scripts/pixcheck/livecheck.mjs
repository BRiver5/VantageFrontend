/**
 * Сверка страницы героя (/characters/:id, pages/CharacterEditorPage.tsx) на двух версиях кода.
 * Герои — публичные листы прода; GET уходят на прод без токена, а ответы запоминаются в самом
 * скрипте, так что обе версии видят одни и те же данные. /api/auth/me подменяется: владелец листа,
 * админ, чужой игрок или гость. Любая запись (POST, PATCH…) обрывается — автосохранение, отдых,
 * копия и действия движка заканчиваются ошибкой, и сверяется, как страница её показывает.
 * Компьютер 1400×900 (шапка, меню «Ещё действия», вкладки листа, окна) и телефон 844×390 (HUD).
 * window.open подменён: печать пишет адрес в window.__opened. После шага — body и __opened.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/livecheck.mjs <старый> <новый>
 * LIVECHECK_DUMP=<папка> — сохранить снимки прогонов.
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const bases = process.argv.slice(2)

const OWNER = 'c9dfd1c7-3e7b-4039-bb23-5319312212f4'
const HEROES = ['b11424eb-0ec9-4542-8f24-a54514ae0899', 'd85dcca1-5d44-4cd1-8347-b9d84cb6c943']
const me = (id, role) => ({
  id,
  email: 'stend@example.com',
  nickname: 'stend',
  display_name: 'Стенд',
  avatar_url: null,
  bio: '',
  role,
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  last_login_at: null,
  preferences: {},
})
// таймаут клика: окно правки листа тяжёлое, страница может быть занята загрузкой
const T = { timeout: 2000 }

const RUNS = [
  { name: 'владелец, компьютер, b', hero: HEROES[0], user: me(OWNER, 'user'), phone: false },
  { name: 'владелец, компьютер, d', hero: HEROES[1], user: me(OWNER, 'user'), phone: false },
  { name: 'владелец, телефон, b', hero: HEROES[0], user: me(OWNER, 'user'), phone: true },
  { name: 'админ, компьютер, b', hero: HEROES[0], user: me('00000000-0000-0000-0000-00000000000a', 'admin'), phone: false },
  { name: 'гость, компьютер, b', hero: HEROES[0], user: null, phone: false },
  { name: 'чужой, телефон, d', hero: HEROES[1], user: me('00000000-0000-0000-0000-00000000000b', 'user'), phone: true },
]

// ответы прода: один раз на адрес, дальше — из памяти (и для второй версии тоже)
const cache = new Map()
async function serve(route) {
  const req = route.request()
  const u = new URL(req.url())
  const key = u.pathname + u.search
  if (!cache.has(key)) {
    const h = { ...req.headers() }
    delete h.authorization
    let resp
    for (let i = 0; i < 4; i++) {
      resp = await route.fetch({ headers: h })
      if (resp.status() < 500) break
    }
    // запрос с токеном, которого прод не примет: 401 разлогинил бы стенд — отвечаем «нет»
    cache.set(
      key,
      resp.status() === 401
        ? { status: 404, headers: { 'content-type': 'application/json' }, body: Buffer.from('{"detail":"нет"}') }
        : { status: resp.status(), headers: resp.headers(), body: await resp.body() },
    )
  }
  const c = cache.get(key)
  return route.fulfill({ status: c.status, headers: c.headers, body: c.body })
}

async function snap(page) {
  return page.evaluate(() => {
    // свой обход DOM: атрибуты по алфавиту (картинка ставит src лениво, и порядок в outerHTML плавает)
    const ser = (node) => {
      if (node.nodeType === 3) return node.data
      // предложение тура всплывает по таймеру — в одной версии успело, в другой нет
      if (node.nodeType !== 1 || node.tagName === 'SCRIPT' || node.classList.contains('tour-toast')) return ''
      const attrs = [...node.attributes]
        .map((a) => `${a.name}="${a.value}"`)
        .sort()
        .join(' ')
      return `<${node.tagName.toLowerCase()}${attrs ? ' ' + attrs : ''}>${[...node.childNodes].map(ser).join('')}</>`
    }
    // id из useId (_r_N_) — глобальный счётчик React: номер зависит от порядка монтирования. Нумеруем по порядку появления
    const ids = new Map()
    const dom = ser(document.body).replace(/_r_[0-9a-z]+_/g, (m) => (ids.has(m) ? ids.get(m) : (ids.set(m, `_id${ids.size}_`), ids.get(m))))
    return JSON.stringify(window.__opened ?? null) + '|DOM ' + dom
  })
}

// закрыть окна, меню и поповеры: Escape, а что не закрылось — кнопкой «Закрыть»
async function closeAll(page) {
  const open = () => page.$('.cw-modal-layer, [role="dialog"], [role="menu"], .cw-burger-item, .hud-menu-item')
  for (let i = 0; i < 3 && (await open()); i++) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
    if (!(await open())) break
    const close = await page.$(
      '.cw-modal-layer button:has-text("Закрыть"), [role="dialog"] button:has-text("Закрыть"), [role="dialog"] button[aria-label="Закрыть"]',
    )
    if (close) await close.click({ force: true, timeout: 800 }).catch(() => {})
    await page.waitForTimeout(200)
  }
}

async function desktop(page, step) {
  const menu = async (label) => {
    if (!(await page.$('.cw-burger-item'))) await page.click('button[aria-label="Ещё действия"]', T)
    await page.waitForTimeout(150)
    await page.click(`.cw-burger-item:has-text("${label}")`, T)
  }
  for (const tab of ['Магия', 'Умения', 'Характер', 'Спутники', 'Лист']) await step(`вкладка ${tab}`, () => page.click(`.cw-tab:has-text("${tab}")`, T))
  await step('магия: подготовка', async () => {
    await page.click('.cw-tab:has-text("Магия")', T)
    await page.click('.cw-prep-btn[aria-pressed]', T)
  })
  await step(
    'магия: попап',
    async () => {
      await page.click('.cw-prep-btn[aria-pressed]', T)
      await page.locator('.cw-scard').nth(1).click(T)
    },
    true,
  )
  await step('лист', () => page.click('.cw-tab:has-text("Лист")', T))
  await step('меню', () => page.click('button[aria-label="Ещё действия"]', T), true)
  await step('журнал действий', () => menu('Журнал действий'), true)
  await step('правка листа', () => menu('Правка листа'), true)
  await step('печать', () => menu('Печать листа'))
  await step('карточки заклинаний', () => menu('Карточки заклинаний'))
  await step('ссылка', () => menu('Скопировать ссылку'))
  await step('сделать копию', () => menu('Сделать копию'), false, 1500)
  await step('скопировать себе', () => menu('Скопировать себе'), false, 1500)
  await step('короткий отдых', () => page.click('.cw-mini-btn:has-text("короткий отдых")', T), true)
  await step('продолжительный отдых', () => page.click('.cw-mini-btn:has-text("продолжительный отдых")', T), false, 1500)
  await step(
    'видимость: только вы',
    async () => {
      await page.click('.cw-vis', T)
      await page.waitForTimeout(150)
      await page.click('.cw-vis-pop [role^="menuitem"]:has-text("Только")', T)
    },
    true,
    3500,
  )
  await step('повторить сохранение', () => page.click('.cw-save button:has-text("повторить")', T), false, 3500)
  await step('урон', () => page.click('.cw-hpseg-btn[aria-label="Нанести урон"], .cw-hpseg-btn:has-text("Нанести урон")', T))
  await step('журнал хитов', () => page.click('.cw-hphex-log', T), true)
  await step('действие движка', () => page.locator('.eng-action').nth(2).click(T), true, 1500)
}

async function phone(page, step) {
  // HUD анимирован и «стабильным» для Playwright не становится — клики без ожидания
  const F = { ...T, force: true }
  for (const label of ['Меню: переходы и настройки', 'Выборы', 'События', 'Журнал', 'Отдых']) {
    await step(`hud ${label}`, () => page.click(`.ghud-round[aria-label="${label}"]`, F), true)
  }
  for (const tab of ['Бой', 'Навыки', 'Сумка', 'Магия', 'Умения', 'Герой'])
    await step(`hud вкладка ${tab}`, () => page.click(`button:has(.ghud-rail-sign):has-text("${tab}")`, F), true)
  await step('hud окно героя', () => page.click('.ghud-figure', F), true)
  await step('hud ячейки', () => page.click('.ghud-slots', F), true)
  await step('hud кости хитов', () => page.click('.ghud-hd', F), true)
  await step('hud хиты', () => page.click('.cw-hphex', F), true)
  // вдохновение: всплывашка с «−/+» (запись на сервер обрывается) — без закрытия между шагами
  await step('hud вдохновение', () => page.click('.ghud-emblem[aria-label^="Вдохновение"]', F), false)
  await step('hud вдохновение +', () => page.click('.ghud-insp-pop button[aria-label="Получить вдохновение"]', F), true, 1500)
  await step('hud ещё атаки', () => page.click('.ghud-more', F), true)
  await step(
    'hud отдых: продолжительный',
    async () => {
      await page.click('.ghud-round[aria-label="Отдых"]', F)
      await page.waitForTimeout(150)
      await page.click('button:has-text("Продолжительный"), button:has-text("продолжительный")', F)
    },
    true,
    1500,
  )
  // «Новый уровень» уводит на мастер уровня — последним
  for (const label of ['Правка листа', 'Скопировать ссылку', 'Печать листа', 'Сделать копию', 'Скопировать себе', 'Новый уровень']) {
    await step(
      `hud меню: ${label}`,
      async () => {
        await page.click('.ghud-round[aria-label="Меню: переходы и настройки"]', F)
        await page.waitForTimeout(150)
        await page.click(`.hud-menu-item:has-text("${label}")`, F)
      },
      true,
      1500,
    )
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--disable-accelerated-2d-canvas'],
})
const results = []
for (const base of bases) {
  const out = {}
  const errs = []
  for (const run of RUNS.filter((r) => !process.env.LIVECHECK_RUNS || process.env.LIVECHECK_RUNS.split('|').includes(r.name))) {
    const ctx = await browser.newContext(
      run.phone ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } : { viewport: { width: 1400, height: 900 } },
    )
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base })
    const page = await ctx.newPage()
    await page.addInitScript((token) => {
      if (token) localStorage.setItem('vantage-access-token', 'fake')
      let s = 12345
      Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647
      window.open = (...a) => ((window.__opened = [...(window.__opened ?? []), a.slice(0, 2)]), null)
      window.prompt = () => null
      window.confirm = () => false
    }, !!run.user)
    await page.route('**/*', (r) => {
      const req = r.request()
      const u = new URL(req.url())
      if (!['GET', 'HEAD'].includes(req.method())) return r.abort()
      if (u.pathname === '/api/auth/me')
        return r.fulfill(run.user ? { status: 200, contentType: 'application/json', body: JSON.stringify(run.user) } : { status: 404, body: '{}' })
      if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/media/')) return serve(r)
      return r.continue()
    })
    page.on('pageerror', (e) => errs.push(run.name + ': ' + e.message))
    // запросы в полёте: waitForLoadState('networkidle') после первой загрузки уже ничего не ждёт
    let inflight = 0
    page.on('request', () => inflight++)
    page.on('requestfinished', () => inflight--)
    page.on('requestfailed', () => inflight--)
    const idle = async () => {
      for (let quiet = 0, i = 0; quiet < 3 && i < 100; i++) {
        await page.waitForTimeout(200)
        quiet = inflight <= 0 ? quiet + 1 : 0
      }
    }
    let n = 0
    const shot = async (name) => {
      out[`${run.name} ${String(++n).padStart(2, '0')} ${name}`] = await snap(page)
    }
    // modal — после снимка закрыть окна (closeAll); ждать ms, пока придёт ответ или ошибка записи
    const step = async (name, fn, modal = true, ms = 400) => {
      try {
        // клик не успел, пока страница грузилась, — ещё раз после тишины в сети; кнопки нет совсем — шаг пропущен сразу
        await fn().catch(async (e) => {
          if (inflight <= 0) throw e
          await idle()
          await fn()
        })
        // каталог (значки школ, подписи) приходит после клика: ждём тишины в сети
        await page.waitForTimeout(ms)
        await idle()
        await shot(name)
      } catch (e) {
        out[`${run.name} ${String(++n).padStart(2, '0')} ${name}`] = 'нет: ' + String(e.message).split('\n')[0].slice(0, 80)
        if (process.env.LIVECHECK_SHOTS) await page.screenshot({ path: `${process.env.LIVECHECK_SHOTS}/${run.name} ${n}.png` })
      }
      if (modal) await closeAll(page)
    }
    await page.goto(`${base}/characters/${run.hero}`, { waitUntil: 'load', timeout: 120000 })
    await idle()
    await page.waitForTimeout(2500)
    await shot('начало')
    try {
      await (run.phone ? phone : desktop)(page, step)
    } catch (e) {
      out[run.name + ' сбой'] = String(e.message).split('\n')[0]
    }
    process.stderr.write(`${base} ${run.name}: ${Object.keys(out).length}\n`)
    await ctx.close()
  }
  const missing = Object.values(out).filter((v) => v.startsWith('нет')).length
  console.log(base, Object.keys(out).length, 'состояний, пропущено', missing, errs.length ? errs.slice(0, 5) : 'без ошибок')
  results.push(out)
}
await browser.close()
if (process.env.LIVECHECK_DUMP) {
  const fs = await import('node:fs')
  results.forEach((r, i) => fs.writeFileSync(`${process.env.LIVECHECK_DUMP}/run${i}.json`, JSON.stringify(r, null, 1)))
}
if (results.length === 2) {
  const [a, b] = results
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])]
  const diff = keys.filter((k) => a[k] !== b[k])
  console.log(diff.length ? 'РАЗНИЦА: ' + diff.slice(0, 20).join(', ') : 'SAME (' + keys.length + ' состояний)')
  for (const k of diff.slice(0, 3)) {
    const x = a[k] ?? ''
    const y = b[k] ?? ''
    let i = 0
    while (i < x.length && x[i] === y[i]) i++
    console.log('  ' + k + ':\n    было  …' + x.slice(Math.max(0, i - 150), i + 150) + '\n    стало …' + y.slice(Math.max(0, i - 150), i + 150))
  }
}
