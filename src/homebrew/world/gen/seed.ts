/**
 * Сиды генератора мира. Один сид мира, от него — сиды стадий и объектов: subSeed(seed, 'settle'),
 * subSeed(seed, 'city', pinId). Так стадии не делят один поток случайностей: новая стадия или новый
 * объект не сдвигают остальные.
 */

/** FNV-1a, 32 бита: строка → число без знака */
export function hash32(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Производный сид: тот же вход — тот же сид, 0…2³¹−1 (как сид карты на сервере) */
export const subSeed = (seed: number, ...parts: (string | number)[]): number => hash32([seed, ...parts].join('\u241f')) & 0x7fffffff
