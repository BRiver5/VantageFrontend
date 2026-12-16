/**
 * Данные для иллюстраций статьи «Как считается сложность боя»: всё считается той же
 * моделью, что и прогноз (combatSim), на учебном примере — четыре героя 3 уровня против огров.
 */
import { hitChance, simulate, SWING, typicalHero, type Dice, type SimResult, type SimUnit } from './combatSim'
import { seededRandom } from '../lib/random'

/** Огр (правила 2024): 68 хитов, КД 11, Палица +6, 13 (2к8 + 4) дробящего */
export const exampleOgre = (i: number): SimUnit => ({ key: `ogre${i}`, name: 'Огр', hp: 68, ac: 11, attacks: [{ bonus: 6, dice: [{ n: 2, d: 8 }], flat: 4 }] })
export const exampleParty = (level = 3, n = 4): SimUnit[] => Array.from({ length: n }, (_, i) => typicalHero(level, `h${i}`, `Герой ${i + 1}`))

/** Шанс попасть по каждому КД: 1 — промах, 20 — попадание всегда */
export function hitCurve(bonus: number, from = 8, to = 24): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = []
  for (let ac = from; ac <= to; ac++) out.push({ x: ac, y: hitChance(bonus, ac) })
  return out
}

/** Точное распределение суммы костей + прибавки: вероятность каждого значения */
export function damagePmf(dice: Dice[], flat = 0): { value: number; p: number }[] {
  let dist = new Map<number, number>([[0, 1]])
  for (const x of dice) {
    for (let k = 0; k < x.n; k++) {
      const next = new Map<number, number>()
      for (const [s, p] of dist) for (let f = 1; f <= x.d; f++) next.set(s + f, (next.get(s + f) ?? 0) + p / x.d)
      dist = next
    }
  }
  return [...dist.entries()].sort((a, b) => a[0] - b[0]).map(([v, p]) => ({ value: v + flat, p }))
}

/**
 * Как оценка шанса победы устаканивается с числом разыгранных боёв: после каждого боя —
 * доля побед на этот момент. Отмечены точки на checkpoints.
 */
export function convergence(heroes: SimUnit[], monsters: SimUnit[], runs: number, seed: number, checkpoints: number[]): { x: number; y: number }[] {
  const rng = seededRandom(seed)
  const marks = new Set(checkpoints)
  let wins = 0
  const out: { x: number; y: number }[] = []
  for (let i = 1; i <= runs; i++) {
    if (simulate(heroes, monsters, 1, rng).win > 0) wins++
    if (marks.has(i)) out.push({ x: i, y: wins / i })
  }
  return out
}

/** Исходы для 1…n одинаковых противников: тот же прогноз, что на странице */
export function outcomesByCount(heroes: SimUnit[], make: (i: number) => SimUnit, counts: number[], runs = 1500, seed = 11): { count: number; r: SimResult }[] {
  return counts.map((count) => ({ count, r: simulate(heroes, Array.from({ length: count }, (_, i) => make(i)), runs, seededRandom(seed + count)) }))
}

/** Плотность множителя удачи стороны: треугольник от 1−SWING до 1+SWING */
export function luckDensity(steps = 24): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = []
  for (let i = 0; i <= steps; i++) {
    const x = 1 - SWING + (2 * SWING * i) / steps
    out.push({ x, y: Math.max(0, 1 - Math.abs(x - 1) / SWING) / SWING })
  }
  return out
}
