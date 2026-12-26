/** Генераторы: тема наборов, текст набора и ссылки (поделиться, открыть как НИП). */
import type { GeneratedSet, SetPerson, SetMeta } from '../../api/namegen'
import { readString } from '../../lib/storage'
import { HUB } from './tree'

/* ---------- готовые наборы: НИП, таверна, лавка, поселение, банда, зацепка, корабль ---------- */

/** Выбранная тема — одна на все наборы («тема мира»): лавка, таверна и НИП подхватят её */
export const THEME_KEY = 'vantage.generators.theme'
export const RANDOM_THEME = 'random'
export const NO_THEME = 'none'

export function readTheme(): string {
  return readString(THEME_KEY) || RANDOM_THEME
}

export const setValueText = (v: string | string[]) => (Array.isArray(v) ? v.join('; ') : v)

export const setToText = (set: GeneratedSet) =>
  [
    ...(set.theme ? [`Тема: ${set.theme_label}`] : []),
    ...set.fields.map((f) => (Array.isArray(f.value) ? [`${f.label}:`, ...f.value.map((x) => `  ${x}`)].join('\n') : `${f.label}: ${f.value}`)),
  ].join('\n')

/** Ссылка на набор: зерно, выбор темы и настройки — сервер соберёт тот же набор */
export function setLink(meta: SetMeta, set: GeneratedSet, themeChoice: string): string {
  const p = new URLSearchParams()
  if (set.seed != null) p.set('seed', String(set.seed))
  p.set('theme', themeChoice)
  for (const [k, v] of Object.entries(set.options)) p.set(`o.${k}`, v)
  return `${window.location.origin}${HUB}/${meta.id}?${p}`
}

/** «Открыть как НИП»: генератор НИП с этим именем, народом, полом и ролью, в той же теме */
export function npcHref(p: SetPerson, set: GeneratedSet): string {
  const q = new URLSearchParams({ person: p.name, people: p.people, sex: p.sex, theme: set.theme ?? NO_THEME })
  if (p.role) q.set('role', p.role)
  if (p.gen) q.set('gen', p.gen)
  return `${HUB}/npc?${q}`
}

/** откуда товар — допишется в описание сохранённого предмета: «лавка «Серебряная Пуговица»» */
export function goodsSource(set: GeneratedSet): string | undefined {
  const name = set.fields.find((f) => f.key === set.title_field)?.value
  if (typeof name !== 'string' || !name) return undefined
  return set.kind === 'shop' ? `лавка «${name}»` : name
}
