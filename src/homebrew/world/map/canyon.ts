/**
 * Ущелье на карте мира — маленький рельеф, а не рисунок: вдоль линии и её боковых оврагов считается глубина
 * каждой точки, стены спускаются уступами по слоям породы, свет и падающая тень — с той же стороны, что у гор
 * в шейдере (слева сверху). Край рвётся шумом и сходит в голую землю. На пергаменте та же глубина — штрихами.
 * Готовая картинка запоминается: пересчёт только когда линия изменилась.
 */
import type { HomebrewMapLine } from '../../../api'
import { vnoise } from './masks'
import { hashString } from '../../../lib/random'
import type { Pt } from './vectorBase'

/** половина ширины ущелья при толщине 1, в пикселях карты */
export const CANYON_HALF = 13

/** Доля суши в точке карты: в море от ущелья остаётся тёмный провал дна */
export type LandAt = (x: number, y: number) => number

type Rgb = [number, number, number]

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
/** шум около 0.5 почти не виден — растягиваем его контраст */
const contrast = (v: number) => clamp01((v - 0.5) * 2.2 + 0.5)

/** Точки ломаной через равные промежутки — чтобы вид не зависел от того, как вели мышь */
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

/** Точка русла: место, половина ширины и глубина 0…1 */
export interface Cut {
  x: number
  y: number
  r: number
  d: number
}

/** Главное русло и боковые овраги */
export function canyonCuts(path: Pt[], half: number, seed: number): Cut[][] {
  const step = Math.max(2, half * 0.25)
  const pts = resample(path, step)
  const n = pts.length
  if (n < 3) return []
  const len = (n - 1) * step
  const main: Cut[] = pts.map(([x, y], i) => {
    const s = i * step
    const t = i / (n - 1)
    const taper = Math.pow(Math.sin(Math.PI * t), 0.5)
    const body = 0.55 + 0.75 * contrast(vnoise(s / (half * 4.5), 12.5, seed))
    // русло чуть петляет вокруг проведённой линии
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(n - 1, i + 1)]
    const tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const off = (vnoise(s / (half * 2.6), 4.5, seed) - 0.5) * half * 1.1 * taper
    return { x: x - ((b[1] - a[1]) / tl) * off, y: y + ((b[0] - a[0]) / tl) * off, r: half * taper * body, d: Math.min(1, taper * 1.15) }
  })
  const cuts = [main]
  // овраги — попеременно с двух сторон, под углом к руслу, к вершине уже и мельче
  let side = vnoise(3.3, 1.7, seed) > 0.5 ? 1 : -1
  let s = half * 1.6
  for (let k = 0; s < len - half * 1.6 && k < 200; k++) {
    const rnd = (j: number) => contrast(vnoise(k * 7.37 + 0.5, j * 5.1 + 0.5, seed + 17))
    const i = Math.min(n - 2, Math.max(1, Math.round(s / step)))
    const from = main[i]
    const dir = Math.atan2(main[i + 1].y - main[i - 1].y, main[i + 1].x - main[i - 1].x)
    let a = dir + side * (0.75 + 0.7 * rnd(1))
    const reach = from.r * (1.3 + 1.5 * rnd(2))
    const steps = Math.max(4, Math.round(reach / step))
    const bend = (rnd(3) - 0.5) * 1.3
    const g: Cut[] = []
    let x = from.x
    let y = from.y
    for (let j = 0; j <= steps; j++) {
      const t = j / steps
      g.push({ x, y, r: from.r * (0.5 * (1 - t) + 0.07), d: from.d * (0.85 - 0.65 * t) })
      a += bend / steps
      x += (Math.cos(a) * reach) / steps
      y += (Math.sin(a) * reach) / steps
    }
    cuts.push(g)
    side = rnd(4) > 0.25 ? -side : side
    s += half * (0.9 + 1.5 * rnd(5))
  }
  return cuts
}

/** Стена уступами: обрывы твёрдых слоёв и осыпи между ними */
const LEDGES = 4
function wall(t: number): number {
  const v = t * LEDGES
  const k = Math.floor(v)
  return 0.3 * t + (0.7 * (k + smoothstep(0.45, 0.95, v - k))) / LEDGES
}

