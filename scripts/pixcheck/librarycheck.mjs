/**
 * Сверка библиотеки (library/LibraryHub.tsx, AuthorHive) на двух версиях кода, на данных прода: /library и вкладка
 * «Библиотека» мира (/settings/:id?tab=library). Виды (Всё, Романы, Сорсбуки, Читать на сайте), выбор мира и «Все миры»,
 * шапка мира, «Ещё N саг» и «Свернуть», описание саги, поиск (нашлось, ничего, очистить), ?q= снаружи, авторы сотами
 * (фокус — подпись, клик — поиск по автору), «Продолжить чтение» по позициям из localStorage (романы и PDF)
 * с «убрать из ряда»; телефон 390.
 * Общая часть — pagelib.mjs (кэш ответов, обрыв записей, снимок DOM).
 *
 * Запуск: PLAYWRIGHT=<путь к playwright-core> node scripts/pixcheck/librarycheck.mjs <старый> <новый>
 */
import { runCheck, T } from './pagelib.mjs'

const FAERUN = 'a1489090-e716-4682-840f-6eb8f50e4441'
const KRYNN = 'ec11dea4-4614-46b5-965b-49a167249588'

const hub = async ({ page, go, step }) => {
  await go('/library', 'библиотека', 3000)
  for (const [i, name] of ['романы', 'сорсбуки', 'читать на сайте', 'всё'].map((n, i) => [i === 3 ? 0 : i + 1, n]))
    await step(`вид: ${name}`, () => page.locator('.lh-kinds button').nth(i).click(T))
  await step('ещё саги', () => page.locator('.lh-more').first().click(T))
  await step('свернуть саги', () => page.locator('.lh-more').first().click(T))
  await step('описание саги', () => page.locator('.lh-about').first().click(T))
  await step('мир', () => page.locator('.lh-worlds button').nth(2).click(T))
  await step('мир: читать на сайте', () => page.locator('.lh-kinds button').nth(3).click(T))
  await step('мир: всё', () => page.locator('.lh-kinds button').nth(0).click(T))
  await step('мир снова — снять', () => page.locator('.lh-worlds button').nth(2).click(T))
  await step('другой мир', () => page.locator('.lh-worlds button').nth(4).click(T))
  await step('все миры', () => page.locator('.lh-worlds button').nth(0).click(T))
  await step('шапка мира', () => page.locator('.lh-world-head').nth(1).click(T), 1500)
  await step('все миры снова', () => page.locator('.lh-worlds button').nth(0).click(T))
  await step('автор: фокус', () => page.locator('.lh-hex').nth(1).focus(T))
  await step('автор: клик', () => page.locator('.lh-hex').nth(1).click(T))
  await step('поиск: очистить', () => page.click('.lh-search button', T))
  await step('поиск', () => page.locator('.lh-search input').fill('магический', T))
  await step('поиск: сорсбуки', () => page.locator('.lh-kinds button').nth(2).click(T))
  await step('поиск: всё', () => page.locator('.lh-kinds button').nth(0).click(T))
  await step('поиск: латиницей', () => page.locator('.lh-search input').fill('salvatore', T))
  await step('поиск: ничего', () => page.locator('.lh-search input').fill('zzzqqq', T))
  await go('/library?q=Сальваторе', '?q= снаружи')
  await go(`/settings/${FAERUN}?tab=library`, 'библиотека мира', 3000)
  await step('мир: романы', () => page.locator('.lh-kinds button').nth(1).click(T))
  await step('мир: поиск', () => page.locator('.lh-search input').fill('дзирт', T))
  await go(`/settings/${KRYNN}?tab=library`, 'библиотека Кринна', 3000)
}

// позиции чтения этого браузера: два романа Фаэруна и книга PDF (id — первая из списка /api/books, у которой есть PDF)
const reading = async ({ page, go, step }) => {
  await go('/library', 'без чтения', 3000)
  const pdf = await page.evaluate(async () => {
    const list = await (await fetch('/api/book-pdfs')).json().catch(() => [])
    return Array.isArray(list) ? list[0]?.book_id : null
  })
  await page.evaluate((pdf) => {
    localStorage.setItem('vantage.novel.pos.faerun.the-crystal-shard', JSON.stringify({ cfi: 'epubcfi(/6/4)', share: 0.42, at: 1000 }))
    localStorage.setItem('vantage.novel.pos.faerun.darkwalker-on-moonshae', JSON.stringify({ cfi: 'epubcfi(/6/8)', share: 0.05, at: 2000 }))
    localStorage.setItem('vantage.novel.pos.faerun.black-wizards', JSON.stringify({ share: 0.5, at: 3000 }))
    if (pdf) localStorage.setItem(`vantage.reader.pos.${pdf}`, JSON.stringify({ page: 12, pages: 300, at: 1500 }))
  }, pdf)
  await go('/library', 'продолжить чтение', 3000)
  await step('убрать из ряда', () => page.locator('.lh-cover-remove').first().click(T))
  await step('вид: сорсбуки — ряда нет', () => page.locator('.lh-kinds button').nth(2).click(T))
  await go('/library', 'после перезагрузки', 3000)
}

const phone = async ({ page, go, step }) => {
  await go('/library', 'библиотека', 3000)
  await step('романы', () => page.locator('.lh-kinds button').nth(1).click(T))
  await step('поиск', () => page.locator('.lh-search input').fill('кринн', T))
}

await runCheck({
  runs: [
    { name: 'библиотека', steps: hub },
    { name: 'чтение', steps: reading },
    { name: 'телефон', phone: true, steps: phone },
  ],
})
