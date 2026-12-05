/**
 * Движок генераторов: генератор описывается данными (GeneratorDef), без своего кода.
 *
 * Три способа собрать результат:
 *  - syllables — начало + (середина) + окончание, отдельно для мужских и женских имён;
 *  - markov    — цепь Маркова по буквам, обученная на образцах: новые имена того же звучания;
 *  - template  — шаблоны со списками слов: «{adj>noun} {noun}» → «Тёмная Башня».
 *
 * Шаблоны:
 *  {list}        — случайное слово из lists.list;
 *  {adj>noun}    — прилагательное (в списке — мужской род, «Тёмный») в роде слова из слота noun;
 *  {noun}        — слово «Башня|f»: после «|» род m / f / n / p (мн. ч.); в тексте род не виден;
 *  {list#2}      — второе, другое слово из того же списка (для «X и Y»);
 *  {@id}         — результат другого генератора каталога (того же пола, если он есть);
 *  {name}        — имя из рецепта этого генератора (для шаблонов фамилий/прозвищ: names + family);
 *  {adj>sex}     — прилагательное в роде персонажа (мужского или женского пола);
 *  {N:2-40}      — число от 2 до 40;
 *  [a|b|c]       — один из вариантов прямо в шаблоне;
 *  ?{…}?         — необязательная часть (в половине случаев), например «?{, }{title}?».
 *  Шаблон можно начать с «3:», чтобы он выпадал втрое чаще.
 */

export type Rng = () => number
export type Sex = 'm' | 'f'
export type WordGender = 'm' | 'f' | 'n' | 'p'

export function seededRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const pick = <T>(list: readonly T[], rng: Rng): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))]

/* ---------- категории ---------- */

export type CategoryId =
  | 'races' // народы и расы игровых миров
  | 'creatures' // чудовища, духи, драконы, нежить
  | 'folklore' // мифы и фольклор народов мира: боги, духи, герои
  | 'real' // исторические и реальные культуры
  | 'characters' // роли: маги, воры, рыцари, пираты; прозвища, титулы
  | 'settlements' // города, сёла, крепости, районы, улицы
  | 'geography' // королевства, леса, горы, реки, острова, моря
  | 'buildings' // таверны, лавки, храмы, замки, школы, тюрьмы
  | 'groups' // гильдии, ордены, культы, банды, армии, дома
  | 'items' // оружие, доспехи, артефакты, книги, зелья
  | 'magic' // заклинания, школы, ритуалы, проклятия
  | 'religion' // божества, религии, праздники, святые
  | 'nature' // растения, звери, минералы, яды, болезни
  | 'scifi' // планеты, звёзды, корабли, корпорации, ИИ
  | 'misc' // еда, напитки, песни, валюты, календари, девизы

export interface Category {
  id: CategoryId
  label: string
  hint: string
}

export const CATEGORIES: Category[] = [
  { id: 'races', label: 'Народы и расы', hint: 'эльфы, дварфы, орки, тифлинги и все расы игровых миров' },
  { id: 'creatures', label: 'Существа', hint: 'драконы, демоны, нежить, феи, великаны, чудовища' },
  { id: 'folklore', label: 'Мифы и фольклор', hint: 'славянские, скандинавские, греческие, японские и другие мифы' },
  { id: 'real', label: 'Народы мира', hint: 'имена реальных и исторических культур' },
  { id: 'characters', label: 'Персонажи', hint: 'маги, рыцари, пираты, воры; прозвища и титулы' },
  { id: 'settlements', label: 'Поселения', hint: 'города, сёла, крепости, кварталы, улицы' },
  { id: 'geography', label: 'Земли и природа', hint: 'королевства, леса, горы, реки, моря, острова' },
  { id: 'buildings', label: 'Здания', hint: 'таверны, лавки, храмы, замки, академии' },
  { id: 'groups', label: 'Организации', hint: 'гильдии, ордены, культы, банды, армии, знатные дома' },
  { id: 'items', label: 'Предметы', hint: 'оружие, доспехи, артефакты, книги, зелья' },
  { id: 'magic', label: 'Магия', hint: 'заклинания, ритуалы, проклятия, школы магии' },
  { id: 'religion', label: 'Боги и вера', hint: 'божества, религии, праздники, святые' },
  { id: 'nature', label: 'Природа', hint: 'травы, звери, камни, яды, болезни' },
  { id: 'scifi', label: 'Фантастика', hint: 'планеты, корабли, станции, корпорации' },
  { id: 'misc', label: 'Разное', hint: 'еда, напитки, песни, деньги, календари, девизы' },
]

/* ---------- описание генератора ---------- */