/** слои породы от кромки ко дну */
const STRATA: Rgb[] = [
  [186, 166, 128],
  [160, 128, 94],
  [178, 150, 112],
  [138, 102, 76],
  [154, 122, 92],
  [116, 86, 66],
]
const FLOOR: Rgb = [138, 112, 78]
const DUST: Rgb = [150, 134, 88]
const SHADOW: Rgb = [44, 35, 36]
const DEEP: Rgb = [16, 42, 62]
const PAPER: Rgb = [226, 211, 172]
const PAPER_DEEP: Rgb = [168, 144, 104]
const INK_RGB: Rgb = [43, 33, 22]

const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]

/**
 * Вода по бокам русла (0…1 слева и справа от хода). Море — только там, где оно есть и сбоку от ущелья:
 * у старых карт врезка подтапливала само дно, и такие лужи должны остаться камнем.
 */
export function flanks(cut: Cut[], half: number, land: LandAt): [number, number][] {
  return cut.map((p, i) => {
    const a = cut[Math.max(0, i - 1)]
    const b = cut[Math.min(cut.length - 1, i + 1)]
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const ox = (-(b.y - a.y) / l) * half * 1.7
    const oy = ((b.x - a.x) / l) * half * 1.7
    const wet = (x: number, y: number) => 1 - smoothstep(0.35, 0.65, land(x, y))
    return [wet(p.x + ox, p.y + oy), wet(p.x - ox, p.y - oy)]
  })
}

interface Raster {
  canvas: HTMLCanvasElement
  x: number
  y: number
}

