/** Текст заголовков статей dnd.su: распознать HTML, привести «капс» к обычному регистру, ключ сравнения названий. */

/** Похоже ли описание на HTML-разметку (а не на старый плоский текст). */
export function isHtmlDescription(text: string | null | undefined): boolean {
  return !!text && /<(div|p|h[1-6]|table|ul|ol|blockquote|span)\b/i.test(text)
}

/** «ПЕРВОЗДАННАЯ ОСВЕДОМЛЁННОСТЬ» → «Первозданная осведомлённость». */
export function sentenceCase(s: string): string {
  return s.toLocaleLowerCase('ru').replace(/\p{L}/u, (c) => c.toLocaleUpperCase('ru'))
}

/** Полностью прописной ли заголовок (тогда приводим к обычному регистру). */
export function isAllCaps(s: string): boolean {
  const letters = s.match(/\p{L}/gu) ?? []
  return letters.length > 1 && letters.every((c) => c === c.toLocaleUpperCase('ru') && c !== c.toLocaleLowerCase('ru'))
}

/** Нормализация названий для сопоставления заголовков подкласса. */
export function normFeatureName(s: string): string {
  return s
    .toLocaleLowerCase('ru')
    .replace(/[«»"'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
