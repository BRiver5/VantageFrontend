/**
 * Сверка страниц расы и подрасы (pages/details/RaceDetail.tsx и raceDetail/) на двух версиях кода, на данных прода.
 * Компьютер: расы 2014 со статьёй dnd.su (подрасы карточками, полёт, плавание, без книги, «Своё происхождение»),
 * виды 2024 плоским текстом (параметры, особенности с вариантами, рассказ со ссылками на подрасы), прочий текст;
 * переход в подрасу с карточки, соседняя подраса, назад к расе, ссылка из рассказа 2024, переключатель редакции.
 * Телефон 390: раса 2014, подраса, вид 2024. Мастер персонажа (/__cw-preview): тело расы во всплывающем окне
 * (embedded: без переходов и подрас).
 * Общая часть — pagelib.mjs (кэш ответов, обрыв записей, снимок DOM).
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/racecheck.mjs <старый> <новый>
 */
import { runCheck, T } from './pagelib.mjs'

const ELF14 = 'e6fea84d-95f6-4ce8-9e1c-e4ab0f765438'
const ELF24 = 'ab3f6f57-bda7-4582-9314-b6f92755e5ee'
const TIEFLING24 = '235d2689-349c-49ff-ba5b-32b8cc27ed32'
const DWARF14 = '8c9271e5-b60e-4be2-9981-607599453b58'
const AASIMAR14 = '85216656-92d2-41d3-bf32-3ba806d62b0f'
const FAIRY14 = '2eeb9541-36b9-46b2-b118-91bebf982f38'
const AARAKOCRA = 'f762a78e-34c1-4df1-83b6-1cca67a901d8'
const TRITON = 'e57d63a7-4732-4cf8-b451-d0fe00e1290d'
const GRUNG = '89785b34-c9c1-4833-8b0c-309deb87c315'
const OWN = 'eee291ef-b691-4c50-9d05-d16db6f8b5ec'
const GIFF = '4aebf6fd-70fa-4157-b002-3424ce797898'
const KALASHTAR = '84c629f7-9bbf-4678-8fd2-57172a58e93a'
const FAIRY24 = '117c0767-52b8-416d-9fa7-ef62fd11364a'

const desktop = async ({ page, go, step }) => {
  await go(`/races/${ELF14}?ed=2014`, 'эльф 2014')
  await step('подраса с карточки', () => page.locator('.subrace-card').nth(0).click(T), 1500)
  await step('соседняя подраса', () => page.locator('.subrace-card').nth(1).click(T), 1500)
  await step('назад к расе', () => page.click('.back-link', T), 1500)
  await go(`/races/${DWARF14}?ed=2014`, 'дварф 2014')
  await step('дварф: подраса', () => page.locator('.subrace-card').last().click(T), 1500)
  await step('дварф: к расе по чипу', () => page.locator('.race-detail-tags .chip--link').first().click(T), 1500)
  for (const [id, name] of [
    [AASIMAR14, 'аасимар 2014'],
    [FAIRY14, 'фэйри 2014 (полёт)'],
    [AARAKOCRA, 'ааракокра'],
    [TRITON, 'тритон (плавание)'],
    [GRUNG, 'грунг (без книги)'],
    [OWN, 'своё происхождение'],
    [GIFF, 'гифф (текст)'],
    [KALASHTAR, 'калаштар (текст)'],
    [FAIRY24, 'фэйри 2024'],
  ])
    await go(`/races/${id}`, name)
  await go(`/races/${ELF24}`, 'эльф 2024')
  await step('эльф 2024: ссылка из рассказа', () => page.locator('.race-lore-h a').first().click(T), 1500)
  await step('эльф 2024: назад', () => page.click('.back-link', T), 1500)
  await step('эльф 2024: подраса с карточки', () => page.locator('.subrace-card').nth(0).click(T), 1500)
  await go(`/races/${TIEFLING24}`, 'тифлинг 2024')
  await step('тифлинг: подраса', () => page.locator('.subrace-card').nth(1).click(T), 1500)
  await go(`/races/${ELF14}?ed=2014`, 'эльф 2014 снова')
  await page
    .locator('.detail-topline .ed-toggle, .ed-toggle--compact')
    .first()
    .click(T)
    .catch(() => {})
  await page.waitForTimeout(1500)
  await go(new URL(page.url()).pathname + new URL(page.url()).search, 'редакция: страница по новому адресу')
  await step('к расам', () => page.click('.back-link', T), 1500)
}

const phone = async ({ page, go, step }) => {
  await go(`/races/${ELF14}?ed=2014`, 'эльф 2014')
  await step('подраса', () => page.locator('.subrace-card').nth(0).click(T), 1500)
  await go(`/races/${TIEFLING24}`, 'тифлинг 2024')
}

const wizard = async ({ page, go, step }) => {
  await go('/__cw-preview', 'мастер')
  for (const i of [0, 3, 7, 12]) {
    await step(`подробнее: ${i}`, () => page.locator('.cw-more').nth(i).dispatchEvent('click', {}, T), 2000)
    await step(`${i}: закрыть`, () => page.keyboard.press('Escape'), 800)
  }
}

await runCheck({
  runs: [
    { name: 'компьютер', steps: desktop },
    { name: 'телефон', phone: true, steps: phone },
    { name: 'мастер', steps: wizard },
  ],
})