export interface Syllables {
  pre: readonly string[]
  mid?: readonly string[]
  suf: readonly string[]
}

export type Recipe =
  | {
      kind: 'syllables'
      m: Syllables
      /** нет f — генератор без выбора пола */
      f?: Syllables
      /** вероятность среднего слога, по умолчанию 0.3 */
      midChance?: number
      /** допустимая длина имени, по умолчанию 3–13 */
      len?: [number, number]
    }
  | {
      kind: 'markov'
      /** образцы — не меньше 25, лучше 50+; без пробелов */
      m: readonly string[]
      f?: readonly string[]
      /** порядок цепи: 2 — свободнее, 3 — ближе к образцам (по умолчанию 3) */
      order?: 2 | 3
      len?: [number, number]
      /** можно ли выдавать сами образцы (по умолчанию нет) */
      allowSeeds?: boolean
    }
  | {
      kind: 'template'
      /** шаблоны: общие или раздельно для мужского и женского варианта */
      patterns: readonly string[] | { m: readonly string[]; f: readonly string[] }
      lists: Record<string, readonly string[]>
    }

export interface GeneratorDef {
  /** латиницей через дефис, уникален во всём каталоге: 'elf-high' */
  id: string
  title: string
  category: CategoryId
  /** подгруппа внутри категории — для группировки в списке: 'Эльфы' */
  group?: string
  /** одна-две фразы: что генерирует и в каком духе */
  description: string
  /** слова для поиска */
  tags?: readonly string[]
  /** основной рецепт (имя / название) */
  recipe: Recipe
  /** фамилия, клан, прозвище — шаблон, где {name} — имя из recipe; можно отключить галочкой */
  family?: { label: string; recipe: Recipe & { kind: 'template' } }
}

export interface Generated {
  text: string
  sex?: Sex
}

/* ---------- фильтры ---------- */

const BLOCKLIST = [
  'хуй', 'хуе', 'хуя', 'хер', 'пизд', 'бля', 'еба', 'ебу', 'ебл', 'еби', 'ебн', 'муда', 'мудо', 'сука', 'суки', 'сучк',
  'жоп', 'говн', 'дерьм', 'срак', 'сран', 'ссак', 'перд', 'залуп', 'шлюх', 'гондон', 'гандон', 'дроч',
  'пидо', 'пидр', 'педик', 'пися', 'писю', 'блев', 'дебил', 'идиот', 'чмо', 'дура', 'какаш',
]

/**
 * Брань в тексте. Готовые фразы проверяются по началу слов («хлеба», «корабля» — можно),
 * выдуманные имена (anywhere) — по любому месту слова: там брань может спрятаться внутри.
 */
export function isBlocked(text: string, anywhere = false): boolean {
  const s = text.toLowerCase().replace(/ё/g, 'е')
  if (anywhere) return BLOCKLIST.some((b) => s.includes(b))
  const words = s.split(/[^а-яa-z]+/).filter(Boolean)
  return words.some((w) => BLOCKLIST.some((b) => w.startsWith(b)))
}

const VOWELS = 'аеёиоуыэюяaeiouy'

/** Одно слово выглядит произносимым: без завалов согласных/гласных и тройных букв */
export function pronounceable(word: string, len: [number, number] = [3, 13]): boolean {
  const s = word.toLowerCase()
  if (s.length < len[0] || s.length > len[1]) return false
  // двухбуквенный слог трижды подряд («лилили») или кусок от трёх букв дважды («лиллилли», «ракирракир»)
  if (/(.{2})\1\1/.test(s) || /(.{3,})\1/.test(s)) return false
  if ('ьъйы'.includes(s[0])) return false
  let v = 0
  let c = 0
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (ch === "'" || ch === '-' || ch === '’') {
      v = 0
      c = 0
      continue
    }
    if (i >= 2 && ch === s[i - 1] && ch === s[i - 2]) return false
    if (VOWELS.includes(ch)) {
      v++
      c = 0
      if (v >= 3) return false
    } else if (ch === 'ь' || ch === 'ъ') {
      if (i > 0 && 'ьъй'.includes(s[i - 1])) return false
    } else {
      c++
      v = 0
      if (c >= 4) return false
    }
  }
  return !isBlocked(s, true)
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/* ---------- согласование ---------- */

/** «Тёмный» → нужный род или множественное число */
export function agree(adjM: string, g: WordGender): string {
  if (g === 'm') return adjM
  const end = adjM.slice(-2)
  if (!['ый', 'ий', 'ой'].includes(end)) return adjM // не прилагательное — как есть
  const stem = adjM.slice(0, -2)
  const last = stem.slice(-1).toLowerCase()
  const soft = end === 'ий' && !'гкхжшщч'.includes(last)
  if (g === 'p') return stem + ('гкхжшщч'.includes(last) || soft ? 'ие' : 'ые')
  if (soft) return stem + (g === 'f' ? 'яя' : 'ее')
  if (end === 'ий' && 'жшщч'.includes(last)) return stem + (g === 'f' ? 'ая' : 'ее')
  return stem + (g === 'f' ? 'ая' : 'ое')
}

