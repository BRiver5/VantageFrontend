/**
 * Сверка списка-каталога (ui/directory/DirectoryList.tsx) на стенде scripts/pixcheck/dl-harness/index.html
 * на двух версиях кода: полный список с папками и всеми действиями, compact без папок (renderItem, rowActions),
 * список с поиском снаружи и скрытыми пустыми папками. Клики по папкам и записям, клавиатура (стрелки, Home/End,
 * Enter, пробел, F2 с Enter/Escape/уходом фокуса, Delete, Shift+F10), меню по правой кнопке и «⋯» со всеми
 * пунктами записи и папки (подпапка, порядок, цвет, «создать здесь», удаление), шапка (Создать, Папка, поиск,
 * свернуть всё, порядок), перетаскивание записей и папок (в папку, перед соседом в ручном порядке, в корень),
 * раскрытие пути к выбранной записи, ошибка операции, confirm «да» и «нет». После шага — разметка body и журнал #log.
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/dircheck.mjs <старый> <новый>
 * (стенд должен лежать в обоих worktree: он не импортируется из src)
 */
import { runCheck, T } from './pagelib.mjs'

const H = '/scripts/pixcheck/dl-harness/index.html'
const full = (page) => page.locator('.dl-full')
const row = (page, name) => full(page).locator(`.dir-row[aria-label="${name}"]`)
const byId = (page, id) => full(page).locator(`.dir-row[data-row="${id}"]`)
const key = (page, k) => page.keyboard.press(k)
// папки сначала все открыты, а свёрнутые помнятся: перед кликом по записи внутри раскрываем путь
const expand = async (page, ...names) => {
  for (const name of names) if ((await row(page, name).getAttribute('aria-expanded', T)) === 'false') await row(page, name).click(T)
}
const menuItem = (page, text) => page.locator('.dir-menu [role="menuitem"]', { hasText: text }).click(T)

