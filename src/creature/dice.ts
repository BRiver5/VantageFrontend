/**
 * Существо: броски общими 3D-костями (useCreatureDice), модификатор характеристики, знак числа,
 * разбор формулы костей. Числа нужны и прогнозу боя (src/tools/combat/).
 */
import { useCallback } from 'react'
import { useDice } from '../dice/diceControl'

/* ---------- Кубики ---------- */

const d = (sides: number) => 1 + Math.floor(Math.random() * sides)

/** больше костей сцена не разложит читаемо (у великанов бывает 30к20 хитов) */
const MAX_3D_DICE = 20

/**
 * Бросок общими 3D-костями приложения. Если сцена не поднялась (нет WebGL) —
 * бросаем тихо, чтобы кнопки не превращались в мёртвые.
 */
export function useCreatureDice() {
  const { roll: roll3d, rolling } = useDice()
  const roll = useCallback(
    async (n: number, sides: number): Promise<number[] | null> => {
      if (rolling) return null
      if (n <= MAX_3D_DICE) {
        try {
          return await roll3d(`${n}d${sides}`)
        } catch {
          /* тихий бросок ниже */
        }
      }
      return Array.from({ length: n }, () => d(sides))
    },
    [roll3d, rolling],
  )
  /** несколько групп одним броском (урон «2к10 + 8 колющего плюс 3к6 ядом»): значения по группам */
  const rollGroups = useCallback(
    async (groups: { n: number; sides: number }[]): Promise<number[][] | null> => {
      if (rolling) return null
      const quiet = () => groups.map((g) => Array.from({ length: g.n }, () => d(g.sides)))
      if (groups.reduce((s, g) => s + g.n, 0) > MAX_3D_DICE) return quiet()
      try {
        const flat = await roll3d(groups.map((g) => `${g.n}d${g.sides}`))
        let at = 0
        return groups.map((g) => flat.slice(at, (at += g.n)))
      } catch {
        return quiet()
      }
    },
    [roll3d, rolling],
  )
  return { roll, rollGroups, rolling }
}

export const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`)

export const abilityMod = (v: number) => Math.floor((v - 10) / 2)

/** «8 к 8 + 16» → { n: 8, sides: 8, bonus: 16 } */
export function parseDice(formula: string | null | undefined) {
  const m = formula?.match(/(\d+)\s*[кkd]\s*(\d+)(?:\s*([+\-−])\s*(\d+))?/i)
  if (!m) return null
  const bonus = m[3] ? (m[3] === '+' ? 1 : -1) * Number(m[4]) : 0
  return { n: Number(m[1]), sides: Number(m[2]), bonus }
}
