/** Бонус со знаком: +3, −1 */
export const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`)
