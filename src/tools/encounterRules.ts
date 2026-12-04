/**
 * Сложность боя по Руководству мастера 2024: бюджет опыта на героя по уровню
 * (низкая / умеренная / высокая), без множителя за число противников.
 * Плюс общая «шкала» для страницы — одна форма для обеих редакций.
 */
import { DIFFICULTY_RU, rateEncounter, xpForCr, type Difficulty } from '../rooms/gm/encounter'

type Cr = number | string | null | undefined

export type Difficulty2024 = 'below' | 'low' | 'moderate' | 'high' | 'beyond'

export const DIFFICULTY_2024_RU: Record<Difficulty2024, string> = {
  below: 'Ниже низкой',
  low: 'Низкая',
  moderate: 'Умеренная',
  high: 'Высокая',
  beyond: 'Выше высокой',
}

/** Бюджет опыта на героя по уровню: низкая, умеренная, высокая */
const BUDGETS_2024: [number, number, number][] = [
  [50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100],
  [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100], [1300, 2000, 2600], [1600, 2300, 3100],
  [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400], [2900, 4900, 6200], [3300, 5400, 7800],
  [3800, 6100, 9800], [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200], [6400, 13200, 22000],
]

const levelIndex = (level: number) => Math.min(20, Math.max(1, Math.round(level || 1))) - 1

export interface Budgets2024 {
  low: number
  moderate: number
  high: number
}

export function partyBudgets2024(levels: number[]): Budgets2024 {
  const out: Budgets2024 = { low: 0, moderate: 0, high: 0 }
  for (const level of levels) {
    const [l, m, h] = BUDGETS_2024[levelIndex(level)]
    out.low += l
    out.moderate += m
    out.high += h
  }
  return out
}

export interface Rating2024 {
  totalXp: number
  budgets: Budgets2024
  difficulty: Difficulty2024
  label: string
}

/**
 * Бюджет — потолок: бой, уложившийся в бюджет низкой сложности, — низкий;
 * перерасход бюджета высокой — «выше высокой». «Ниже низкой» — когда оценивать
 * нечего: нет противников или нет героев.
 */
export function rate2024(levels: number[], crs: Cr[]): Rating2024 {
  const budgets = partyBudgets2024(levels)
  const totalXp = crs.reduce<number>((sum, cr) => sum + xpForCr(cr), 0)
  const difficulty: Difficulty2024 =
    levels.length === 0 || totalXp <= 0
      ? 'below'
      : totalXp <= budgets.low
        ? 'low'
        : totalXp <= budgets.moderate
          ? 'moderate'
          : totalXp <= budgets.high
            ? 'high'
            : 'beyond'
  return { totalXp, budgets, difficulty, label: DIFFICULTY_2024_RU[difficulty] }
}

/* ---------- общая шкала для страницы ---------- */

export type RulesEdition = '2014' | '2024'

/** 0 — пустяк … 4 — смертельно */
export type Tone = 0 | 1 | 2 | 3 | 4

export interface MeterTick {
  key: string
  label: string
  xp: number
}

export interface MeterSegment {
  from: number
  /** null — до конца шкалы */
  to: number | null
  tone: Tone
  label: string
}

export interface EncounterMeter {
  edition: RulesEdition
  /** ключ сложности (Difficulty для 2014, Difficulty2024 для 2024) */
  difficulty: Difficulty | Difficulty2024
  label: string
  tone: Tone
  /** опыт, который сравнивается с порогами (2014 — с множителем) */
  xp: number
  /** опыт за всех противников — его получат герои */
  baseXp: number
  /** только 2014 */
  multiplier: number | null
  /** только 2014: дневной бюджет партии и доля боя в нём */
  dayBudget: number | null
  dayShare: number | null
  /** пороги по возрастанию */
  ticks: MeterTick[]
  /** закрашенные участки шкалы по порядку */
  segments: MeterSegment[]
  /** сколько порогов опыт боя достиг (xp ≥ порога) */
  reached: number
  /** правая граница шкалы */
  scaleMax: number
  partySize: number
  monsters: number
}

