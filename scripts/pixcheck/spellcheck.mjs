/**
 * Сверка книги заклинаний (characters/SpellBook.tsx) на двух версиях кода. Стенд — страница
 * scripts/pixcheck/sb-harness/index.html: SpellBook на поддельном листе и каталоге из 12 заклинаний,
 * всё, что книга просит у листа (ячейки, броски, сотворение, подготовка, запись в книгу), пишется в #log.
 * Виды: обычный, вкладками, подготовка из книги и из списка, ячейки у сервера, сотворение через сервер.
 * В каждом — звёзды ячеек (клик и Enter), попап каждой карточки и все его кнопки, подготовка
 * карточками, окно добавления (поиск, выбор, оплата), вычёркивание с подтверждением и без.
 * После каждого шага — разметка body (с порталами попапов) и журнал.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/spellcheck.mjs <старый> <новый>
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const bases = process.argv.slice(2)

const VIEWS = process.env.SPELLCHECK_VIEWS
  ? process.env.SPELLCHECK_VIEWS.split(',')
  : ['', '?tabbed=1', '?prep=book', '?prep=list&tabbed=1', '?prep=list', '?locked=1&prep=book', '?cast=1', '?cast=1&tabbed=1&locked=1', '?prep=book&pay=0']

async function scenario(page, view, out) {
  let n = 0
  const shot = async (name) => {
    await page.waitForTimeout(120)
    out[`${view || 'обычный'} ${String(++n).padStart(3, '0')} ${name}`] = await page.evaluate(
      () => document.getElementById('log').textContent + '|DOM ' + document.body.innerHTML.replace(/<script[^>]*>.*?<\/script>/g, ''),
    )
  }
  // шаг, которого в этом виде нет, — тоже снимок (с пометкой), чтобы разница в наличии была видна
  const step = async (name, fn) => {
    try {
      await fn()
      await shot(name)
    } catch (e) {
      out[`${view || 'обычный'} ${String(++n).padStart(3, '0')} ${name}`] = 'нет: ' + String(e.message).split('\n')[0].slice(0, 80)
    }
  }
  const quick = { timeout: 600 }
  const closeModal = async () => {
    if (await page.$('.cw-modal-layer')) {
      await page.keyboard.press('Escape')
      await page.waitForTimeout(80)
    }
  }
  const tabs = async () => (await page.$$('.cw-book-tabs button')).length

  await shot('начало')
  // звёзды ячеек
  for (const i of [0, 0, 3, 5]) await step(`звезда ${i}`, () => page.locator('.cw-star').nth(i).click(quick))
  await step('звезда Enter', async () => {
    await page.locator('.cw-star').nth(1).focus(quick)
    await page.keyboard.press('Enter')
  })
  await step('звезда пробел', () => page.keyboard.press(' '))

  // карточки: каждую открыть, нажать в попапе каждую кнопку по очереди (попап заново)
  const cardsHere = async () => page.$$eval('.cw-scard b', (bs) => bs.map((b) => b.textContent))
  const visitCards = async (label) => {
    for (const name of await cardsHere()) {
      await step(`${label} попап ${name}`, () => page.click(`.cw-scard:has(b:text-is("${name}"))`, quick))
      const count = await page.locator('.cw-modal button').count()
      await closeModal()
      // с конца: сначала кнопки сотворения, потом «Отложить» и прочее (они меняют состав попапа)
      for (let i = count - 1; i >= 0; i--) {
        await step(`${label} ${name}: кнопка ${i}`, async () => {
          await page.click(`.cw-scard:has(b:text-is("${name}"))`, quick)
          const b = page.locator('.cw-modal button').nth(i)
          out[`${view || 'обычный'} ${String(n + 1).padStart(3, '0')} подпись`] = await b.evaluate((el) => el.outerHTML)
          await b.click(quick)
        })
        await closeModal()
      }
    }
  }
  if (await tabs()) {
    const count = await tabs()
    for (let t = 0; t < count; t++) {
      await step(`вкладка ${t}`, () => page.locator('.cw-book-tabs button').nth(t).click(quick))
      await visitCards(`вкл ${t}`)
    }
  } else await visitCards('')

  // подготовка
  await step('режим подготовки', () => page.click('.cw-prep-btn[aria-pressed]', quick))
  for (const name of await cardsHere()) await step(`подготовка ${name}`, () => page.click(`.cw-scard:has(b:text-is("${name}"))`, quick))
  await step('подготовка готово', () => page.click('.cw-prep-btn[aria-pressed]', quick))
  await step('сигнал отдыха', () => page.click('#signal', quick))
  await step('подготовка готово 2', () => page.click('.cw-prep-btn[aria-pressed]', quick))

  // окно добавления
  await step('добавить: окно', () => page.click('.cw-prep-btn:not([aria-pressed])', quick))
  await step('добавить: поиск «о»', () => page.fill('.cw-prep-search input', 'о', quick))
  await step('добавить: поиск пусто', () => page.fill('.cw-prep-search input', 'жжж', quick))
  await step('добавить: поиск сброс', () => page.fill('.cw-prep-search input', '', quick))
  for (const i of [0, 1, 2, 1]) await step(`добавить: отметить ${i}`, () => page.locator('.cw-prep-row').nth(i).click(quick))
  await step('добавить: оплата', () => page.click('.cw-prep-pay input', quick))
  await step('добавить: отправить', () => page.click('.cw-modal .cw-next', quick))
  await closeModal()

  // вычеркнуть: отказ и согласие
  for (const accept of [false, true]) {
    await step(`вычеркнуть ${accept ? 'да' : 'нет'}`, async () => {
      page.once('dialog', (d) => (accept ? d.accept() : d.dismiss()))
      await page.click('.cw-scard:has(b:text-is("Волшебная стрела"))', quick)
      await page.click('.cw-modal button[title^="Вычеркнуть"], .cw-modal button[title^="Убрать"]', quick)
    })
    await closeModal()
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
  for (const view of VIEWS) {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } })
    const page = await ctx.newPage()
    await page.route('**/*', (r) => {
      const req = r.request()
      if (!['GET', 'HEAD'].includes(req.method())) return r.abort()
      if (new URL(req.url()).pathname.startsWith('/api/')) return r.fulfill({ status: 404, contentType: 'application/json', body: '{"detail":"нет"}' })
      return r.continue()
    })
    page.on('pageerror', (e) => errs.push(e.message))
    await page.goto(base + '/scripts/pixcheck/sb-harness/index.html' + view, { waitUntil: 'networkidle' })
    await page.waitForSelector('.cw-scard')
    try {
      await scenario(page, view, out)
    } catch (e) {
      out[view + ' сбой'] = String(e.message).split('\n')[0]
    }
    process.stderr.write(`${base} ${view || 'обычный'}: ${Object.keys(out).length}\n`)
    await ctx.close()
  }
  const missing = Object.values(out).filter((v) => v.startsWith('нет')).length
  console.log(base, Object.keys(out).length, 'состояний, пропущено', missing, errs.length ? errs : 'без ошибок')
  results.push(out)
}
await browser.close()
if (process.env.SPELLCHECK_DUMP) {
  const fs = await import('node:fs')
  results.forEach((r, i) => fs.writeFileSync(`${process.env.SPELLCHECK_DUMP}/run${i}.json`, JSON.stringify(r, null, 1)))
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
    console.log('  ' + k + ':\n    было  …' + x.slice(Math.max(0, i - 100), i + 150) + '\n    стало …' + y.slice(Math.max(0, i - 100), i + 150))
  }
}
