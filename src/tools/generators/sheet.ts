/** Генераторы: как читать набор — что в нём заголовок, подзаголовок и описание, кто люди, что остаётся закреплённым. */
import type { GeneratedSet, SetField, SetPerson } from '../../api/namegen'
import { setValueText } from './setLinks'

/** Роли полей: lead — описание под именем, без подписи; sub — первые строки таблицы. Остальное — следом */
interface Plan {
  sub?: string[]
  lead?: string
}
export const PLANS: Record<string, Plan> = {
  npc: { sub: ['people', 'occupation'], lead: 'appearance' },
  tavern: { lead: 'feature' },
  shop: { sub: ['kind'], lead: 'feature' },
  settlement: { sub: ['size'], lead: 'feature' },
  gang: { sub: ['kind'], lead: 'motto' },
  ship: { sub: ['type'], lead: 'repute' },
}
/** Знает только мастер: вслух не читать */
export const HIDDEN = ['secret', 'twist']
/** Сказанное вслух: в кавычках */
export const SPOKEN = ['motto']

/** «Бывший жрец: Вильма (человек)», «Глашатай — Риран (эльф)» → имя и кем приходится; без роли — подпись поля */
export function whoIs(line: string, label: string): [string, string] {
  const m = /^(.+?)(?:: | — )(.+)$/.exec(line)
  return m ? [m[2], m[1]] : [line, label]
}

export interface Someone {
  person: SetPerson
  name: string
  role: string
}
/** Люди поля по строкам: имя и кем приходится */
export const peopleOf = (f: SetField): Someone[] =>
  (f.persons ?? []).map((person) => {
    const line = Array.isArray(f.value) ? (f.value[person.line ?? 0] ?? '') : f.value
    const [name, role] = whoIs(line, f.label)
    return { person, name, role }
  })

export const titleOfSet = (s: GeneratedSet) => setValueText(s.fields.find((f) => f.key === s.title_field)?.value ?? '') || s.title

/** Набор по частям: cast — поля с людьми, facts — всё, чему нужна подпись */
export function readSheet(set: GeneratedSet) {
  const plan = PLANS[set.kind] ?? {}
  const by = (k?: string) => set.fields.find((f) => f.key === k)
  const head = by(set.title_field)
  const lead = by(plan.lead)
  const sub = (plan.sub ?? []).map(by).filter((f): f is SetField => !!f)
  const cast = set.fields.filter((f) => f.persons?.length && f !== head)
  const facts = set.fields.filter((f) => f !== head && f !== lead && !sub.includes(f) && !cast.includes(f))
  return { head, lead, sub, cast, facts, title: titleOfSet(set), place: set.kind !== 'npc' && set.theme ? set.theme_label : '' }
}

/** Место поселения, которое можно открыть своим генератором: «Постоялый двор: Сонный Кров» — таверна с этим названием */
export function placeAsSet(line: string): { kind: 'tavern' | 'shop'; name: string } | null {
  const at = line.indexOf(': ')
  if (at < 0) return null
  const what = line.slice(0, at)
  const name = line.slice(at + 2)
  if (/двор|таверн|трактир|корчм|харчевн|кабак|чайн|пивн/i.test(what)) return { kind: 'tavern', name }
  if (/лавк|ювелир|рынок|торг|алхим|кузн|мастерск|портн|книж|аптек|пекар/i.test(what)) return { kind: 'shop', name }
  return null
}

const sameValue = (a: SetField, b: SetField) => JSON.stringify(a.value) === JSON.stringify(b.value)

/**
 * Закреплённые строки переходят из прошлого набора в новый как были: с людьми, товарами и портретом.
 * Строки-тексты сервер и сам оставляет (fixed), а вот списки, людей и внешность возвращаем здесь;
 * такой набор по зерну уже не повторить, поэтому зерна у него нет.
 */
export function keepLocked(prev: GeneratedSet, next: GeneratedSet, locked: ReadonlySet<string>): GeneratedSet {
  if (prev.kind !== next.kind || !locked.size) return next
  let same = true
  const fields = next.fields.map((f) => {
    const old = locked.has(f.key) ? prev.fields.find((o) => o.key === f.key) : undefined
    if (!old) return f
    if (!sameValue(old, f) || old.persons?.length) same = false
    return old
  })
  if (!locked.has('appearance') || !prev.look) return { ...next, fields, seed: same ? next.seed : null }
  const face = Object.fromEntries(Object.entries(prev.state).filter(([k]) => k === 'face' || k.startsWith('look:')))
  return { ...next, fields, seed: null, look: prev.look, face: prev.face, portrait: prev.portrait, state: { ...next.state, ...face } }
}
