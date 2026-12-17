/** Прогноз боя: средние числа героя по уровню — бонус мастерства, герой без листа, заговор. */
import { type Dice, type SimAttack, type SimUnit } from './dice'

export const profBonus = (level: number) => 2 + Math.floor((Math.max(1, level) - 1) / 4)

/**
 * Средний герой уровня без листа: одна-две атаки и добавка раз в ход, растущая с уровнем
 * (в среднем по классам: Скрытая атака, кара, заклинания) — ~9 урона за раунд на 1-м, ~20 на 5-м, ~30 на 11-м.
 */
export function typicalHero(level: number, key: string, name: string): SimUnit {
  const L = Math.min(20, Math.max(1, level))
  const mod = L >= 8 ? 5 : L >= 4 ? 4 : 3
  const attack: SimAttack = { bonus: mod + profBonus(L), dice: [{ n: 1, d: 8 }], flat: mod }
  return {
    key,
    name,
    hp: 10 + (L - 1) * 7,
    ac: L >= 17 ? 18 : L >= 11 ? 17 : L >= 5 ? 16 : 15,
    attacks: L >= 5 ? [attack, attack] : [attack],
    onHit: [{ n: Math.ceil(L / 2), d: 6 }],
  }
}

/** Заговор-атака: к10, костей больше на 5, 11 и 17 уровнях */
export const cantripTier = (level: number) => (level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1)
export const cantripDice = (level: number): Dice[] => [{ n: cantripTier(level), d: 10 }]
