/**
 * Ущелье на карте мира: рваные кромки и петляющее дно по шуму вдоль равномерно расставленных точек,
 * стены со светом и тенью, штрихи от кромки к дну, кромки тушью.
 */
import type { HomebrewMapLine } from '../../../api'
import { vnoise } from './masks'
import { hashString } from '../../../lib/random'
import { INK, type Pt } from './vectorBase'

/** половина ширины ущелья при толщине 1, в пикселях карты */
export const CANYON_HALF = 13

/** Точки ломаной через равные промежутки — чтобы шум края не зависел от того, как вели мышь */
function resample(pts: Pt[], step: number): Pt[] {
  const out: Pt[] = [pts[0]]
  let carry = 0
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]
    const [bx, by] = pts[i]
    const d = Math.hypot(bx - ax, by - ay)
    let at = step - carry
    while (at <= d) {
      out.push([ax + ((bx - ax) * at) / d, ay + ((by - ay) * at) / d])
      at += step
    }
    carry = d - (at - step)
  }
  const last = pts[pts.length - 1]
  if (Math.hypot(last[0] - out[out.length - 1][0], last[1] - out[out.length - 1][1]) > step * 0.3) out.push(last)
  return out
}

const hashStr = (s: string) => hashString(s) % 100000

/**
 * Ущелье сверху: рваные кромки, две стены (на свету и в тени — свет слева сверху, как у гор),
 * извилистое тёмное дно и штрихи на теневой стене. К концам сужается до нуля.
 */
