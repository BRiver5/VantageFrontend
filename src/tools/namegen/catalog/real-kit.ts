/**
 * Помощники для каталога «Народы мира»: короткая запись образцов, фамилий с женскими формами и отчеств.
 */
import type { GeneratorDef, Recipe } from '../engine'

type Markov = Extract<Recipe, { kind: 'markov' }>
type Template = Extract<Recipe, { kind: 'template' }>
type Patterns = Template['patterns']
type Lists = Record<string, readonly string[]>

/** «Иван Пётр» → ['Иван', 'Пётр']; если есть запятые — делит по запятым («ван ден Берг, де Йонг») */
export const w = (s: string): string[] =>
  (s.includes(',') ? s.split(',') : s.split(/\s+/)).map((x) => x.trim()).filter(Boolean)

/** Цепь Маркова по реальным именам: по умолчанию может выдавать и сами образцы */
export const mk = (m: string, f?: string, o: { order?: 2 | 3; len?: [number, number]; allowSeeds?: boolean } = {}): Markov => ({
  kind: 'markov',
  m: w(m),
  ...(f ? { f: w(f) } : {}),
  allowSeeds: o.allowSeeds ?? true,
  ...(o.order ? { order: o.order } : {}),
  ...(o.len ? { len: o.len } : {}),
})

export const tpl = (patterns: Patterns, lists: Lists = {}): Template => ({ kind: 'template', patterns, lists })

export const syl = (
  m: { pre: string; mid?: string; suf: string },
  f?: { pre: string; mid?: string; suf: string },
  midChance = 0.25,
): Recipe => {
  const conv = (s: { pre: string; mid?: string; suf: string }) => ({
    pre: w(s.pre),
    ...(s.mid ? { mid: w(s.mid) } : {}),
    suf: s.suf.split(/\s+/).map((x) => (x === '_' ? '' : x)),
  })
  return { kind: 'syllables', m: conv(m), ...(f ? { f: conv(f) } : {}), midChance }
}

export type Family = NonNullable<GeneratorDef['family']>

export const fam = (label: string, patterns: Patterns, lists: Lists = {}): Family => ({ label, recipe: tpl(patterns, lists) })

export function def(
  id: string,
  title: string,
  group: string,
  description: string,
  tags: string,
  recipe: Recipe,
  family?: Family,
): GeneratorDef {
  return { id, title, category: 'real', group, description, tags: w(tags), recipe, ...(family ? { family } : {}) }
}

/* ---------- фамилии ---------- */

export interface Sur {
  m: string[]
  f: string[]
}

/** «Иванов Гаек/Гайкова» → мужские и женские формы; без «/» женская форма — по правилу toF */
export function sur(src: string, toF: (m: string) => string = (x) => x): Sur {
  const m: string[] = []
  const f: string[] = []
  for (const t of w(src)) {
    const [a, b] = t.split('/')
    m.push(a)
    f.push(b ?? toF(a))
  }
  return { m, f }
}

/** Иванов → Иванова, Ковальский → Ковальская, Толстой → Толстая; Шевченко, Черных — без изменений */
export const slavF = (s: string): string => {
  if (/(ий|ый|ой)$/.test(s) && s.length > 4) return s.slice(0, -2) + 'ая'
  if (/(ов|ев|ёв|ин|ын)$/.test(s)) return s + 'а'
  return s
}

/** Обычный шаблон «имя фамилия» с отдельными мужскими и женскими формами */
export const famSur = (s: Sur, label = 'Фамилия', extra: { m?: string[]; f?: string[]; lists?: Lists } = {}): Family =>
  fam(label, { m: extra.m ?? ['{name} {sm}'], f: extra.f ?? ['{name} {sf}'] }, { sm: s.m, sf: s.f, ...extra.lists })

/** Фамилия одинакова для обоих полов */
export const famSame = (src: string, label = 'Фамилия', patterns: string[] = ['{name} {s}'], lists: Lists = {}): Family =>
  fam(label, patterns, { s: w(src), ...lists })

/* ---------- русские отчества ---------- */

const PATR_EXCEPT: Record<string, [string, string]> = {
  Пётр: ['Петрович', 'Петровна'],
  Павел: ['Павлович', 'Павловна'],
  Лев: ['Львович', 'Львовна'],
  Яков: ['Яковлевич', 'Яковлевна'],
  Михаил: ['Михайлович', 'Михайловна'],
  Илья: ['Ильич', 'Ильинична'],
  Никита: ['Никитич', 'Никитична'],
  Кузьма: ['Кузьмич', 'Кузьминична'],
  Фома: ['Фомич', 'Фоминична'],
  Лука: ['Лукич', 'Лукинична'],
  Савва: ['Саввич', 'Саввична'],
}

/** Иван → Иванович/Ивановна, Сергей → Сергеевич, Григорий → Григорьевич, Игорь → Игоревич */
export function ruPatr(n: string): [string, string] {
  if (PATR_EXCEPT[n]) return PATR_EXCEPT[n]
  if (n.endsWith('ий')) {
    const st = n.slice(0, -2) + 'ь'
    return [st + 'евич', st + 'евна']
  }
  if (n.endsWith('й') || n.endsWith('ь')) {
    const st = n.slice(0, -1)
    return [st + 'евич', st + 'евна']
  }
  if (n.endsWith('а')) {
    const st = n.slice(0, -1)
    return [st + 'ич', st + 'ична']
  }
  return [n + 'ович', n + 'овна']
}

/** Список отцов → { pm: отчества сыновей, pf: отчества дочерей } */
export const patr = (fathers: string): { pm: string[]; pf: string[] } => {
  const p = w(fathers).map(ruPatr)
  return { pm: p.map((x) => x[0]), pf: p.map((x) => x[1]) }
}
