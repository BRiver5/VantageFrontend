/**
 * Текст для письменностей D&D. Канонические шрифты (src/languages/fonts.ts) — шифры латиницы:
 * каждой латинской букве соответствует знак письма. Поэтому русский текст сначала
 * транслитерируется (ж → zh, ч → ch), затем из него убираются символы, которых в шрифте нет.
 */

const RU: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
}
export const RU_LETTERS = Object.keys(RU)

/** «Привет, друг!» → «privet, drug!» */
export function transliterate(text: string): string {
  let out = ''
  for (const ch of text.toLowerCase()) out += RU[ch] ?? ch
  return out
}

/**
 * Текст, который можно набрать шрифтом: транслитерация, только символы с настоящими знаками
 * (`allowed`), пробелы и переводы строк. Убранные символы — в `dropped` (подсказка в интерфейсе).
 */
export function forFont(text: string, allowed: string): { text: string; dropped: string } {
  const ok = new Set(allowed)
  let out = ''
  const dropped = new Set<string>()
  for (const ch of transliterate(text)) {
    if (ok.has(ch) || ch === '\n') out += ch
    else if (/\s/.test(ch)) out += ' '
    else dropped.add(ch)
  }
  return { text: out.replace(/ {2,}/g, ' '), dropped: [...dropped].join('') }
}