function raster(path: Pt[], half: number, seed: number, parch: boolean, land?: LandAt): Raster | null {
  const cuts = canyonCuts(path, half, seed)
  if (!cuts.length) return null
  const pad = half * 1.2 + 4
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const c of cuts)
    for (const p of c) {
      x0 = Math.min(x0, p.x - p.r)
      y0 = Math.min(y0, p.y - p.r)
      x1 = Math.max(x1, p.x + p.r)
      y1 = Math.max(y1, p.y + p.r)
    }
  x0 = Math.floor(x0 - pad)
  y0 = Math.floor(y0 - pad)
  const w = Math.ceil(x1 + pad) - x0
  const h = Math.ceil(y1 + pad) - y0
  // шум привязан к началу линии: при переносе ущелье не меняет форму
  const nx = x0 - path[0][0]
  const ny = y0 - path[0][1]

  // дальше от русел считать нечего — в крупном прямоугольнике почти всё пусто
  const near = new Uint8Array(w * h)
  const depth = new Float32Array(w * h)
  // 1 на кромке, больше — снаружи: по нему сходит на нет голая земля вокруг
  const rim = new Float32Array(w * h).fill(9)
  const warpX = new Float32Array(w * h)
  const warpY = new Float32Array(w * h)
  const wetSide = land ? new Float32Array(w * h) : null
  const big = half * 0.75
  for (const cut of cuts) {
    const side = land ? flanks(cut, half, land) : null
    for (let i = 1; i < cut.length; i++) {
      const a = cut[i - 1]
      const b = cut[i]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const l2 = dx * dx + dy * dy || 1
      const reach = Math.max(a.r, b.r) * 1.6 + half * 0.6 + 2
      const bx0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - reach - x0))
      const by0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - reach - y0))
      const bx1 = Math.min(w, Math.ceil(Math.max(a.x, b.x) + reach - x0))
      const by1 = Math.min(h, Math.ceil(Math.max(a.y, b.y) + reach - y0))
      for (let y = by0; y < by1; y++) {
        for (let x = bx0; x < bx1; x++) {
          const q = y * w + x
          if (!near[q]) {
            near[q] = 1
            const u = x + nx
            const v = y + ny
            warpX[q] = (vnoise(u / big, v / big, seed + 3) - 0.5) * half * 0.7 + (vnoise(u / 4, v / 4, seed + 5) - 0.5) * half * 0.28
            warpY[q] = (vnoise(u / big, v / big, seed + 4) - 0.5) * half * 0.7 + (vnoise(u / 4, v / 4, seed + 6) - 0.5) * half * 0.28
          }
          const px = x + x0 + warpX[q]
          const py = y + y0 + warpY[q]
          const t = clamp01(((px - a.x) * dx + (py - a.y) * dy) / l2)
          const r = a.r + (b.r - a.r) * t
          const dist = Math.hypot(px - a.x - dx * t, py - a.y - dy * t)
          const e = 1 + (dist - r) / (half * 0.6)
          if (e < rim[q]) {
            rim[q] = e
            if (side) {
              const k = dx * (py - a.y) - dy * (px - a.x) > 0 ? 0 : 1
              wetSide![q] = side[i - 1][k] + (side[i][k] - side[i - 1][k]) * t
            }
          }
          if (dist >= r) continue
          const d = (a.d + (b.d - a.d) * t) * wall(Math.min(1, (1 - dist / r) / 0.8))
          if (d > depth[q]) depth[q] = d
        }
      }
    }
  }

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(w, h)
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : depth[Math.floor(y) * w + Math.floor(x)])
  /** глубина ущелья в пикселях карты: от неё зависят крутизна и длина тени */
  const Z = half * 0.95
  const darkness = parch ? new Float32Array(w * h) : null
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const q = y * w + x
      if (!near[q] || rim[q] > 2) continue
      const d = depth[q]
      const gx = ((at(x - 1, y) - at(x + 1, y)) * Z) / 2
      const gy = ((at(x, y - 1) - at(x, y + 1)) * Z) / 2
      const inv = 1 / Math.sqrt(gx * gx + gy * gy + 1)
      // свет как в шейдере: (-0.6, -0.7, 0.55)
      const lit = clamp01(((gx * 0.6 + gy * 0.7 + 0.55) * inv) / 1.07)
      // падающая тень: идём к свету, пока кромка не перекроет его
      let shade = 0
      if (d > 0.02) {
        for (let k = 1; k <= half * 1.3; k += 1.5) {
          const over = (d - at(x - 0.65 * k, y - 0.76 * k)) * Z - k * 0.8
          if (over > 0) shade = Math.max(shade, clamp01(over / (Z * 0.12)))
          if (shade >= 1) break
        }
      }
      const u = x + nx
      const v = y + ny
      const grain = vnoise(u / 1.7, v / 1.7, seed + 9)
      const inside = smoothstep(0.0, 0.07, d)
      const bare = 1 - smoothstep(1, 1.9, rim[q] + (grain - 0.5) * 0.7)
      let c: Rgb
      let alpha: number
      if (parch) {
        const dark = clamp01(shade * 0.75 + (0.55 - lit) * 1.3)
        darkness![q] = dark
        // размывка тушью: в тени темнее, кромка — линией
        const edge = 1 - smoothstep(0.9, 1.9, Math.abs(rim[q] - 1) * half * 0.6)
        c = mix(mix(PAPER, PAPER_DEEP, d * 0.8), INK_RGB, clamp01(dark * 0.3 + edge * (0.45 + 0.4 * dark)))
        alpha = Math.max(inside, edge * 0.85)
      } else {
        const layer = clamp01(d + (vnoise(u / 11, v / 11, seed + 7) - 0.5) * 0.1) * (STRATA.length - 1)
        const li = Math.min(STRATA.length - 2, Math.floor(layer))
        c = mix(STRATA[li], STRATA[li + 1], smoothstep(0.35, 0.65, layer - li))
        c = mix(c, FLOOR, smoothstep(0.9, 0.99, d))
        const k = (0.48 + 0.74 * lit) * (0.9 + 0.2 * grain) * (1 - 0.18 * d)
        c = [c[0] * k, c[1] * k, c[2] * k]
        c = mix(c, SHADOW, shade * 0.55)
        c = mix([DUST[0] * (0.85 + 0.3 * grain), DUST[1] * (0.85 + 0.3 * grain), DUST[2] * (0.85 + 0.3 * grain)], c, inside)
        alpha = Math.max(inside, bare * 0.6)
      }
      if (land) {
        const wet = Math.min(wetSide![q], 1 - smoothstep(0.35, 0.65, land(x + x0, y + y0)))
        if (wet > 0) {
          c = mix(c, parch ? INK_RGB : DEEP, wet)
          alpha += (d * (parch ? 0.25 : 0.55) - alpha) * wet
        }
      }
      img.data[q * 4] = c[0]
      img.data[q * 4 + 1] = c[1]
      img.data[q * 4 + 2] = c[2]
      img.data[q * 4 + 3] = alpha * 255
    }
  }
  ctx.putImageData(img, 0, 0)
  if (darkness) hachures(ctx, depth, darkness, w, h, half, (x, y) => (land ? land(x + x0, y + y0) : 1))
  return { canvas, x: x0, y: y0 }
}

