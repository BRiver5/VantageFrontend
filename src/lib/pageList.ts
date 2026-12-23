/** Номера для листалки: первый, последний и соседи текущего; пропуск — null. Страницы с нуля. */
export function pageList(page: number, pages: number): (number | null)[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i)
  // у краёв окно не сжимается: длина ряда всегда 7, кнопки не прыгают под курсором
  const from = Math.min(Math.max(page - 1, 1), pages - 5)
  const start = page <= 3 ? 1 : from
  const end = page >= pages - 4 ? pages - 2 : Math.max(start + 2, page <= 3 ? 4 : 0)
  const mid = Array.from({ length: end - start + 1 }, (_, i) => start + i)
  return [0, ...(start > 1 ? [null] : []), ...mid, ...(end < pages - 2 ? [null] : []), pages - 1]
}
