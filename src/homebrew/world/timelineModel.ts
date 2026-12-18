/**
 * Хронология мира: эпохи, опорные события-подсказки по жанру и раскладка шкалы (эпохи полосами,
 * события точками, «сейчас» — отметкой). Общая для мастера мира, редактора и страницы мира.
 */
import type { HomebrewEra, HomebrewTimelineEvent } from '../../api/homebrewTypes'

/** Опорное событие-подсказка: смещение — сколько лет до «сейчас» (примерно, пользователь поправит) */
export interface Anchor {
  id: string
  title: string
  ago: number
}

const BASE: Anchor[] = [
  { id: 'creation', title: 'Сотворение мира', ago: 10000 },
  { id: 'first-peoples', title: 'Пробуждение первых народов', ago: 5000 },
  { id: 'first-kingdom', title: 'Основание первого королевства', ago: 2000 },
  { id: 'great-war', title: 'Великая война', ago: 1200 },
  { id: 'fall', title: 'Падение империи', ago: 800 },
  { id: 'cataclysm', title: 'Катастрофа, изменившая мир', ago: 400 },
  { id: 'capital', title: 'Основание нынешней столицы', ago: 250 },
  { id: 'now', title: 'То, что происходит сейчас', ago: 0 },
]

const BY_GENRE: Record<string, Anchor[]> = {
  classic: [{ id: 'dragons', title: 'Изгнание драконов', ago: 1500 }],
  dark: [
    { id: 'plague', title: 'Пришествие чумы', ago: 90 },
    { id: 'gods-death', title: 'Смерть богов', ago: 600 },
  ],
  sea: [
    { id: 'flood', title: 'Великий потоп', ago: 3000 },
    { id: 'discovery', title: 'Открытие дальних островов', ago: 300 },
  ],
  desert: [{ id: 'sands', title: 'Древнее царство уходит в пески', ago: 1800 }],
  north: [{ id: 'long-winter', title: 'Долгая зима', ago: 700 }],
  magitech: [{ id: 'first-engine', title: 'Первая паровая машина', ago: 60 }],
  highmagic: [{ id: 'mage-war', title: 'Война архимагов', ago: 900 }],
  war: [{ id: 'current-war', title: 'Начало нынешней войны', ago: 7 }],
}

/** Подсказки по жанру — сначала жанровые, потом общие, в порядке от древних к нынешним */
export function anchorsFor(genre?: string | null): Anchor[] {
  return [...(genre ? (BY_GENRE[genre] ?? []) : []), ...BASE].sort((a, b) => b.ago - a.ago)
}

/** Пример эпох для «подставить пример»: от «сейчас» назад */
export function exampleEras(now: number, newId: () => string): HomebrewEra[] {
  return [
    { id: newId(), name: 'Эпоха Основания', start: now - 3000, end: now - 1200 },
    { id: newId(), name: 'Эпоха Войн', start: now - 1200, end: now - 300 },
    { id: newId(), name: 'Нынешние дни', start: now - 300, end: null },
  ]
}

/** Эпоха, в которую попадает год (последняя подходящая — если эпохи перекрываются) */
export function eraOf(year: number, eras: readonly HomebrewEra[] | undefined): HomebrewEra | null {
  let found: HomebrewEra | null = null
  for (const e of eras ?? []) if (year >= e.start && (e.end == null || year <= e.end)) found = e
  return found
}

export interface ScaleLayout {
  min: number
  max: number
  /** доля 0…1 по шкале */
  at: (year: number) => number
  eras: { era: HomebrewEra; from: number; to: number }[]
  events: { event: HomebrewTimelineEvent; x: number }[]
  now: number | null
}

/** Раскладка шкалы: границы по эпохам, событиям и «сейчас», с полями по краям. null — нечего рисовать */
export function scaleLayout(eras: readonly HomebrewEra[] = [], events: readonly HomebrewTimelineEvent[] = [], current?: number | null): ScaleLayout | null {
  const years = [...eras.flatMap((e) => [e.start, e.end ?? e.start]), ...events.map((e) => e.year), ...(current != null ? [current] : [])]
  if (!eras.length && events.length < 2) return null
  let min = Math.min(...years)
  let max = Math.max(...years)
  if (max === min) max = min + 1
  const pad = (max - min) * 0.04
  min -= pad
  max += pad
  const at = (y: number) => (y - min) / (max - min)
  // эпоха без конца тянется до «сейчас» или до последнего события
  const end = Math.max(...years)
  return {
    min,
    max,
    at,
    eras: [...eras].sort((a, b) => a.start - b.start).map((era) => ({ era, from: at(era.start), to: at(era.end ?? end) })),
    events: [...events].sort((a, b) => a.year - b.year).map((event) => ({ event, x: at(event.year) })),
    now: current != null ? at(current) : null,
  }
}
