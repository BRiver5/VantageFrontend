/** Броски из меню кубиков: набор костей, режим d20, запись журнала и формулы для неё. */
import { DIE_TYPES, type DieResult, type DieType } from './DiceShapeIcons'

export type DicePool = Partial<Record<DieType, number>>

export type Mode = 'adv' | 'dis' | null

export interface RollHistoryEntry {
  id: number
  formula: string
  dice: DieResult[]
  clash?: { mod: 'adv' | 'dis'; kept: number; dropped: number }
}

function parseSides(s: number | string): number {
  if (typeof s === 'number') return s
  const n = parseInt(String(s).replace(/\D/g, ''), 10)
  return Number.isNaN(n) ? 0 : n
}

export const buildRollFormula = (pool: DicePool) =>
  DIE_TYPES.filter((t) => (pool[t] ?? 0) > 0)
    .map((t) => `${pool[t]}d${t}`)
    .join(' + ')

export const buildClashFormula = (mod: 'adv' | 'dis') => (mod === 'adv' ? '2d20 (преим.)' : '2d20 (помеха)')

export function clashOutcome(dice: DieResult[], mod: 'adv' | 'dis') {
  const a = dice[0].value
  const b = dice[1].value
  const kept = mod === 'adv' ? Math.max(a, b) : Math.min(a, b)
  const dropped = a === kept ? b : a
  return { kept, dropped }
}

export const mapRollResults = (raw: { sides: number | string; value: number }[]): DieResult[] => raw.map((d) => ({ sides: parseSides(d.sides), value: d.value }))
