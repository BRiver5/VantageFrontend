/** Числа: ограничение диапазоном */

/** v в пределах [lo, hi]; NaN остаётся NaN */
export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

/** v в пределах [0, 1] */
export const clamp01 = (v: number): number => clamp(v, 0, 1)

/**
 * Целое в пределах [lo, hi] для чисел из ввода и адреса: округляет, NaN и 0 дают lo.
 * Для счётчиков, уровней, размеров отряда — у них lo ≥ 1.
 */
export const clampInt = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Math.round(v) || lo))
