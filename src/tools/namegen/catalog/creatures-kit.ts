/**
 * Помощники для каталогов «Существа» и «Мифы и фольклор»: короткая запись списков и генераторов.
 */
import type { CategoryId, GeneratorDef, Recipe } from '../engine'

/** слова через пробел */
export const w = (s: string): string[] => s.trim().split(/\s+/)
/** фразы через «;» или перевод строки */
export const p = (s: string): string[] =>
  s
    .split(/[;\n]/)
    .map((x) => x.trim())
    .filter(Boolean)

export type Template = Recipe & { kind: 'template' }
type Patterns = readonly string[] | { m: readonly string[]; f: readonly string[] }

export const markov = (m: string, f?: string, opts: { order?: 2 | 3; len?: [number, number] } = {}): Recipe => ({
  kind: 'markov',
  m: w(m),
  ...(f ? { f: w(f) } : {}),
  ...opts,
})

export const tpl = (patterns: Patterns, lists: Record<string, readonly string[]>): Template => ({
  kind: 'template',
  patterns,
  lists,
})

export interface Def {
  id: string
  title: string
  group: string
  description: string
  /** теги через пробел */
  tags: string
  recipe: Recipe
  family?: { label: string; recipe: Template }
}

export const inCategory =
  (category: CategoryId) =>
  (d: Def): GeneratorDef => ({ ...d, category, tags: w(d.tags) })

/* ---------- общие словари ---------- */

/** «тёмные» существительные в родительном падеже */
export const GEN_DARK = p(`Пепла; Тьмы; Ночи; Бездны; Праха; Теней; Погибели; Скорби; Костей; Крови; Гнили; Проклятых;
  Забытых; Сумерек; Мрака; Отчаяния; Пустоты; Бурь; Пожарищ; Руин; Курганов; Могил; Затмения; Безмолвия; Ужаса;
  Разорённых Земель; Последнего Часа; Чёрных Вод; Пустых Тронов; Гиблых Топей`)

/** миры и места в родительном падеже */
export const GEN_REALMS = p(`Королевств; Северных Пустошей; Багровых Гор; Семи Морей; Пограничья; Старых Империй;
  Тысячи Городов; Восточных Степей; Южных Пустынь; Затонувших Земель; Железных Холмов; Небесных Пиков; Дальних Островов;
  Мёртвых Равнин; Туманных Долин; Ледяного Предела; Золотых Чертогов; Древних Курганов; Сожжённых Городов; Каменного Края`)