export function drawCanyon(ctx: CanvasRenderingContext2D, smoothPts: Pt[], line: HomebrewMapLine, parch: boolean) {
  const pts = resample(smoothPts, 3)
  const n = pts.length
  if (n < 3) return
  const seed = hashStr(line.id)
  const half = CANYON_HALF * line.width
  const acc = [0]
  for (let i = 1; i < n; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const len = acc[n - 1] || 1
  const L: Pt[] = []
  const R: Pt[] = []
  const C: Pt[] = []
  const N: Pt[] = []
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(n - 1, i + 1)]
    const tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const nx = -(b[1] - a[1]) / tl
    const ny = (b[0] - a[0]) / tl
    const t = acc[i] / len
    const taper = Math.pow(Math.sin(Math.PI * t), 0.55)
    const s = acc[i]
    // кромки рваные: шум крупный и мелкий, у каждой стены свой
    // ширина гуляет по длине (расширения и теснины), край рвётся крупно и мелко
    // шум около 0.5 почти не виден — растягиваем его контраст
    const k = (v: number) => Math.min(1, Math.max(0, (v - 0.5) * 2.2 + 0.5))
    const body = 0.35 + 1.3 * k(vnoise(s / 70, 12.5, seed))
    const nl = k(vnoise(s / 12, 0.5, seed)) * 0.55 + vnoise(s / 4.5, 2.5, seed) * 0.3 + vnoise(s / 2, 5.5, seed) * 0.15
    const nr = k(vnoise(s / 12, 7.5, seed)) * 0.55 + vnoise(s / 4.5, 9.5, seed) * 0.3 + vnoise(s / 2, 11.5, seed) * 0.15
    const wl = half * taper * body * (0.3 + 1.2 * nl)
    const wr = half * taper * body * (0.3 + 1.2 * nr)
    // дно петляет между стенами
    const fo = (vnoise(s / 26, 4.5, seed) - 0.5) * (wl + wr) * 0.45
    const [px, py] = pts[i]
    L.push([px + nx * wl, py + ny * wl])
    R.push([px - nx * wr, py - ny * wr])
    C.push([px + nx * fo, py + ny * fo])
    N.push([nx, ny])
  }
  // вся выемка — цветом дна, поверх неё стены
  ctx.beginPath()
  ctx.moveTo(L[0][0], L[0][1])
  for (let i = 1; i < n; i++) ctx.lineTo(L[i][0], L[i][1])
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1])
  ctx.closePath()
  ctx.fillStyle = parch ? '#8c7858' : '#3e3024'
  ctx.fill()

  // освещённость стены: её склон смотрит к середине ущелья; свет приходит слева сверху
  const lx = -0.6
  const ly = -0.8
  const lit = parch ? [232, 219, 186] : [184, 158, 118]
  const dark = parch ? [150, 128, 96] : [88, 66, 46]
  const shadeOf = (side: 1 | -1, i: number) => {
    const d = -side * (N[i][0] * lx + N[i][1] * ly)
    return Math.min(1, Math.max(0, 0.5 + 0.6 * d))
  }
  const col = (k: number) =>
    `rgb(${Math.round(dark[0] + (lit[0] - dark[0]) * k)},${Math.round(dark[1] + (lit[1] - dark[1]) * k)},${Math.round(dark[2] + (lit[2] - dark[2]) * k)})`
  ctx.lineWidth = 0.6
  for (const [edge, side] of [
    [L, 1],
    [R, -1],
  ] as const) {
    // стена в две полосы: у кромки светлее, к дну темнее — так видна глубина
    const mid = (i: number, f: number): Pt => [edge[i][0] + (C[i][0] - edge[i][0]) * f, edge[i][1] + (C[i][1] - edge[i][1]) * f]
    for (let i = 0; i < n - 1; i++) {
      const sh = shadeOf(side, i)
      for (const [f0, f1, kk] of [
        [0, 0.5, sh],
        [0.5, 1, sh * 0.45],
      ] as const) {
        const c = col(kk)
        const a0 = mid(i, f0)
        const a1 = mid(i + 1, f0)
        const b1 = mid(i + 1, f1)
        const b0 = mid(i, f1)
        ctx.beginPath()
        ctx.moveTo(a0[0], a0[1])
        ctx.lineTo(a1[0], a1[1])
        ctx.lineTo(b1[0], b1[1])
        ctx.lineTo(b0[0], b0[1])
        ctx.closePath()
        ctx.fillStyle = c
        ctx.strokeStyle = c
        ctx.fill()
        ctx.stroke()
      }
    }
  }

  // штрихи по стенам от кромки к дну: в тени часто и длинно, на свету редко и коротко
  for (const dim of [true, false]) {
    ctx.strokeStyle = dim ? (parch ? 'rgba(43,33,22,.6)' : 'rgba(30,20,12,.5)') : parch ? 'rgba(43,33,22,.3)' : 'rgba(60,42,26,.3)'
    ctx.lineWidth = dim ? 0.8 : 0.7
    ctx.beginPath()
    for (const [edge, side] of [
      [L, 1],
      [R, -1],
    ] as const) {
      for (let i = 1; i < n - 1; i += dim ? 1 : 3) {
        if (dim !== shadeOf(side, i) < 0.5) continue
        const k = (dim ? 0.5 : 0.25) + 0.35 * vnoise(i * 0.9, side * 3, seed)
        ctx.moveTo(edge[i][0], edge[i][1])
        ctx.lineTo(edge[i][0] + (C[i][0] - edge[i][0]) * k, edge[i][1] + (C[i][1] - edge[i][1]) * k)
      }
    }
    ctx.stroke()
  }

  // дно
  ctx.beginPath()
  ctx.moveTo(C[0][0], C[0][1])
  for (let i = 1; i < n; i++) ctx.lineTo(C[i][0], C[i][1])
  ctx.strokeStyle = parch ? 'rgba(43,33,22,.8)' : '#22170e'
  ctx.lineWidth = Math.max(0.8, line.width * 0.9)
  ctx.stroke()

  // кромки — чернилами
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.3
  for (const edge of [L, R]) {
    ctx.beginPath()
    ctx.moveTo(edge[0][0], edge[0][1])
    for (let i = 1; i < n; i++) ctx.lineTo(edge[i][0], edge[i][1])
    ctx.stroke()
  }
}

// ---------- подписи ----------