/** «Башня|f» → слово и род (без пометки — мужской) */
export function parseWord(entry: string): { w: string; g: WordGender } {
  const i = entry.lastIndexOf('|')
  if (i < 0) return { w: entry, g: 'm' }
  const g = entry.slice(i + 1) as WordGender
  return { w: entry.slice(0, i), g: 'mfnp'.includes(g) && g.length === 1 ? g : 'm' }
}

/* ---------- слоги ---------- */

function fromSyllables(r: Extract<Recipe, { kind: 'syllables' }>, sex: Sex, rng: Rng): string {
  const syl = (sex === 'f' && r.f) || r.m
  const len = r.len ?? [3, 13]
  let last = ''
  for (let i = 0; i < 60; i++) {
    const mid = syl.mid?.length && rng() < (r.midChance ?? 0.3) ? pick(syl.mid, rng) : ''
    last = cap((pick(syl.pre, rng) + mid + pick(syl.suf, rng)).toLowerCase())
    if (pronounceable(last, len)) return last
  }
  return last
}

/* ---------- цепь Маркова ---------- */

interface Chain {
  order: number
  next: Map<string, string[]>
  seeds: Set<string>
}

const chains = new WeakMap<readonly string[], Map<number, Chain>>()

function chainFor(seeds: readonly string[], order: number): Chain {
  let byOrder = chains.get(seeds)
  if (!byOrder) chains.set(seeds, (byOrder = new Map()))
  const cached = byOrder.get(order)
  if (cached) return cached
  const next = new Map<string, string[]>()
  const set = new Set<string>()
  for (const raw of seeds) {
    const w = raw.trim().toLowerCase()
    if (!w) continue
    set.add(w)
    const s = '^'.repeat(order) + w + '$'
    for (let i = order; i < s.length; i++) {
      const key = s.slice(i - order, i)
      const list = next.get(key)
      if (list) list.push(s[i])
      else next.set(key, [s[i]])
    }
  }
  const chain = { order, next, seeds: set }
  byOrder.set(order, chain)
  return chain
}

const endingSets = new WeakMap<readonly string[], Set<string>>()

/** окончания образцов (последние 3 буквы, а для коротких — всё слово) */
function endingsOf(seeds: readonly string[]): Set<string> {
  let set = endingSets.get(seeds)
  if (!set) {
    set = new Set(seeds.map((x) => x.trim().toLowerCase().slice(-3)).filter(Boolean))
    endingSets.set(seeds, set)
  }
  return set
}

/**
 * Окончание звучит как у другого пола: «Берг», «Торд» из женской цепи (Ингеборг, Асгерд).
 * Отбрасываем, если такое окончание есть только у образцов противоположного пола.
 */
function soundsLikeOtherSex(word: string, own: readonly string[], other: readonly string[] | undefined): boolean {
  if (!other) return false
  const end = word.toLowerCase().slice(-3)
  return endingsOf(other).has(end) && !endingsOf(own).has(end)
}

/** доля шагов, где цепь 3 порядка «забывает» одну букву истории — больше разнообразия, тот же стиль */
const BACKOFF = 0.3

