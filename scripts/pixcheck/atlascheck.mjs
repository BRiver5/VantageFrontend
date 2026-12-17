/**
 * Сверка карты атласа (atlas/AtlasMap.tsx, MapLegend, PlaceCard, mapIcons) на страницах миров /settings/:id?tab=map
 * на двух версиях кода, на данных прода. Фаэрун: приближение и отдаление кнопками, легенда (скрыть и вернуть слой),
 * поиск и выбор места, карточка (показать на карте, закрыть, «Вся статья», год из хронологии), клик по метке,
 * маршрут (точки по карте и по меткам, курсор, отмена, сброс, «Готово»), ?place= в адресе. Равенлофт (подписи земель
 * вместо булавок), Эксандрия, телефон 390. Пиксели тайлов не сверяются: панель тайлов вырезается из снимка
 * (какие тайлы загружены и какой уровень ещё держится, зависит от сети). Разметка меток, легенды, панелей и
 * перемещения панели карты (сдвиг и масштаб Leaflet) сверяются.
 * Общая часть — pagelib.mjs (кэш ответов, обрыв записей, снимок DOM).
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/atlascheck.mjs <старый> <новый>
 */
import { runCheck, T } from './pagelib.mjs'

const FAERUN = 'a1489090-e716-4682-840f-6eb8f50e4441'
const RAVENLOFT = 'de1df557-cc22-40ac-95cb-260496076b68'
const EXANDRIA = 'c6a92505-e553-48cc-b392-41b9f24fef92'
// анимация зума и перелёта Leaflet (flyTo 0,8 с) должна закончиться до снимка
const FLY = 2500

// вырезать содержимое элемента, у которого в атрибутах есть marker: снимок — <tag attrs>дети</>, у каждого элемента свой </>
function cut(s, marker) {
  let at = s.indexOf(marker)
  while (at >= 0) {
    const open = s.indexOf('>', at) + 1
    let depth = 1
    let i = open
    while (depth > 0 && i < s.length) {
      const next = s.indexOf('<', i)
      if (next < 0) break
      if (s.startsWith('</>', next)) depth--
      else depth++
      i = next + (s.startsWith('</>', next) ? 3 : 1)
    }
    s = s.slice(0, open) + '…' + s.slice(i - 3)
    at = s.indexOf(marker, open + 4)
  }
  return s
}
// хронология (переход по году из карточки) докручивает до года плавно: прокрутку там не сверяем, только адрес и разметку
const clean = (s) => cut(s, 'class="leaflet-pane leaflet-tile-pane"').replace(/^(\S*tab=timeline\S*) y=\d+/, '$1 y=…')

const mapAt = (page, x, y) => page.locator('.atlas-map').click({ position: { x, y }, ...T })

const faerun = async ({ page, go, step }) => {
  await go(`/settings/${FAERUN}?tab=map`, 'Фаэрун', 4000)
  await step('приблизить', () => page.click('.leaflet-control-zoom-in', T), FLY)
  await step('приблизить ещё', () => page.click('.leaflet-control-zoom-in', T), FLY)
  await step('отдалить', () => page.click('.leaflet-control-zoom-out', T), FLY)
  await step('легенда: скрыть слой', () => page.locator('.atlas-legend-item').nth(0).click(T))
  await step('легенда: скрыть второй', () => page.locator('.atlas-legend-item').nth(3).click(T))
  await step('легенда: вернуть', () => page.locator('.atlas-legend-item').nth(0).click(T))
  await step('поиск', () => page.locator('.atlas-search input').fill('луск', T))
  await step('поиск: очистить', () => page.click('.atlas-search button', T))
  await step('поиск: латиницей', () => page.locator('.atlas-search input').fill('water', T))
  await step('поиск: выбрать', () => page.locator('.atlas-results button').nth(0).click(T), FLY)
  await step('карточка: показать на карте', () => page.locator('.atlas-place .atlas-icon-btn').nth(0).click(T), FLY)
  await step('карточка: закрыть', () => page.locator('.atlas-place .atlas-icon-btn').nth(1).click(T), FLY)
  await step('клик по метке', () => page.locator('.leaflet-marker-icon.atlas-pin').nth(3).dispatchEvent('click', {}, T), FLY)
  await step('другая метка', () => page.locator('.leaflet-marker-icon.atlas-pin').nth(6).dispatchEvent('click', {}, T), FLY)
  await step('скрыть слой выбранного', () => page.locator('.atlas-legend-item').nth(1).click(T))
  await step('назад', () => page.goBack(), FLY)
  await step('маршрут', () => page.click('.atlas-route-btn', T))
  await step('маршрут: точка', () => mapAt(page, 300, 300))
  await step('маршрут: вторая', () => mapAt(page, 500, 380))
  await step('маршрут: по метке', () => page.locator('.leaflet-marker-icon.atlas-pin').nth(2).dispatchEvent('click', {}, T))
  await step('маршрут: курсор', () => page.locator('.atlas-map').hover({ position: { x: 420, y: 200 }, ...T }))
  await step('маршрут: отменить', () => page.locator('.atlas-route footer button').nth(0).click(T))
  await step('маршрут: сбросить', () => page.locator('.atlas-route footer button').nth(1).click(T))
  await step('маршрут: точка снова', () => mapAt(page, 350, 250))
  await step('маршрут: готово', () => page.click('.atlas-route-btn', T))
  await go(`/settings/${FAERUN}?tab=map&place=luskan`, 'место в адресе', FLY + 2000)
  await step('год из хронологии', () => page.locator('.atlas-place .atlas-year-link').nth(0).click(T), 2500)
  await page.goBack()
  await page.waitForTimeout(FLY)
  await step('вся статья', () => page.locator('.atlas-place .atlas-btn').first().click(T), 2500)
}

const ravenloft = async ({ page, go, step }) => {
  await go(`/settings/${RAVENLOFT}?tab=map`, 'Равенлофт', 4000)
  await step('приблизить', () => page.click('.leaflet-control-zoom-in', T), FLY)
  await step('подпись земли', () => page.locator('.leaflet-marker-icon.atlas-area').nth(0).dispatchEvent('click', {}, T), FLY)
  await step('поиск', () => page.locator('.atlas-search input').fill('бар', T))
  await step('поиск: выбрать', () => page.locator('.atlas-results button').nth(1).click(T), FLY)
  await go(`/settings/${EXANDRIA}?tab=map`, 'Эксандрия', 4000)
  await step('метка', () => page.locator('.leaflet-marker-icon.atlas-pin').nth(0).dispatchEvent('click', {}, T), FLY)
}

const phone = async ({ page, go, step }) => {
  await go(`/settings/${FAERUN}?tab=map`, 'Фаэрун', 4000)
  await step('поиск', () => page.locator('.atlas-search input').fill('невер', T))
  await step('выбрать', () => page.locator('.atlas-results button').nth(0).click(T), FLY)
  await step('закрыть', () => page.locator('.atlas-place .atlas-icon-btn').nth(1).click(T), FLY)
}

await runCheck({
  clean,
  runs: [
    { name: 'Фаэрун', steps: faerun },
    { name: 'Равенлофт', steps: ravenloft },
    { name: 'телефон', phone: true, steps: phone },
  ],
})