/** Штрихи пером от кромки вниз по склону: в тени длинные и частые, на свету короткие и редкие */
function hachures(ctx: CanvasRenderingContext2D, depth: Float32Array, dark: Float32Array, w: number, h: number, half: number, land: LandAt) {
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : depth[Math.floor(y) * w + Math.floor(x)])
  const taken = new Uint8Array(w * h)
  ctx.lineCap = 'round'
  ctx.lineWidth = 0.75
  ctx.strokeStyle = `rgba(${INK_RGB.join(',')},.72)`
  ctx.beginPath()
  for (let y = 3; y < h - 3; y++) {
    for (let x = 3; x < w - 3; x++) {
      const q = y * w + x
      if (depth[q] <= 0.01 || depth[q] > 0.12 || taken[q] || land(x, y) < 0.6) continue
      const shady = dark[q] > 0.35
      const gap = shady ? 2 : 4
      for (let j = -gap; j <= gap; j++) for (let i = -gap; i <= gap; i++) if (x + i >= 0 && x + i < w && y + j >= 0 && y + j < h) taken[(y + j) * w + x + i] = 1
      let px = x + 0.5
      let py = y + 0.5
      ctx.moveTo(px, py)
      const reach = half * (shady ? 0.85 : 0.3)
      for (let k = 0; k < reach; k++) {
        // склон берём пошире, чтобы штрих не дрожал на уступах
        const gx = at(px + 3, py) - at(px - 3, py)
        const gy = at(px, py + 3) - at(px, py - 3)
        const l = Math.hypot(gx, gy)
        if (l < 0.02) break
        px += gx / l
        py += gy / l
        ctx.lineTo(px, py)
        if (at(px, py) > 0.93) break
      }
    }
  }
  ctx.stroke()
}

/** Последняя картинка каждой линии: перерисовка слоя при наведении и выборе не считает ущелья заново */
const cache = new Map<string, { key: string; img: Raster | null; at: number; cost: number }>()
const CACHE_MAX = 60

/**
 * Ущелье сверху; land — где суша (без него считается, что она везде).
 * draft — линию ещё ведут: большое ущелье считается не на каждое движение мыши, чтобы рука не вязла
 */
export function drawCanyon(ctx: CanvasRenderingContext2D, smoothPts: Pt[], line: HomebrewMapLine, parch: boolean, land?: LandAt, draft = false) {
  if (smoothPts.length < 2) return
  // берег рядом сдвинули — картинка другая: суша по точкам линии входит в ключ
  let coast = ''
  if (land)
    for (const [x, y] of resample(smoothPts, 16))
      for (const o of [-CANYON_HALF * 1.7 * line.width, 0, CANYON_HALF * 1.7 * line.width]) coast += Math.round(land(x + o, y + o) * 4)
  const key = `${parch ? 1 : 0}|${line.width}|${ctx.canvas.width}|${line.points.join(';')}|${coast}`
  let hit = cache.get(line.id)
  const now = performance.now()
  if (!hit || (hit.key !== key && !(draft && now - hit.at < hit.cost * 2))) {
    const img = raster(smoothPts, CANYON_HALF * line.width, hashString(line.id) % 100000, parch, land)
    const at = performance.now()
    hit = { key, img, at, cost: at - now }
    cache.delete(line.id)
    cache.set(line.id, hit)
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!)
  }
  if (hit.img) ctx.drawImage(hit.img.canvas, hit.img.x, hit.img.y)
}
