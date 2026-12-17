/**
 * Сверка детали класса (pages/details/ClassDetail.tsx и classDetail/) на двух версиях кода, на данных прода.
 * Компьютер: статья класса 2014, прыжок к подклассам, выбор и смена подкласса в сотах, снятие в шапке,
 * печать «+ подкласс», мультикласс (выбор класса, доска, уровни, порядок, печать и удаление второго класса),
 * класс 2024 с подклассами 2014 (выбор из них), класс с вариантами умений (воззвания), класс в старом
 * формате описания с таблицей развития (ответ прода подменён: описание — плоский текст с таблицей),
 * ?subclass= в адресе, переход в подкласс и возврат (морф к соте), переключатель редакции, «к классам».
 * Телефон 390: статья, выбор подкласса, класс 2024. Мастер персонажа (/__cw-preview): деталь внутри окна
 * (embedded: подкласс выбирается локально).
 * Общая часть — pagelib.mjs (кэш ответов, обрыв записей, снимок DOM).
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/classcheck.mjs <старый> <новый>
 */
import { runCheck, T } from './pagelib.mjs'

// шапку перекрывает витрина кубиков (PageDiceSet): клик по координатам попал бы в неё — шлём событие самой кнопке
const press = (page, sel) => page.locator(sel).first().dispatchEvent('click', {}, T)

const WIZARD14 = 'c6779115-6753-4421-b899-39919e97cd29'
const WIZARD24 = '33183fcc-4307-48f1-a9fe-dc2709892c95'
const BARD14 = '5243b396-3c6b-4af3-b59f-f4591b444731'
const FIGHTER24 = 'd551d6dc-4c19-4843-b7c5-7f6d926669e4'
const WARLOCK24 = '76d64259-d675-4ed5-a73a-7cb549353be1'
const FIGHTER14 = '6c10cfa6-6c69-4f56-83b4-547679afe44c'
const EVOKER = '6f786057-d82f-4df4-9b95-1d95173884a6'

// старый формат описания: проза, таблица развития одним потоком слов, следующий раздел заглавными
const OLD_TEXT =
  'Воины сражаются умело и стойко. Уровень ур Бонус мастерства Умения Известные заговоры Известные заклинания Ячейки заклинаний на уровень заклинания 1 2 3 ' +
  '1 +2 Боевой стиль, Второе дыхание 2 3 2 — — ' +
  '2 +2 Всплеск действий 2 4 3 — — ' +
  '3 +2 Воинский архетип 2 4 4 2 — ' +
  '4 +2 Увеличение характеристик 3 5 4 3 — ' +
  '5 +3 Дополнительная атака 3 6 4 3 2 ' +
  'КЛАССОВЫЕ УМЕНИЯ Как воин, вы получаете следующие классовые умения.'
const patch = (path, json) => {
  if (path === `/api/classes/${FIGHTER14}`) return { ...json, description: OLD_TEXT }
  if (path === '/api/classes' && Array.isArray(json?.items))
    return { ...json, items: json.items.map((c) => (c.id === FIGHTER14 ? { ...c, description: OLD_TEXT } : c)) }
}