const main = async ({ page, go, step }) => {
  await go(H, 'стенд')
  await step('свернуть Город', () => row(page, 'Город').click(T))
  await step('развернуть Город', () => row(page, 'Город').click(T))
  await step('свернуть Таверны', () => row(page, 'Таверны').click(T))
  await step('свернуть Подземелье', () => row(page, 'Подземелье').click(T))
  await step('запись Стражник', () => row(page, 'Стражник').click(T))
  await step('↓', () => key(page, 'ArrowDown'))
  await step('↓↓', async () => (await key(page, 'ArrowDown'), await key(page, 'ArrowDown')))
  await step('↑', () => key(page, 'ArrowUp'))
  await step('End', () => key(page, 'End'))
  await step('Home', () => key(page, 'Home'))
  await step('← на папке', () => key(page, 'ArrowLeft'))
  await step('→ раскрыть', () => key(page, 'ArrowRight'))
  await step('→ внутрь', () => key(page, 'ArrowRight'))
  await step('← к родителю', async () => (await key(page, 'ArrowDown'), await key(page, 'ArrowLeft')))
  await step('Enter на папке', () => key(page, 'Enter'))
  await step('пробел на папке', () => key(page, ' '))
  await step('к записи', async () => (await key(page, 'End'), await key(page, 'Enter')))
  await step('F2', () => key(page, 'F2'))
  await step('F2: ввод', () => page.keyboard.type(' новый'))
  await step('F2: Enter', () => key(page, 'Enter'))
  await step('F2 и Escape', async () => (await key(page, 'F2'), await page.keyboard.type('x'), await key(page, 'Escape')))
  await step('F2 и уход фокуса', async () => (await key(page, 'F2'), await page.keyboard.type('y'), await page.click('#log', T)))
  await step('Delete (нет)', async () => (await row(page, 'Алтарь').focus(), await key(page, 'Delete')))
  await step('Shift+F10', () => key(page, 'Shift+F10'))
  await step('меню: стрелка', () => key(page, 'ArrowDown'))
  await step('меню: Escape', () => key(page, 'Escape'))
  await step('F10 без Shift', () => key(page, 'F10'))

  await step('раскрыть всё нужное', () => expand(page, 'Город', 'Таверны', 'Подземелье'))
  await step('правая кнопка: запись', () => row(page, 'Кобольд').click({ button: 'right', ...T }))
  await step('меню: переименовать', () => menuItem(page, 'Переименовать'))
  await step('меню: имя', async () => (await page.keyboard.type('Кобольд-вождь'), await key(page, 'Enter')))
  await step('меню: дублировать', async () => (await row(page, 'Гоблин').click({ button: 'right', ...T }), await menuItem(page, 'Дублировать')))
  await step('меню: экспорт', async () => (await row(page, 'Гоблин').click({ button: 'right', ...T }), await menuItem(page, 'Экспорт')))
  await step('меню: своё', async () => (await row(page, 'Гоблин').click({ button: 'right', ...T }), await menuItem(page, 'На стол')))
  await step('меню: открыть', async () => (await row(page, 'Гоблин').click({ button: 'right', ...T }), await menuItem(page, 'Открыть')))
  await step('меню: удалить (нет)', async () => (await row(page, 'Гоблин').click({ button: 'right', ...T }), await menuItem(page, 'Удалить')))
  await step('⋯ у записи', () => row(page, 'Стражник').locator('.dir-more').click(T))
  await step('⋯ закрыть кликом мимо', () => page.mouse.click(1300, 800))

  await step('правая кнопка: папка', () => row(page, 'Подземелье').click({ button: 'right', ...T }))
  await step('папка: цвет', () => page.locator('.dir-menu .dir-swatch').nth(2).click(T))
  await step(
    'папка: без цвета',
    async () => (await row(page, 'Город').click({ button: 'right', ...T }), await page.locator('.dir-menu .dir-swatch').nth(0).click(T)),
  )
  await step('папка: вручную', async () => (await row(page, 'Подземелье').click({ button: 'right', ...T }), await menuItem(page, 'Вручную')))
  await step(
    'папка: как у списка',
    async () => (await expand(page, 'Подземелье'), await row(page, 'Глубины').click({ button: 'right', ...T }), await menuItem(page, 'Порядок как у списка')),
  )
  await step('папка: создать здесь', async () => (await row(page, 'Город').click({ button: 'right', ...T }), await menuItem(page, 'здесь')))
  await step('папка: подпапка', async () => (await row(page, 'Город').click({ button: 'right', ...T }), await menuItem(page, 'подпапка')))
  await step('подпапка: имя', async () => (await page.keyboard.type('Рынок'), await key(page, 'Enter')))
  await step('папка: переименовать', async () => (await row(page, 'Рынок').click({ button: 'right', ...T }), await menuItem(page, 'Переименовать')))
  await step('папка: имя', async () => (await page.keyboard.type('Базар'), await key(page, 'Enter')))
  await step('папка: удалить (нет)', async () => (await row(page, 'Базар').click({ button: 'right', ...T }), await menuItem(page, 'Удалить папку')))
  await step('+ в папке', () => row(page, 'Подземелье').locator('.dir-more').first().click(T))

  await step('шапка: создать', () => full(page).locator('.dir-btn.is-main').click(T))
  await step('шапка: папка', () => full(page).locator('.dir-btn', { hasText: 'Папка' }).click(T))
  await step('шапка: имя папки', async () => (await page.keyboard.type('Корень'), await key(page, 'Enter')))
  await step('поиск', () => full(page).locator('.dir-search input').fill('др', T))
  await step('поиск: ↓', async () => (await row(page, 'Дракон').focus(), await key(page, 'ArrowLeft')))
  await step('поиск: пусто', () => full(page).locator('.dir-search input').fill('zzz', T))
  await step('поиск: сброс', () => full(page).locator('.dir-search input').fill('', T))
  await step('порядок: вручную', () => full(page).locator('.dir-icon-btn').nth(1).click(T))
  await step('порядок: по алфавиту', () => full(page).locator('.dir-icon-btn').nth(1).click(T))
  await step('порядок: снова вручную', () => full(page).locator('.dir-icon-btn').nth(1).click(T))

  // перетаскивание: в папку, перед соседом в ручном порядке, папку в папку, в корень
  await step('раскрыть перед перетаскиванием', () => expand(page, 'Город', 'Таверны', 'Подземелье', 'Глубины'))
  await step('тащить запись в папку', () => row(page, 'Вышибала').dragTo(row(page, 'Подземелье'), T))
  await step('тащить перед соседом', () => row(page, 'Арфистка').dragTo(row(page, 'Бармен'), { targetPosition: { x: 40, y: 2 }, ...T }))
  await step('тащить после соседа', () => byId(page, 'i10').dragTo(byId(page, 'i9'), { targetPosition: { x: 40, y: 20 }, ...T }))
  await step('тащить папку в папку', () => row(page, 'Глубины').dragTo(row(page, 'Город'), T))
  await step('тащить папку в свою подпапку', () => row(page, 'Город').dragTo(row(page, 'Глубины'), T))
  await step('тащить в корень', () => byId(page, 'i4').dragTo(full(page).locator('.dir-tree'), { targetPosition: { x: 40, y: 2 }, ...T }))
  await step('свернуть всё', () => full(page).locator('.dir-icon-btn').nth(0).click(T))

  // второй список и поиск снаружи
  const c2 = page.locator('.dir.is-compact')
  await step('compact: запись', () => c2.locator('.dir-row').nth(1).click(T))
  await step('compact: кнопка строки', () => c2.locator('.dir-acts button').nth(2).click(T))
  await step('compact: клавиши', async () => (await key(page, 'ArrowDown'), await key(page, 'Enter'), await key(page, 'F2')))
  await step('compact: меню', () =>
    c2
      .locator('.dir-row')
      .nth(0)
      .click({ button: 'right', ...T }),
  )
  await step('compact: Escape', () => key(page, 'Escape'))
  const c3 = page.locator('.dir').nth(2)
  await step('третий: тег', () => page.click('.dl-tag', T))
  await step('третий: поиск', () => c3.locator('.dir-search input').fill('кар', T))
  await step('третий: ничего', () => c3.locator('.dir-search input').fill('zzz', T))
  await step('третий: сброс', () => c3.locator('.dir-search input').fill('', T))
  await step('третий: создать в папке', () => c3.locator('.dir-row.is-folder .dir-more').first().click(T))
}

