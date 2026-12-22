/**
 * Сверка редактора сцены (scene-editor/SceneEditor.tsx) на двух версиях кода. Стенд — страница
 * scripts/pixcheck/se-harness/index.html (dev-сервер отдаёт её как есть): SceneEditor в RoomProvider,
 * карта m1 с двумя объектами подменена в window.fetch, запись не уходит никуда, а window.__seMap()
 * и window.__seCanvas() отдают состояние карты и пропсы холста из дерева React. Сценарий проходит инструменты
 * (стены всех форм, пути, рельеф, вода, помещения, свет, находка, дверь, зона, правила, жетон),
 * выбор (клик, рамка, Shift, перетаскивание, кольца света, вырез стены), клавиши, колёса ПКМ, отмену,
 * окна карты и списка. После каждого шага — JSON карты, разметка .se-shell и пропсы холста MapCanvas
 * (window.__seCanvas(): вид карты, наложения редактора, класс курсора; пиксели анимированы и не сверяются).
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/scenecheck.mjs <старый> <новый>
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT)
const bases = process.argv.slice(2)

// карта 24×14 клеток на экране 1600×1000: левый верхний угол и шаг клетки (одинаковы у обеих версий)
const X0 = 90.5
const Y0 = 93
const S = (1561 - 90.5) / 24
const at = (cx, cy) => [X0 + cx * S, Y0 + cy * S]

async function snap(page) {
  return page.evaluate(async () => {
    const m = window.__seMap()
    // вырезы стен получают метку времени (wallCuts.slotsFor) — её не сверяем
    const json = JSON.stringify(m).replace(/cut~(on|in)~([^~"]+)~[0-9a-z-]+/g, 'cut~$1~$2~T')
    const shell = document.querySelector('.se-shell')
    // холст анимирован (вода, мерцание, зоны) — сверяем не пиксели, а то, что редактор отдал холсту
    const canvas = String(window.__seCanvas()).replace(/cut~(on|in)~([^~"]+)~[0-9a-z-]+/g, 'cut~$1~$2~T')
    // «есть правки / сохраняем…» зависит от того, когда сработало автосохранение (стенд его не завершает)
    const dom = (shell?.outerHTML ?? 'нет').replace(/se-state is-\w+">[^<]*</, 'se-state">…<').replace(/ disabled=""( aria-label="Сохранить")/, '$1')
    return json + '|DOM ' + dom + '|холст ' + canvas
  })
}

async function scenario(page, out) {
  const shot = async (name, ms = 350) => {
    await page.waitForTimeout(ms)
    out[name] = await snap(page)
    // подсказка (flash) живёт 2,6 с: пусть уйдёт, иначе попадёт в следующий снимок как повезёт
    await page.waitForFunction(() => !document.querySelector('.se-note'), null, { timeout: 3500 }).catch(() => {})
  }
  const tool = (label) => page.click(`.se-rail button[aria-label="${label}"]`)
  const game = async (label) => {
    await page.click('.se-rail button[aria-label^="Игровое"]')
    await page.waitForTimeout(150)
    await page.click(`[role=menu] button[aria-label="${label}"], [role=menu] button:has-text("${label}")`)
  }
  // mouse.click модификаторы не принимает — зажимаем клавиши сами
  const click = async (cx, cy, { modifiers = [], ...opts } = {}) => {
    const [x, y] = at(cx, cy)
    for (const k of modifiers) await page.keyboard.down(k)
    await page.mouse.click(x, y, opts)
    for (const k of modifiers) await page.keyboard.up(k)
    await page.waitForTimeout(380)
  }
  const dragPath = async (pts, mod) => {
    if (mod) await page.keyboard.down(mod)
    const [x0, y0] = at(...pts[0])
    await page.mouse.move(x0, y0)
    await page.mouse.down()
    for (const p of pts.slice(1)) {
      const [x, y] = at(...p)
      await page.mouse.move(x, y, { steps: 8 })
    }
    await page.mouse.up()
    if (mod) await page.keyboard.up(mod)
    await page.waitForTimeout(300)
  }
  const mode = (label) => page.click(`.se-modes button:has-text("${label}")`)

  await shot('начало')
  // стены: линией по клику, Enter — закончить
  await tool('Стены')
  await shot('стены: полоса')
  for (const p of [
    [3, 3],
    [10, 3],
    [10, 9],
    [3, 9],
    [3, 3],
  ])
    await click(...p)
  await shot('стена: черновик')
  await page.keyboard.press('Enter')
  await shot('стена линией')
  // поперечная стена — пересечения и куски
  await click(16, 1)
  await click(16, 7)
  await page.keyboard.press('Enter')
  await shot('поперечная стена')
  await mode('Прямоуг.')
  await dragPath([
    [14, 2],
    [19, 6],
  ])
  await shot('стена прямоугольником')
  await mode('Круг')
  await dragPath([
    [16, 10],
    [18, 11.5],
  ])
  await shot('стена кругом')
  await mode('От руки')
  await dragPath([
    [12, 11],
    [13, 12],
    [14, 11.5],
    [15, 12.5],
  ])
  await shot('стена от руки')
  await mode('Игровая')
  await click(20, 1)
  await click(22, 1)
  await click(22, 3)
  await page.keyboard.press('Enter')
  await shot('игровая стена')
  await page.keyboard.press('Escape')

  // пути: по кликам и от руки
  await tool('Пути')
  await click(1, 11)
  await click(4, 12)
  await click(8, 11.5)
  await page.keyboard.press('Enter')
  await shot('путь по кликам')
  await dragPath([
    [1, 6],
    [2, 7],
    [1.5, 8],
    [2.5, 9],
  ])
  await shot('путь от руки')

  // рельеф: мазок и стирание с Shift, размер кисти клавишами
  await tool('Рельеф: утёсы')
  await page.keyboard.press(']')
  await shot('рельеф: кисть больше')
  await dragPath([
    [19, 8],
    [21, 9],
    [22, 12],
  ])
  await shot('рельеф: мазок')
  await dragPath(
    [
      [21, 9],
      [21.5, 10],
    ],
    'Shift',
  )
  await shot('рельеф: стирание')

  // вода
  await tool('Вода')
  await page.keyboard.press('[')
  await dragPath([
    [12, 6],
    [13, 7],
    [12.5, 8],
  ])
  await shot('вода: мазок')

  // помещения: внутри стен — новое, повторно — снять выбор, Delete — удалить
  await tool('Помещения: крыша над стенами')
  await click(4.5, 6)
  await shot('помещение создано')
  await click(4.5, 6)
  await shot('помещение: снят выбор')
  await click(4.5, 6)
  await click(20, 12.5)
  await shot('помещение: мимо стен')
  await click(15.5, 4)
  await shot('помещение в прямоугольнике')
  await page.keyboard.press('Delete')
  await shot('помещение удалено')
  await click(4.5, 6)

  // свет, находка — сразу окно свойств
  await tool('Свет')
  await click(8, 6)
  await shot('свет поставлен')
  await page.keyboard.press('Escape')
  await shot('окно свойств закрыто')
  await game('Находка')
  await click(9, 7)
  await shot('находка')
  await page.keyboard.press('Escape')
  await game('Дверь')
  await click(10, 5)
  await click(10, 6)
  await shot('игровая дверь')
  await game('Зона')
  await click(20, 4)
  await click(22, 4)
  await click(21, 6)
  await page.keyboard.press('Enter')
  await shot('зона')
  await page.keyboard.press('Escape')
  await game('Правила местности')
  await shot('правила: полоса')
  await dragPath([
    [0.5, 0.5],
    [3.5, 0.5],
    [3.5, 1.5],
  ])
  await shot('правила: мазок')
  await game('Жетон')
  await shot('жетон: полоса')
  await click(12, 1)
  await shot('жетон без выбора')

  // объекты и мир
  await tool('Объекты')
  await shot('объекты: полоса', 1200)
  await click(13, 3)
  await shot('объекты: без ассета')
  await tool('Мир и биом')
  await shot('мир: окно', 800)

  // выбор
  await tool('Выбор')
  await click(8, 6)
  await shot('выбор: свет')
  // кольцо света: тянуть край яркого радиуса
  const [lx, ly] = at(8, 6)
  const r = S * 4 * 0.876
  await page.mouse.move(lx + r, ly)
  await page.waitForTimeout(200)
  await shot('кольцо: наведение')
  await page.mouse.down()
  await page.mouse.move(lx + r + 40, ly, { steps: 6 })
  await page.mouse.up()
  await shot('кольцо: потянули')
  await dragPath([
    [8, 6],
    [8.6, 6.4],
  ])
  await shot('свет перенесён')
  await page.keyboard.press('Control+d')
  await shot('копия')
  await page.keyboard.press('Control+g')
  await shot('группа')
  await page.keyboard.press('Delete')
  await shot('удалено')
  await page.keyboard.press('Control+z')
  await shot('отмена клавишей')
  await page.keyboard.press('Control+Shift+z')
  await shot('повтор клавишей')
  await page.click('.se-head button[aria-label="Отменить"]')
  await shot('отмена кнопкой')
  // рамка, Shift — добавить, Alt — убрать
  await dragPath([
    [0.2, 0.2],
    [11, 10],
  ])
  await shot('рамка')
  await dragPath(
    [
      [11.5, 0.2],
      [23.8, 13.8],
    ],
    'Shift',
  )
  await shot('рамка с Shift')
  await dragPath(
    [
      [13.5, 1.5],
      [19.5, 6.5],
    ],
    'Alt',
  )
  await shot('рамка с Alt')
  await page.keyboard.press('Escape')
  await shot('Escape')
  await page.keyboard.press('Control+a')
  await shot('Ctrl+A')
  await page.keyboard.press('Escape')
  // сплайн: выбрать путь, двойной клик — свойства
  await click(4, 12)
  await shot('выбор: путь')
  await page.mouse.dblclick(...at(9, 7))
  await shot('двойной клик: свойства')
  await page.keyboard.press('Escape')
  // точка стены: потянуть, Alt+клик — новая точка, Ctrl+клик — убрать
  await click(10, 6.5)
  await shot('выбор: стена')
  await dragPath([
    [10, 9],
    [11, 10],
  ])
  await shot('точка стены перенесена')
  await click(5, 9, { modifiers: ['Alt'] })
  await shot('новая точка')
  await click(11, 10, { modifiers: ['Control'] })
  await shot('точка убрана')
  await page.keyboard.press('Escape')
  // кусок стены у пересечения: щелчок — вырез, ещё раз (плюс) — вернуть
  // (поперечная стена внутри замкнутой прямоугольной — кусок, который можно убрать)
  await page.mouse.move(...at(16, 3.5))
  await shot('наведение на кусок')
  await click(16, 3.5)
  await shot('вырез')
  await page.mouse.move(...at(16, 4))
  await shot('наведение на плюс')
  await click(16, 4)
  await shot('вырез вернули')
  // кусок потянули — это перенос стены, а не вырез
  await dragPath([
    [16, 5],
    [16.6, 5.3],
  ])
  await shot('стену потянули за кусок')
  // Shift+клик — добавить к выбору
  await click(8.6, 6.4)
  await click(9, 7, { modifiers: ['Shift'] })
  await shot('Shift-клик')
  await page.keyboard.press('Escape')

  // ПКМ: стена, пространство в стенах, пусто
  await click(10, 7.5, { button: 'right' })
  await shot('ПКМ: стена', 600)
  await page.keyboard.press('Escape')
  await page.mouse.click(5, 990)
  await click(4.5, 7, { button: 'right' })
  await shot('ПКМ: помещение', 600)
  await page.keyboard.press('Escape')
  await page.mouse.click(5, 990)
  await click(22, 7, { button: 'right' })
  await shot('ПКМ: время и погода', 600)
  await page.keyboard.press('Escape')
  await page.mouse.click(5, 990)
  await shot('ПКМ закрыты')

  // объекты стенда: o1 (бочка 2×1 клетки в 20.5, 10.5), o2 (сундук-контейнер в 22.5, 12.5)
  await click(20.5, 10.5)
  await shot('объект выбран')
  // (пока не повёрнут) ручка поворота над рамкой и угол рамки — размер
  await dragPath([
    [20.5, 9.6],
    [21.5, 9.8],
  ])
  await shot('объект: ручка поворота')
  await click(20.5, 10.5)
  await dragPath([
    [21.5, 11],
    [22, 11.6],
  ])
  await shot('объект: угол рамки')
  await click(20.5, 10.5)
  for (const k of ['e', 'e', 'q', '=', '-']) {
    await page.keyboard.press(k)
    await shot('объект: клавиша ' + k, 250)
  }
  await page.mouse.move(...at(20.5, 10.5))
  await page.keyboard.down('Alt')
  await page.mouse.wheel(0, 120)
  await page.waitForTimeout(100)
  await page.mouse.wheel(0, 120)
  await page.keyboard.up('Alt')
  await shot('объект: Alt+колёсико')
  await dragPath([
    [20.5, 10.5],
    [19.5, 11],
  ])
  await shot('объект перенесён')
  await click(22.5, 12.5, { button: 'right' })
  await shot('ПКМ: объект', 600)
  await page.keyboard.press('Escape')
  await page.mouse.click(5, 990)
  await page.mouse.dblclick(...at(22.5, 12.5))
  await shot('сундук: свойства', 500)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await game('Находка')
  await click(22.5, 12.5)
  await shot('находка в сундуке')
  await page.keyboard.press('Escape')
  await tool('Выбор')

  // окна шапки
  await page.click('.se-head button[aria-label="Список объектов"]')
  await shot('список объектов', 500)
  await page.click('.se-head button[aria-label="Список объектов"]')
  await page.click('.se-head button:has-text("Карта")')
  await shot('окно карты', 600)
  for (const tab of ['Этажи', 'Сценарий', 'Карта']) {
    await page.click(`.me-tabs button:has-text("${tab}")`)
    await shot('вкладка ' + tab, 500)
  }
  await page.click('.se-head button:has-text("Карта")')
  await page.click('.se-head button[aria-label="Сохранить"]').catch(() => {})
  await shot('сохранить', 800)
  // клавиши инструментов
  for (const k of ['w', 'p', 'u', 'g', 'f', 'l', 'b', 'v']) {
    await page.keyboard.press(k)
    await shot('клавиша ' + k, 250)
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--disable-accelerated-2d-canvas'],
})
const results = []
for (const base of bases) {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
  const page = await ctx.newPage()
  await page.addInitScript(() => {
    // карта m1 запрашивается с авторизацией; токен поддельный, на сервер с ним не ходим
    localStorage.setItem('vantage-access-token', 'fake')
    let s = 12345
    Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647
  })
  await page.route('**/*', (r) => {
    const req = r.request()
    const u = new URL(req.url())
    if (!['GET', 'HEAD'].includes(req.method())) return r.abort()
    // биомы и картинки — с сервера, без поддельного токена; остальной API — «нет»
    if (u.pathname.startsWith('/api/assets/') || u.pathname.startsWith('/media/')) {
      const h = { ...req.headers() }
      delete h.authorization
      return r.continue({ headers: h })
    }
    if (u.pathname.startsWith('/api/')) return r.fulfill({ status: 404, contentType: 'application/json', body: '{"detail":"нет"}' })
    return r.continue()
  })
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  await page.goto(base + '/scripts/pixcheck/se-harness/index.html', { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  const out = {}
  try {
    await scenario(page, out)
  } catch (e) {
    out['сбой'] = String(e.message).split('\n')[0]
  }
  // что вышло на карте — чтобы видеть, что сценарий действительно рисует
  const sum = await page.evaluate(() => {
    const m = window.__seMap()
    if (!m || typeof m !== 'object') return String(m)
    const sc = m.scene ?? {}
    return `стены ${sc.walls_art?.length} (вырезов ${sc.walls_art?.reduce((n, w) => n + w.doors.length, 0)}), игровые ${m.walls.length}, пути ${sc.paths?.length}, рельеф ${sc.relief?.strokes?.length ?? 0}, вода ${sc.water?.strokes?.length ?? 0}, помещения ${sc.interiors?.length ?? 0}, свет ${m.lights.length}, находки ${m.items.length}, зоны ${m.zones.length}, правила ${m.terrain.difficult.length}`
  })
  console.log(base, sum)
  console.log(base, Object.keys(out).length, 'состояний', errs.length ? errs : 'без ошибок', out['сбой'] ?? '')
  results.push(out)
  await ctx.close()
}
await browser.close()
// SCENECHECK_DUMP=<папка> — сохранить снимки прогонов для разбора расхождений
if (process.env.SCENECHECK_DUMP) {
  const fs = await import('node:fs')
  results.forEach((r, i) => fs.writeFileSync(`${process.env.SCENECHECK_DUMP}/run${i}.json`, JSON.stringify(r)))
}
if (results.length === 2) {
  const [a, b] = results
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])]
  const diff = keys.filter((k) => a[k] !== b[k])
  console.log(diff.length ? 'РАЗНИЦА: ' + diff.join(', ') : 'SAME (' + keys.length + ' состояний)')
  for (const k of diff.slice(0, 3)) {
    const x = a[k] ?? ''
    const y = b[k] ?? ''
    let i = 0
    while (i < x.length && x[i] === y[i]) i++
    console.log('  ' + k + ':\n    было  …' + x.slice(Math.max(0, i - 100), i + 150) + '\n    стало …' + y.slice(Math.max(0, i - 100), i + 150))
  }
}
