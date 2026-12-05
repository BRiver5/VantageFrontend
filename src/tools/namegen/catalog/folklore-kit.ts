/** Помощники для каталога «Мифы и фольклор»: списки через «;» (переводы строк внутри фраз не режут), цепи и шаблоны. */
export { markov, tpl, w, type Def } from './creatures-kit'
export { mk, patr } from './real-kit'

/** фразы через «;» — перевод строки внутри фразы считается пробелом */
export const p = (s: string): string[] =>
  s
    .split(';')
    .map((x) => x.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
