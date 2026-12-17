/**
 * Сверка виджета «Область» (pages/details/SpellArea.tsx и spellAreaCanvas.tsx) на двух версиях кода, на данных прода.
 * Страница заклинания: по заклинанию на каждый вид сцены (сфера, куб, конус, линия с разрывом, стена, цилиндр,
 * аура, касание, дистанция близко и далеко, «в пределах видимости», «без ограничений»). В каждом — снимок
 * разметки `.spell-side` (малая сцена), перетаскивание мышью (поворот и наклон, упор в пределы наклона),
 * «вернуть ракурс», двойной клик, крупный просмотр и поворот в нём.
 * Общая часть — pagelib.mjs (кэш ответов, обрыв записей, снимок DOM).
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/areacheck.mjs <старый> <новый>
 */
import { runCheck, T } from './pagelib.mjs'

const SPELLS = [
  ['1ee5a589-71b9-47a2-a92c-97bab9b8ee53', 'сфера'],
  ['cd4aafdd-7e71-4b71-b857-88189c6962cd', 'куб'],
  ['a94cba65-7530-4427-88a8-1553b21fe846', 'конус'],
  ['57bbe942-8f4c-44a2-9a6d-2578a8befcb3', 'линия'],
  ['6b74d562-36fe-46c9-85ff-3b5024665554', 'стена'],
  ['463317df-ebb0-4150-a724-b19f36af0ab7', 'цилиндр'],
  ['081960cf-9c8d-4161-9653-4b862359aff2', 'аура'],
  ['786345b8-a09c-44a7-a148-d0d3bf2b5d40', 'касание'],
  ['d18878bc-eac8-4b5e-8bd5-bd3cff3aed7a', 'дистанция близко'],
  ['99401076-d011-46ee-a169-54ef4207144c', 'дистанция далеко'],
  ['38ee6495-323f-420e-a5a9-48ce2d194566', 'в пределах видимости'],
  ['2a52b4ec-f8c4-45cf-9f7b-ed4bc8739642', 'без ограничений'],
]

// перетаскивание по сцене: от центра на (dx, dy) в несколько шагов
const drag = async (page, sel, dx, dy) => {
  const box = await page.locator(sel).first().boundingBox(T)
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 6 })
  await page.mouse.up()
}

const desktop = async ({ page, go, step }) => {
  for (const [id, name] of SPELLS) {
    await go(`/spells/${id}`, name)
    const small = '.spell-side .spell-area-iso'
    await step(`${name}: вправо`, () => drag(page, small, 60, 0), 300)
    await step(`${name}: вниз`, () => drag(page, small, -25, 40), 300)
    await step(`${name}: вверх до упора`, () => drag(page, small, 10, -400), 300)
    await step(`${name}: вернуть ракурс`, () => page.click('.spell-side .spell-area-hint button', T), 300)
    await step(`${name}: снова повернуть`, () => drag(page, small, -90, 120), 300)
    await step(`${name}: двойной клик`, () => page.locator(small).first().dblclick(T), 300)
    await step(`${name}: крупно`, () => page.click('.spell-side-act', T), 500)
    await step(`${name}: крупно, поворот`, () => drag(page, '.area-viewer .spell-area-iso', 120, -30), 300)
    await step(`${name}: закрыть`, () => page.click('.area-viewer-x', T), 300)
  }
}

// высокое окно: сцена в боковой колонке видна без прокрутки (перетаскивание иначе прокручивает страницу по-разному)
await runCheck({ runs: [{ name: 'компьютер', steps: desktop }], viewport: { width: 1400, height: 1800 } })