const remember = async ({ page, go, step }) => {
  await go(H, 'стенд')
  await step('свернуть всё', () => full(page).locator('.dir-icon-btn').nth(0).click(T))
  await step('вручную', () => full(page).locator('.dir-icon-btn').nth(1).click(T))
  await go(H + '?sel=i7', 'после перезагрузки: путь к выбранной')
  await go(H, 'после перезагрузки')
}

const yes = async ({ page, go, step }) => {
  await go(H + '?confirm=1', 'confirm да')
  await step('Delete записи', async () => (await row(page, 'Алтарь').focus(), await key(page, 'Delete')))
  await step('Delete папки', async () => (await row(page, 'Город').focus(), await key(page, 'Delete')))
  await step('удалить из меню', async () => (await row(page, 'Подземелье').click({ button: 'right', ...T }), await menuItem(page, 'Удалить папку')))
  await step('удалить запись из меню', async () => (await row(page, 'Заметка').click({ button: 'right', ...T }), await menuItem(page, 'Удалить')))
}

const fail = async ({ page, go, step }) => {
  await go(H + '?fail=1', 'ошибка')
  await step(
    'цвет с ошибкой',
    async () => (await row(page, 'Город').click({ button: 'right', ...T }), await page.locator('.dir-menu .dir-swatch').nth(1).click(T)),
  )
  await step('следующее действие снимает ошибку', async () => (await row(page, 'Город').click({ button: 'right', ...T }), await menuItem(page, 'подпапка')))
}

await runCheck({
  runs: [
    { name: 'список', steps: main },
    { name: 'память', steps: remember },
    { name: 'да', steps: yes },
    { name: 'ошибка', steps: fail },
  ],
})
