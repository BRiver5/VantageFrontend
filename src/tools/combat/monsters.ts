/** Прогноз боя: монстр из статблока — атаки из текста действий, иначе средние числа по ПО. */
import type { Creature, CreatureTrait } from '../../api/types'
import { attackAvg, parseDice, type Dice, type SimAttack, type SimUnit } from './dice'

/** Средние числа по ПО (Руководство мастера 2014, «Характеристики монстров по ПО») */
// prettier-ignore
const CR_TABLE: [cr: number, ac: number, hp: number, atk: number, dpr: number][] = [
  [0, 12, 4, 3, 1], [0.125, 13, 21, 3, 3], [0.25, 13, 42, 3, 5], [0.5, 13, 60, 3, 8], [1, 13, 78, 3, 14],
  [2, 13, 93, 3, 20], [3, 13, 108, 4, 26], [4, 14, 123, 5, 32], [5, 15, 138, 6, 38], [6, 15, 153, 6, 44],
  [7, 15, 168, 6, 50], [8, 16, 183, 7, 56], [9, 16, 198, 7, 62], [10, 17, 213, 7, 68], [11, 17, 228, 8, 74],
  [12, 17, 243, 8, 80], [13, 18, 258, 8, 86], [14, 18, 273, 8, 92], [15, 18, 288, 8, 98], [16, 18, 303, 9, 104],
  [17, 19, 318, 10, 110], [18, 19, 333, 10, 116], [19, 19, 348, 10, 122], [20, 19, 378, 10, 140], [21, 19, 423, 11, 158],
  [22, 19, 468, 11, 176], [23, 19, 513, 11, 194], [24, 19, 558, 12, 212], [25, 19, 603, 12, 230], [26, 19, 648, 12, 248],
  [27, 19, 693, 13, 266], [28, 19, 738, 13, 284], [29, 19, 783, 13, 302], [30, 19, 828, 14, 320],
]

export function crRow(cr: number | null | undefined) {
  const c = cr ?? 0
  let row = CR_TABLE[0]
  for (const r of CR_TABLE) if (r[0] <= c) row = r
  return { ac: row[1], hp: row[2], atk: row[3], dpr: row[4] }
}

const WORD_COUNT: Record<string, number> = { одну: 1, одна: 1, две: 2, два: 2, три: 3, четыре: 4, пять: 5, шесть: 6 }

/** Сколько атак даёт Мультиатака: «совершает три атаки: одну укусом и две когтями» → 3 */
export function multiattackCount(text: string): number {
  const first =
    text
      .toLowerCase()
      .split(/[.:]/)
      .find((s) => /совершает|атак/.test(s)) ?? ''
  const m = /совершает\s+(?:или\s+)?(одну|одна|две|два|три|четыре|пять|шесть|\d+)\s+/.exec(first)
  if (!m) return 1
  return WORD_COUNT[m[1]] ?? (Number(m[1]) || 1)
}

/** Атаки из текста действий: бонус к попаданию и урон при попадании */
export function parseAttacks(text: string): SimAttack[] {
  const out: SimAttack[] = []
  const t = text.replace(/ /g, ' ')
  const re = /(?:([+−-])\s*(\d+)\s*к\s+попаданию|[Бб]росок[^:.]{0,40}атаки[^:]{0,30}:\s*([+−-])\s*(\d+))/g
  for (const m of t.matchAll(re)) {
    const bonus = Number(m[2] ?? m[4]) * ((m[1] ?? m[3]) === '+' ? 1 : -1)
    const rest = t.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 400)
    const hit = /Попадание\s*:\s*([^]*?)(?=(?:[+−-]\s*\d+\s*к\s+попаданию)|[Бб]росок[^:.]{0,40}атаки|$)/.exec(rest)
    if (!hit) continue
    const clause = hit[1].split(/\.\s+(?=[А-ЯЁ])/)[0]
    // «6 (1к4 + 4) колющего урона плюс 7 (2к6) урона ядом» — все части урона
    let dice: Dice[] = []
    let flat = 0
    for (const part of clause.matchAll(/(\d+)\s*\(([^)]+)\)/g)) {
      const p = parseDice(part[2])
      if (p) {
        dice = dice.concat(p.dice)
        flat += p.flat
      } else flat += Number(part[1])
    }
    if (!dice.length && !flat) {
      // «Попадание: 1 колющего урона» — только число
      const bare = /^\s*[^\d]{0,20}?(\d+)/.exec(clause)
      if (bare) flat = Number(bare[1])
    }
    if (dice.length || flat > 0) out.push({ bonus, dice, flat })
  }
  return out
}

const traitText = (list: CreatureTrait[] | null | undefined) => (list ?? []).map((t) => `${t.name ?? ''}. ${t.description ?? ''}`).join('\n')

/** Монстр для прогноза: атаки из статблока, иначе — средние по ПО */
export function monsterUnit(c: Creature, key: string, name: string): SimUnit & { parsed: boolean } {
  const row = crRow(c.challenge_rating)
  const text = traitText(c.actions)
  const pool = parseAttacks(text).sort((a, b) => attackAvg(b) - attackAvg(a))
  const hp = Math.max(1, c.hp || row.hp)
  const ac = c.ac || row.ac
  if (!pool.length) {
    // ни одной атаки не прочиталось: средний урон по ПО — двумя атаками
    const per = Math.max(1, Math.round(row.dpr / 2))
    return { key, name, hp, ac, attacks: [0, 1].map(() => ({ bonus: row.atk, dice: [], flat: per })), parsed: false }
  }
  const multi = (c.actions ?? []).find((a) => /мультиатак/i.test(a.name ?? '') || /^мультиатак/i.test(a.description ?? ''))
  const count = multi ? multiattackCount(`${multi.description ?? ''}`) : 1
  // при Мультиатаке чередуем две самые сильные атаки («укус и две когтями»)
  const top = pool.slice(0, Math.min(2, pool.length))
  const attacks = Array.from({ length: Math.max(1, count) }, (_, i) => top[i % top.length])
  return { key, name, hp, ac, attacks, parsed: true }
}
