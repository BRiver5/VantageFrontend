/** Прогноз боя: типы бойцов и атак, кости и средний урон. */

export type Rng = () => number

export interface Dice {
  n: number
  d: number
}

export interface SimAttack {
  bonus: number
  dice: Dice[]
  flat: number
  /** откуда атака у героя: оружие или заговор */
  kind?: 'weapon' | 'spell'
}

export interface SimUnit {
  key: string
  name: string
  hp: number
  ac: number
  /** атаки действием за раунд по порядку */
  attacks: SimAttack[]
  /** атаки бонусным действием каждый ход (Боевые искусства) */
  bonusAttacks?: SimAttack[]
  /** раз в ход к первому попаданию (Скрытая атака) */
  onHit?: Dice[]
  /** запас добавок к первому попаданию за ход (Божественная кара): к8 на каждую */
  smites?: number[]
  /** ограниченные лишние атаки: Всплеск действий, Шквал ударов */
  bursts?: { attacks: SimAttack[]; uses: number }[]
  /** ячейки на урон: число по кругам 1–9 (индекс 0 — 1 круг) */
  spells?: { slots: number[]; attack: number; area: boolean }
  /** множитель входящего урона: Ярость — 0.5 */
  resist?: number
  /** крит с этого значения к20 (Чемпион — 19) */
  critMin?: number
}

/* ---------- кости ---------- */

/** «2к6 + 3», «1d8+1», «7» → кости и прибавка */
export function parseDice(text: string): { dice: Dice[]; flat: number } | null {
  const s = text.replace(/\s+/g, '').replace(/[кК]/g, 'd').replace(/[−–]/g, '-')
  if (!s || !/^[\d d+-]+$/.test(s)) return null
  const dice: Dice[] = []
  let flat = 0
  for (const m of s.matchAll(/([+-]?)(\d*)d(\d+)|([+-]?)(\d+)/g)) {
    if (m[3]) {
      const n = Number(m[2] || 1) * (m[1] === '-' ? -1 : 1)
      if (n > 0) dice.push({ n, d: Number(m[3]) })
    } else if (m[5]) flat += Number(m[5]) * (m[4] === '-' ? -1 : 1)
  }
  return dice.length || flat ? { dice, flat } : null
}

export const diceAvg = (dice: Dice[]) => dice.reduce((s, x) => s + (x.n * (x.d + 1)) / 2, 0)
export const attackAvg = (a: SimAttack) => Math.max(0, diceAvg(a.dice) + a.flat)

/** Вероятность попасть: 1 — всегда промах, 20 — всегда попадание */
export const hitChance = (bonus: number, ac: number) => Math.min(0.95, Math.max(0.05, (21 - (ac - bonus)) / 20))

/** Средний урон за раунд по цели с этим КД (с критами) */
export function expectedDpr(attacks: SimAttack[], ac: number): number {
  return attacks.reduce((s, a) => s + hitChance(a.bonus, ac) * attackAvg(a) + 0.05 * diceAvg(a.dice), 0)
}