const TONE_2014: Record<Difficulty, Tone> = { trivial: 0, easy: 1, medium: 2, hard: 3, deadly: 4 }
const TONE_2024: Record<Difficulty2024, Tone> = { below: 0, low: 1, moderate: 2, high: 3, beyond: 4 }

const scaleFor = (ticks: MeterTick[], xp: number) => {
  const top = ticks.length ? ticks[ticks.length - 1].xp : 0
  return Math.max(top * 1.25, xp * 1.08, 1)
}

export function rateMeter(edition: RulesEdition, levels: number[], crs: Cr[]): EncounterMeter {
  if (edition === '2014') {
    const r = rateEncounter(levels, crs)
    const t = r.thresholds
    const ticks: MeterTick[] = [
      { key: 'easy', label: DIFFICULTY_RU.easy, xp: t.easy },
      { key: 'medium', label: DIFFICULTY_RU.medium, xp: t.medium },
      { key: 'hard', label: DIFFICULTY_RU.hard, xp: t.hard },
      { key: 'deadly', label: DIFFICULTY_RU.deadly, xp: t.deadly },
    ]
    // 2014: порог — нижняя граница своей сложности
    const segments: MeterSegment[] = [
      { from: 0, to: t.easy, tone: 0, label: DIFFICULTY_RU.trivial },
      { from: t.easy, to: t.medium, tone: 1, label: DIFFICULTY_RU.easy },
      { from: t.medium, to: t.hard, tone: 2, label: DIFFICULTY_RU.medium },
      { from: t.hard, to: t.deadly, tone: 3, label: DIFFICULTY_RU.hard },
      { from: t.deadly, to: null, tone: 4, label: DIFFICULTY_RU.deadly },
    ]
    return {
      edition,
      difficulty: r.difficulty,
      label: DIFFICULTY_RU[r.difficulty],
      tone: TONE_2014[r.difficulty],
      xp: r.adjustedXp,
      baseXp: r.baseXp,
      multiplier: r.multiplier,
      dayBudget: t.day,
      dayShare: r.dayShare,
      ticks,
      segments,
      reached: levels.length ? ticks.filter((k) => r.adjustedXp >= k.xp).length : 0,
      scaleMax: scaleFor(ticks, r.adjustedXp),
      partySize: r.partySize,
      monsters: r.monsters,
    }
  }

  const r = rate2024(levels, crs)
  const b = r.budgets
  const ticks: MeterTick[] = [
    { key: 'low', label: DIFFICULTY_2024_RU.low, xp: b.low },
    { key: 'moderate', label: DIFFICULTY_2024_RU.moderate, xp: b.moderate },
    { key: 'high', label: DIFFICULTY_2024_RU.high, xp: b.high },
  ]
  // 2024: бюджет — верхняя граница своей сложности
  const segments: MeterSegment[] = [
    { from: 0, to: b.low, tone: 1, label: DIFFICULTY_2024_RU.low },
    { from: b.low, to: b.moderate, tone: 2, label: DIFFICULTY_2024_RU.moderate },
    { from: b.moderate, to: b.high, tone: 3, label: DIFFICULTY_2024_RU.high },
    { from: b.high, to: null, tone: 4, label: DIFFICULTY_2024_RU.beyond },
  ]
  return {
    edition,
    difficulty: r.difficulty,
    label: r.label,
    tone: TONE_2024[r.difficulty],
    xp: r.totalXp,
    baseXp: r.totalXp,
    multiplier: null,
    dayBudget: null,
    dayShare: null,
    ticks,
    segments,
    reached: levels.length ? ticks.filter((k) => r.totalXp >= k.xp).length : 0,
    scaleMax: scaleFor(ticks, r.totalXp),
    partySize: levels.length,
    monsters: crs.length,
  }
}