const desktop = async ({ page, go, step }) => {
  await go(`/classes/${WIZARD14}?ed=2014`, 'волшебник 2014')
  await step('к подклассам', () => page.click('.subclass-jump', T), 1500)
  await step('выбрать подкласс', () => page.locator('.hex-pick--hive').nth(0).click(T), 1500)
  await step('сменить подкласс', () => page.locator('.hex-pick--hive').nth(2).click(T), 1500)
  await step('кнопка «сменить архетип»', () => page.click('.subclass-jump', T), 1500)
  await step('снять в шапке', () => press(page, '.class-detail-subhex .hex-pick--bottom'))
  await step('печать: открыть', () => press(page, '.class-detail-seal .mc-seal-hex'))
  await step('печать: выбрать', () => page.locator('.mc-subpop-item').nth(1).click(T), 1000)
  await step('мультикласс 2014: выбор', () => page.click('.class-detail-mc-add', T), 1200)
  await step('мультикласс 2014: класс', () => page.locator('.mc-tile').first().click(T), 2000)
  await go(`/classes/${WIZARD24}`, 'волшебник 2024')
  await step('мультикласс: выбор', () => page.click('.class-detail-mc-add', T), 1200)
  await step('мультикласс: закрыть выбор', () => page.click('.mc-picker-close', T), 1200)
  await step('мультикласс: снова', () => page.click('.class-detail-mc-add', T), 1200)
  await step('мультикласс: класс', () => page.locator('.mc-tile').nth(2).click(T), 2000)
  await step('мультикласс: уровень +', () => page.locator('.mc-counter-btn[aria-label="Повысить уровень"]').nth(1).click(T))
  await step('мультикласс: уровень основного −', () => page.locator('.mc-counter-btn[aria-label="Понизить уровень"]').nth(0).click(T))
  await step('мультикласс: порядок', () => page.locator('.mc-seg button').nth(1).click(T))
  await step('мультикласс: печать второго', () => page.locator('.mc-seal-hex').nth(1).click(T))
  await step('мультикласс: подкласс второго', () => page.locator('.mc-subpop-item').nth(0).click(T), 1000)
  await step(
    'мультикласс: третий',
    async () => {
      await page.click('.mc-add-hex', T)
      await page.waitForTimeout(1000)
      await page.locator('.mc-tile').nth(5).click(T)
    },
    2000,
  )
  await step('мультикласс: убрать второй', () => page.locator('.mc-fig-remove').nth(0).click(T), 1500)
  await step('мультикласс: убрать последний', () => page.locator('.mc-fig-remove').nth(0).click(T), 1500)

  await go(`/classes/${FIGHTER24}`, 'воин 2024')
  await step('подкласс 2014 из списка', () => page.locator('.hex-pick--hive').last().click(T), 1500)
  await step('подкласс 2024', () => page.locator('.hex-pick--hive').nth(1).click(T), 1500)
  await go(`/classes/${WARLOCK24}`, 'колдун 2024 (воззвания)')
  await step('колдун: подкласс', () => page.locator('.hex-pick--hive').nth(0).click(T), 1500)
  await go(`/classes/${FIGHTER14}?ed=2014`, 'старый формат с таблицей')
  await step('таблица: к подклассам', () => page.click('.ctable-feat-link', T), 1500)
  await step('таблица: подкласс', () => page.locator('.hex-pick--hive').nth(0).click(T), 1500)

  await go(`/classes/${WIZARD14}?ed=2014&subclass=${EVOKER}`, 'подкласс в адресе')
  await step('в подкласс', () => press(page, '.class-detail-subhex-art a'), 1500)
  await step('назад к классу', () => page.click('.back-link', T), 300)
  await step('после морфа', async () => {}, 2500)
  await go(`/classes/${BARD14}?ed=2014`, 'бард 2014')
  // после переключения редакции старый список подклассов (запрос без отмены) может прийти позже нового —
  // гонка есть и в старом коде; сверяем адрес, куда ведёт переключатель, и страницу по нему
  await page.locator('.detail-topline .ed-toggle, .ed-toggle--compact').first().click(T)
  await page.waitForTimeout(1500)
  await go(new URL(page.url()).pathname + new URL(page.url()).search, 'редакция: страница по новому адресу')
  await step('к классам', () => page.click('.back-link', T), 1500)
}

const phone = async ({ page, go, step }) => {
  await go(`/classes/${WIZARD14}?ed=2014`, 'волшебник 2014')
  await step('выбрать подкласс', () => page.locator('.hex-pick--hive').nth(1).click(T), 1500)
  await step('снять в шапке', () => press(page, '.class-detail-subhex .hex-pick--bottom'))
  await go(`/classes/${FIGHTER24}`, 'воин 2024')
}

const wizard = async ({ page, go, step }) => {
  await go('/__cw-preview', 'мастер')
  await step('раса', () => page.locator('.cw-catalog-card').nth(0).click(T), 1000)
  await step('шаг «Класс»', () => page.click('.cw-next', T), 1500)
  for (const [i, name] of [
    [0, 'первый'],
    [3, 'четвёртый'],
  ]) {
    await step(`подробнее: ${name}`, () => page.locator('.cw-more').nth(i).dispatchEvent('click', {}, T), 2000)
    await step(`${name}: подкласс`, () => page.locator('[role="dialog"] .hex-pick--hive, .cw-sheet-class .hex-pick--hive').nth(0).click(T), 1500)
    await step(`${name}: другой подкласс`, () => page.locator('.cw-sheet-class .hex-pick--hive').nth(1).click(T), 1500)
    await step(`${name}: снять`, () => press(page, '.cw-sheet-class .class-detail-subhex .hex-pick--bottom'))
    await step(`${name}: закрыть`, () => page.keyboard.press('Escape'), 800)
  }
}

await runCheck({
  patch,
  runs: [
    { name: 'компьютер', steps: desktop },
    { name: 'телефон', phone: true, steps: phone },
    { name: 'мастер', steps: wizard },
  ],
})
