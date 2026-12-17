/** Ручной режим сотворения (SpellCast): какие грани вписывать и всё ли вписано */
import type { FixedRolls } from '../../types/rooms'

/** Грани, которые нужно вписать: «8d6+1d4» → [6×8, 4] */
export function facesFor(exprs: (string | null | undefined)[]): number[] {
  const out: number[] = []
  for (const e of exprs) {
    if (!e) continue
    for (const m of e.replace(/[кk]/gi, 'd').matchAll(/(\d*)d(\d+)/gi)) {
      const n = Math.min(60, Number(m[1] || 1))
      for (let i = 0; i < n; i++) out.push(Number(m[2]))
    }
  }
  return out
}

/** Ручной режим заполнен: все к20 атаки и все грани */
export const manualReady = (v: FixedRolls, attackFor: { id: string }[], faces: number[]) =>
  attackFor.every((t) => v.attack?.[t.id] != null) && faces.every((_, i) => v.damage?.[i] != null)
