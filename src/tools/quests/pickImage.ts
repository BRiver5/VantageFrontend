/**
 * Какой рисунок страницы PDF взять по размеру. Перед рисунком без фона в книге часто лежит его маска:
 * чёрно-белый силуэт того же размера. Маска сама по себе не нужна, она даёт рисунку прозрачность.
 */
export type PickOps = { save: number; restore: number; setGState: number; beginGroup: number; endGroup: number; paintImageXObject: number }

/**
 * `mask` – силуэт, который книга накладывает на рисунок отдельно; если прозрачность уже внутри рисунка, его нет.
 * Рисунок узнаётся и по размеру своего силуэта: так различаются два рисунка одного размера на странице.
 */
export function pickImage(ops: PickOps, fns: number[], args: unknown[], w: number, h: number): { id: string; mask?: string } | null {
  const groups: boolean[] = []
  const saved: (string | undefined)[] = []
  let drawn: string | undefined
  let size = ''
  let mask: string | undefined
  for (const [i, fn] of fns.entries()) {
    const a = args[i] as unknown[]
    if (fn === ops.save) saved.push(mask)
    else if (fn === ops.restore) mask = saved.pop()
    else if (fn === ops.beginGroup) {
      const isMask = Boolean((a[0] as { smask?: unknown }).smask)
      if (isMask) drawn = undefined
      groups.push(isMask)
    } else if (fn === ops.endGroup) groups.pop()
    else if (fn === ops.setGState) {
      const soft = (a[0] as [string, unknown][]).find(([k]) => k === 'SMask')
      if (soft) mask = soft[1] ? drawn : undefined
    } else if (fn === ops.paintImageXObject) {
      const [id, iw, ih] = a as [string, number, number]
      if (groups.includes(true)) {
        drawn = id
        size = `${iw}x${ih}`
      } else {
        if ((iw === w && ih === h) || size === `${w}x${h}`) return mask ? { id, mask } : { id }
        size = ''
      }
    }
  }
  return null
}
