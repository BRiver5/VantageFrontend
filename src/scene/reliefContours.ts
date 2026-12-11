/**
 * Подсказка режима «Рельеф»: белые контуры уровней и метки с высотой.
 *
 * - Контур — изолинии размытого поля (как рисует шейдер) на середине между соседними уровнями,
 *   квадратами (marching squares); точки сдвинуты так же, как шейдер изгибает край (warpAt).
 * - Метка — на каждом связном куске одного уровня, кроме уровня земли (0): у его верхнего края.
 */
import { smoothField, warpAt, WARP_PX, type ReliefField } from './relief'

export interface ReliefContours {
  /** отрезки контуров: x0, y0, x1, y1 подряд, px мира */
  segs: Float32Array
  /** метки уровней: точка и высота, футы */
  labels: { x: number; y: number; h: number }[]
}

/** мельче этого (в ячейках поля) кусок уровня метки не получает */
const MIN_CELLS = 24

const key = (v: number) => Math.round(v * 100) / 100

export function reliefContours(f: ReliefField): ReliefContours {
  const { gw, gh, texel } = f
  const levels = [...new Set(Array.from(f.h, key))].sort((a, b) => a - b)
  if (levels.length < 2) return { segs: new Float32Array(0), labels: [] }
  const sm = smoothField(f)
  // точка мира с поправкой на изгиб края: шейдер берёт поле в w + warp(w), значит край виден в c − warp(c)
  const world = (gx: number, gy: number): [number, number] => {
    const x = (gx + 0.5) * texel
    const y = (gy + 0.5) * texel
    const [wx, wy] = warpAt(x, y)
    return [x - wx * WARP_PX, y - wy * WARP_PX]
  }
  const out: number[] = []
  for (let li = 0; li < levels.length - 1; li++) {
    const t = (levels[li] + levels[li + 1]) / 2
    for (let y = 0; y < gh - 1; y++)
      for (let x = 0; x < gw - 1; x++) {
        const a = sm[y * gw + x]
        const b = sm[y * gw + x + 1]
        const c = sm[(y + 1) * gw + x + 1]
        const d = sm[(y + 1) * gw + x]
        const m = (a > t ? 1 : 0) | (b > t ? 2 : 0) | (c > t ? 4 : 0) | (d > t ? 8 : 0)
        if (m === 0 || m === 15) continue
        // точки пересечения на рёбрах: верх (a–b), право (b–c), низ (d–c), лево (a–d)
        const lerp = (p: number, q: number) => (t - p) / (q - p || 1e-6)
        const top = (): [number, number] => [x + lerp(a, b), y]
        const right = (): [number, number] => [x + 1, y + lerp(b, c)]
        const bottom = (): [number, number] => [x + lerp(d, c), y + 1]
        const left = (): [number, number] => [x, y + lerp(a, d)]
        const seg = (p: [number, number], q: [number, number]) => {
          const [x0, y0] = world(p[0], p[1])
          const [x1, y1] = world(q[0], q[1])
          out.push(x0, y0, x1, y1)
        }
        switch (m) {
          case 1:
          case 14:
            seg(left(), top())
            break
          case 2:
          case 13:
            seg(top(), right())
            break
          case 3:
          case 12:
            seg(left(), right())
            break
          case 4:
          case 11:
            seg(right(), bottom())
            break
          case 6:
          case 9:
            seg(top(), bottom())
            break
          case 7:
          case 8:
            seg(left(), bottom())
            break
          case 5:
            seg(left(), top())
            seg(right(), bottom())
            break
          case 10:
            seg(top(), right())
            seg(left(), bottom())
            break
        }
      }
  }
  return { segs: new Float32Array(out), labels: levelLabels(f, world) }
}

/** Связные куски одного уровня (4 соседа): метка у верхнего края куска, посередине его верхней строки */
function levelLabels(f: ReliefField, world: (gx: number, gy: number) => [number, number]): ReliefContours['labels'] {
  const { gw, gh, h } = f
  const seen = new Uint8Array(gw * gh)
  const stack: number[] = []
  const labels: ReliefContours['labels'] = []
  for (let i0 = 0; i0 < h.length; i0++) {
    if (seen[i0]) continue
    const v = key(h[i0])
    seen[i0] = 1
    if (v === 0) continue
    let n = 0
    let topY = Infinity
    let xs = 0
    let xc = 0
    stack.push(i0)
    while (stack.length) {
      const i = stack.pop()!
      n++
      const x = i % gw
      const y = (i - x) / gw
      if (y < topY) {
        topY = y
        xs = x
        xc = 1
      } else if (y === topY) {
        xs += x
        xc++
      }
      const nb = [x > 0 ? i - 1 : -1, x < gw - 1 ? i + 1 : -1, y > 0 ? i - gw : -1, y < gh - 1 ? i + gw : -1]
      for (const j of nb) {
        if (j < 0 || seen[j] || key(h[j]) !== v) continue
        seen[j] = 1
        stack.push(j)
      }
    }
    if (n < MIN_CELLS) continue
    const [x, y] = world(xs / xc, topY - 0.5)
    labels.push({ x, y, h: v })
  }
  return labels
}