function fromMarkov(r: Extract<Recipe, { kind: 'markov' }>, sex: Sex, rng: Rng): string {
  const seeds = (sex === 'f' && r.f) || r.m
  const other = r.f ? (seeds === r.f ? r.m : r.f) : undefined
  const len = r.len ?? [3, 14]
  const hi = r.order ?? 3
  const c3 = chainFor(seeds, hi)
  const c2 = chainFor(seeds, 2)
  let fallback = ''
  for (let attempt = 0; attempt < 120; attempt++) {
    let out = ''
    for (let guard = 0; guard <= len[1] + 2; guard++) {
      const h = '^'.repeat(hi) + out
      const useLow = hi === 3 && rng() < BACKOFF
      const opts = (useLow ? c2.next.get(h.slice(-2)) : c3.next.get(h.slice(-hi))) ?? c2.next.get(h.slice(-2))
      if (!opts) break
      const ch = pick(opts, rng)
      if (ch === '$') break
      out += ch
    }
    if (!out) continue
    fallback = fallback || out
    if (!r.allowSeeds && c3.seeds.has(out)) continue
    const word = out
      .split(/([-' ])/)
      .map((p) => cap(p))
      .join('')
    if (attempt < 60 && soundsLikeOtherSex(word, seeds, other)) continue
    if (pronounceable(word.replace(/ /g, ''), len)) return word
  }
  return cap(fallback || pick(seeds, rng))
}

/* ---------- шаблоны ---------- */

export interface Ctx {
  rng: Rng
  sex: Sex
  /** вызов другого генератора по id — даёт каталог */
  call: (id: string, sex: Sex) => string
  /** {name} — имя из основного рецепта */
  name?: () => string
}

/** Шаблон с весом «3:…» */
function weighted(patterns: readonly string[], rng: Rng): string {
  let total = 0
  const parsed = patterns.map((p) => {
    const m = /^(\d+):/.exec(p)
    const w = m ? Number(m[1]) : 1
    total += w
    return { w, p: m ? p.slice(m[0].length) : p }
  })
  let x = rng() * total
  for (const it of parsed) {
    x -= it.w
    if (x < 0) return it.p
  }
  return parsed[parsed.length - 1].p
}

export function fillTemplate(r: Extract<Recipe, { kind: 'template' }>, ctx: Ctx): string {
  const list = Array.isArray(r.patterns) ? (r.patterns as readonly string[]) : (r.patterns as { m: readonly string[]; f: readonly string[] })[ctx.sex]
  let pattern = weighted(list, ctx.rng)
  // необязательные части и варианты
  pattern = pattern.replace(/\?\{([^?]*)\}\?/g, (_, inner: string) => (ctx.rng() < 0.5 ? inner : ''))
  pattern = pattern.replace(/\[([^\]]+)\]/g, (_, inner: string) => pick(inner.split('|'), ctx.rng))

  const chosen = new Map<string, { w: string; g: WordGender }[]>()
  const take = (key: string, nth: number) => {
    const words = r.lists[key]
    if (!words?.length) return { w: `?${key}?`, g: 'm' as WordGender }
    const have = chosen.get(key) ?? []
    while (have.length < nth) {
      let w = parseWord(pick(words, ctx.rng))
      for (let i = 0; i < 12 && have.some((h) => h.w === w.w); i++) w = parseWord(pick(words, ctx.rng))
      have.push(w)
    }
    chosen.set(key, have)
    return have[nth - 1]
  }

  // сначала слоты без согласования, чтобы {adj>noun} знал род, даже если noun стоит позже
  const tokens = [...pattern.matchAll(/\{([^}]+)\}/g)].map((m) => m[1])
  for (const t of tokens) {
    const m = /^([a-zA-Z_]\w*)(?:#(\d))?$/.exec(t)
    if (m && m[1] !== 'name') take(m[1], Number(m[2] ?? 1))
  }

  const out = pattern.replace(/\{([^}]+)\}/g, (_, t: string) => {
    if (t === 'name') return ctx.name ? ctx.name() : ''
    if (t.startsWith('@')) return ctx.call(t.slice(1), ctx.sex)
    const num = /^N:(\d+)-(\d+)$/.exec(t)
    if (num) return String(Number(num[1]) + Math.floor(ctx.rng() * (Number(num[2]) - Number(num[1]) + 1)))
    // {adj>sex} — согласовать с полом персонажа
    const sx = /^([a-zA-Z_]\w*)>sex$/.exec(t)
    if (sx) return agree(parseWord(pick(r.lists[sx[1]] ?? ['?'], ctx.rng)).w, ctx.sex)
    const ag = /^([a-zA-Z_]\w*)>([a-zA-Z_]\w*)(?:#(\d))?$/.exec(t)
    if (ag) {
      const target = take(ag[2], Number(ag[3] ?? 1))
      return agree(parseWord(pick(r.lists[ag[1]] ?? ['?'], ctx.rng)).w, target.g)
    }
    const m = /^([a-zA-Z_]\w*)(?:#(\d))?$/.exec(t)
    if (m) return take(m[1], Number(m[2] ?? 1)).w
    return t
  })
  return cap(out.replace(/\s{2,}/g, ' ').replace(/\s+([,.!?])/g, '$1').trim())
}

/* ---------- запуск ---------- */

export function runRecipe(r: Recipe, ctx: Ctx): string {
  if (r.kind === 'syllables') return fromSyllables(r, ctx.sex, ctx.rng)
  if (r.kind === 'markov') return fromMarkov(r, ctx.sex, ctx.rng)
  return fillTemplate(r, ctx)
}

/** Есть ли у генератора выбор пола */
export function isGendered(def: GeneratorDef): boolean {
  const r = def.recipe
  if (r.kind === 'template') return !Array.isArray(r.patterns)
  return !!r.f
}
