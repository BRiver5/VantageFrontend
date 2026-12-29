/** Генераторы: тема наборов, текст набора и ссылки (поделиться). */
import type { GeneratedSet, NpcRef, SetMeta } from '../../api/namegen'
import { refQuery } from '../../npc/npcRef'
import { readString } from '../../lib/storage'
import { genHref } from './tools'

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

/** Недавние строки: сервер не станет их повторять */
export const linesOf = (sets: GeneratedSet[]): string[] =>
  [...new Set(sets.flatMap((s) => s.fields.flatMap((f) => f.value)))].filter((x) => x.length <= 300).slice(0, 200)

/** Ссылка на набор: зерно, выбор темы, настройки и перебросы — сервер соберёт тот же набор */
export const setLink = (meta: SetMeta, set: GeneratedSet, from: Partial<NpcRef>): string =>
  `${window.location.origin}${genHref(meta.id)}?${refQuery({ ...from, seed: set.seed ?? undefined, options: set.options, rolls: set.rolls })}`

/** откуда товар — допишется в описание сохранённого предмета: «лавка «Серебряная Пуговица»» */
export function goodsSource(set: GeneratedSet): string | undefined {
  const name = set.fields.find((f) => f.key === set.title_field)?.value
  if (typeof name !== 'string' || !name) return undefined
  return set.kind === 'shop' ? `лавка «${name}»` : name
}
