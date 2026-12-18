/**
 * Маски карты мира — то, чем рисуют кисти. Две RGBA-картинки в половину размера карты:
 * A = суша, горы, лес; B = пустыня, снег, болото (альфа всегда 255 — PNG без премультипликации).
 * Берег, рельеф и цвета из масок строит шейдер (terrainGL), значки гор и деревьев — glyphs.
 */
import { loadImage } from '../../../lib/image'
import { canvas2d, canvasBlob } from '../../../lib/canvas'

export const MASK_SCALE = 2

export type Channel = 'land' | 'mountain' | 'forest' | 'desert' | 'snow' | 'swamp'

/** [маска, канал] для каждого слоя */
export const CHANNEL: Record<Channel, [0 | 1, 0 | 1 | 2]> = {
  land: [0, 0],
  mountain: [0, 1],
  forest: [0, 2],
  desert: [1, 0],
  snow: [1, 1],
  swamp: [1, 2],
}

export interface Rect {
  x0: number
  y0: number
  x1: number
  y1: number
}

export const emptyRect = (): Rect => ({
  x0: Infinity,
  y0: Infinity,
  x1: -Infinity,
  y1: -Infinity,
})
export const isEmpty = (r: Rect) => r.x1 <= r.x0 || r.y1 <= r.y0
export function grow(r: Rect, x0: number, y0: number, x1: number, y1: number) {
  r.x0 = Math.min(r.x0, x0)
  r.y0 = Math.min(r.y0, y0)
  r.x1 = Math.max(r.x1, x1)
  r.y1 = Math.max(r.y1, y1)
}

// ---------- шум ----------

function hash2(x: number, y: number, seed: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2246822519)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Плавный шум значений 0…1 */
export function vnoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash2(ix, iy, seed)
  const b = hash2(ix + 1, iy, seed)
  const c = hash2(ix, iy + 1, seed)
  const d = hash2(ix + 1, iy + 1, seed)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

export function fbm(x: number, y: number, seed: number, octaves = 5): number {
  let s = 0
  let a = 0.5
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    s += a * vnoise(x, y, seed + i * 101)
    norm += a
    x = x * 2.03 + 17.1
    y = y * 2.03 + 9.2
    a *= 0.5
  }
  return s / norm
}

/** Детерминированное «случайное» число для клетки сетки — значки не прыгают при перерисовке */
export const cellRandom = hash2

const TILE = 512
const TILE_MASK = TILE - 1
let tileCache: Float32Array | null = null

/** Бесшовная плитка шума 512×512 для края кисти: решётка шума замкнута на период плитки */
function noiseTile(): Float32Array {
  if (tileCache) return tileCache
  const t = new Float32Array(TILE * TILE)
  const periodic = (x: number, y: number, period: number, seed: number) => {
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const fx = x - ix
    const fy = y - iy
    const ux = fx * fx * (3 - 2 * fx)
    const uy = fy * fy * (3 - 2 * fy)
    const m = (v: number) => ((v % period) + period) % period
    const a = hash2(m(ix), m(iy), seed)
    const b = hash2(m(ix + 1), m(iy), seed)
    const c = hash2(m(ix), m(iy + 1), seed)
    const d = hash2(m(ix + 1), m(iy + 1), seed)
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
  }
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) t[y * TILE + x] = periodic(x / 16, y / 16, TILE / 16, 911) * 0.65 + periodic(x / 5.33333, y / 5.33333, 96, 917) * 0.35
  }
  return (tileCache = t)
}

// ---------- маски ----------

export interface Brush {
  channel: Channel
  /** радиус в пикселях карты */
  radius: number
  /** 0…1 — насколько сильно мазок за один проход */
  strength: number
  erase: boolean
  /** 0…1 — рваность края */
  noise: number
}

export class MaskSet {
  readonly w: number
  readonly h: number
  readonly data: [Uint8ClampedArray, Uint8ClampedArray]

  constructor(mapW: number, mapH: number) {
    this.w = Math.ceil(mapW / MASK_SCALE)
    this.h = Math.ceil(mapH / MASK_SCALE)
    this.data = [new Uint8ClampedArray(this.w * this.h * 4), new Uint8ClampedArray(this.w * this.h * 4)]
    this.clear()
  }

  clear() {
    for (const d of this.data) {
      d.fill(0)
      for (let i = 3; i < d.length; i += 4) d[i] = 255
    }
  }

  /** Значение слоя 0…1 в точке карты (пиксели карты) */
  at(channel: Channel, mx: number, my: number): number {
    const [m, c] = CHANNEL[channel]
    const x = Math.min(this.w - 1, Math.max(0, Math.floor(mx / MASK_SCALE)))
    const y = Math.min(this.h - 1, Math.max(0, Math.floor(my / MASK_SCALE)))
    return this.data[m][(y * this.w + x) * 4 + c] / 255
  }

  isBlank(): boolean {
    const [a, b] = this.data
    for (let i = 0; i < a.length; i += 4) if (a[i] || a[i + 1] || a[i + 2] || b[i] || b[i + 1] || b[i + 2]) return false
    return true
  }

  /** Один отпечаток кисти в точке карты; возвращает затронутую область маски */
  stamp(b: Brush, mx: number, my: number, seed: number, dirty: Rect) {
    const [m, c] = CHANNEL[b.channel]
    const buf = this.data[m]
    const cx = mx / MASK_SCALE
    const cy = my / MASK_SCALE
    const r = Math.max(1, b.radius / MASK_SCALE)
    const x0 = Math.max(0, Math.floor(cx - r))
    const y0 = Math.max(0, Math.floor(cy - r))
    const x1 = Math.min(this.w, Math.ceil(cx + r + 1))
    const y1 = Math.min(this.h, Math.ceil(cy + r + 1))
    if (x1 <= x0 || y1 <= y0) return
    grow(dirty, x0, y0, x1, y1)
    const target = b.erase ? 0 : 255
    // рваный край: готовая плитка шума, сдвинутая на seed (считать шум на каждый пиксель мазка — медленно)
    const tile = noiseTile()
    const ox = (seed * 131) & TILE_MASK
    const oy = (seed * 71) & TILE_MASK
    for (let y = y0; y < y1; y++) {
      const ty = ((y + oy) & TILE_MASK) * TILE
      for (let x = x0; x < x1; x++) {
        const dx = (x - cx) / r
        const dy = (y - cy) / r
        const d2 = dx * dx + dy * dy
        if (d2 >= 1) continue
        let fall = 1 - d2
        fall *= fall
        if (b.noise > 0) fall *= Math.max(0, 1 - b.noise + b.noise * 2 * tile[ty + ((x + ox) & TILE_MASK)] * Math.sqrt(1 - d2 * 0.6))
        const a = Math.min(1, fall * b.strength)
        if (a <= 0.002) continue
        const i = (y * this.w + x) * 4 + c
        buf[i] = buf[i] + (target - buf[i]) * a
      }
    }
  }

  /** Копия области обеих масок — для отмены */
  copyRect(r: Rect, src = this.data): [Uint8ClampedArray, Uint8ClampedArray] {
    const w = r.x1 - r.x0
    const out: [Uint8ClampedArray, Uint8ClampedArray] = [new Uint8ClampedArray(w * (r.y1 - r.y0) * 4), new Uint8ClampedArray(w * (r.y1 - r.y0) * 4)]
    for (let k = 0; k < 2; k++) {
      for (let y = r.y0; y < r.y1; y++) {
        out[k].set(src[k].subarray((y * this.w + r.x0) * 4, (y * this.w + r.x1) * 4), (y - r.y0) * w * 4)
      }
    }
    return out
  }

  pasteRect(r: Rect, parts: [Uint8ClampedArray, Uint8ClampedArray]) {
    const w = r.x1 - r.x0
    for (let k = 0; k < 2; k++) {
      for (let y = r.y0; y < r.y1; y++) this.data[k].set(parts[k].subarray((y - r.y0) * w * 4, (y - r.y0 + 1) * w * 4), (y * this.w + r.x0) * 4)
    }
  }

  snapshot(): [Uint8ClampedArray, Uint8ClampedArray] {
    return [this.data[0].slice(), this.data[1].slice()]
  }

  /** Маску в PNG: альфа 255, так что цвета не портятся */
  toBlob(k: 0 | 1): Promise<Blob> {
    const [c, ctx] = canvas2d(this.w, this.h)
    ctx.putImageData(new ImageData(this.data[k].slice(), this.w, this.h), 0, 0)
    return canvasBlob(c, 'image/png', undefined, 'Не удалось сохранить маску')
  }

  /** Загрузить маски из сохранённых PNG */
  async load(urls: string[]) {
    for (let k = 0; k < 2 && k < urls.length; k++) {
      const img = await loadImage(urls[k], { crossOrigin: 'anonymous', error: 'Не удалось загрузить слой карты' })
      const [, ctx] = canvas2d(this.w, this.h, { willReadFrequently: true })
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(img, 0, 0, this.w, this.h)
      const d = ctx.getImageData(0, 0, this.w, this.h).data
      for (let i = 0; i < d.length; i += 4) {
        this.data[k][i] = d[i]
        this.data[k][i + 1] = d[i + 1]
        this.data[k][i + 2] = d[i + 2]
        this.data[k][i + 3] = 255
      }
    }
  }

  /**
   * Случайная суша по заготовке: шум плюс общий рисунок (один материк, архипелаг, два континента,
   * материк с внутренним морем); порог подбирается под нужную долю суши. Горы по хребтам,
   * снег к полюсам, пустыни у экватора, болота у берегов.
   */
  generate(seed: number, preset: Preset = 'continent') {
    const { w, h } = this
    const n = w * h
    const P = PRESETS[preset]
    const elev = new Float32Array(n)
    const ridges = new Float32Array(n)
    const sx = P.freq / (w * 0.32)
    const warp = P.warp ?? 0.7
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = x * sx
        const py = y * sx
        // искажение координат в два слоя: берега закручиваются в заливы и полуострова, а не «облака» шума
        const q1x = fbm(px * 0.5 + 3.7, py * 0.5 + 1.9, seed + 401, 3) - 0.5
        const q1y = fbm(px * 0.5 + 8.3, py * 0.5 + 2.8, seed + 409, 3) - 0.5
        const ax = px + q1x * 1.6 * warp
        const ay = py + q1y * 1.6 * warp
        const q2x = fbm(ax * 1.1 + 1.7, ay * 1.1 + 9.2, seed + 419, 3) - 0.5
        const q2y = fbm(ax * 1.1 + 6.1, ay * 1.1 + 4.4, seed + 431, 3) - 0.5
        const wx = ax + q2x * 0.8 * warp
        const wy = ay + q2y * 0.8 * warp
        const nx = x / w - 0.5 + q1x * 0.06 * warp
        const ny = y / h - 0.5 + q1y * 0.06 * warp
        const v = fbm(wx, wy, seed, 6) * 0.8 + fbm(px * 0.45, py * 0.45, seed + 33, 3) * (P.low ?? 0.45)
        elev[y * w + x] = v + P.shape(nx, ny)
        ridges[y * w + x] = 1 - Math.abs(2 * fbm(wx * 1.6, wy * 1.6, seed + 71, 4) - 1)
      }
    }
    const sorted = Float32Array.from(elev).sort()
    const t = sorted[Math.floor(n * (1 - P.land))]
    const [A, B] = this.data
    const ss = (e0: number, e1: number, v: number) => {
      const k = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)))
      return k * k * (3 - 2 * k)
    }
    for (let y = 0; y < h; y++) {
      const lat = Math.abs(y / h - 0.5) * 2
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        const e = elev[i] - t
        const land = ss(-0.03, 0.03, e)
        const inland = ss(0.02, 0.12, e)
        const ridge = ridges[i]
        const mountain = ss(0.87, 0.95, ridge) * inland
        const forest = ss(0.52, 0.6, fbm(x * sx * 2.2, y * sx * 2.2, seed + 113, 4)) * land * (1 - mountain) * (1 - ss(0.8, 0.9, lat))
        const snow = ss(0.82, 0.94, lat + (fbm(x * sx * 3, y * sx * 3, seed + 151, 3) - 0.5) * 0.3) * land
        const desert = ss(0.56, 0.64, fbm(x * sx * 1.4, y * sx * 1.4, seed + 191, 4)) * (1 - ss(0.35, 0.5, lat)) * inland * (1 - forest)
        const swamp = ss(0.66, 0.72, fbm(x * sx * 2.6, y * sx * 2.6, seed + 233, 4)) * land * (1 - inland * 0.8) * (1 - desert) * (1 - snow)
        const p = i * 4
        A[p] = land * 255
        A[p + 1] = mountain * 255
        A[p + 2] = forest * 255
        B[p] = desert * 255
        B[p + 1] = snow * 255
        B[p + 2] = swamp * 255
      }
    }
  }

  /** Кисть «Сгладить»: среднее по соседям во всех слоях — убирает кляксы и ступеньки */
  smooth(mx: number, my: number, radius: number, strength: number, dirty: Rect) {
    const cx = mx / MASK_SCALE
    const cy = my / MASK_SCALE
    const r = Math.max(1, radius / MASK_SCALE)
    const x0 = Math.max(1, Math.floor(cx - r))
    const y0 = Math.max(1, Math.floor(cy - r))
    const x1 = Math.min(this.w - 1, Math.ceil(cx + r + 1))
    const y1 = Math.min(this.h - 1, Math.ceil(cy + r + 1))
    if (x1 <= x0 || y1 <= y0) return
    grow(dirty, x0, y0, x1, y1)
    const W = this.w
    for (const buf of this.data) {
      // читаем из копии строк области, чтобы сглаживание не «текло» по ходу обхода
      const src = buf.slice((y0 - 1) * W * 4, (y1 + 1) * W * 4)
      const base = (y0 - 1) * W * 4
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const dx = (x - cx) / r
          const dy = (y - cy) / r
          const d2 = dx * dx + dy * dy
          if (d2 >= 1) continue
          const a = (1 - d2) * (1 - d2) * strength
          for (let c = 0; c < 3; c++) {
            let sum = 0
            for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) sum += src[((y + oy) * W + x + ox) * 4 + c - base]
            const i = (y * W + x) * 4 + c
            buf[i] = buf[i] + (sum / 9 - buf[i]) * a
          }
        }
      }
    }
  }
}

export type Preset = 'continent' | 'archipelago' | 'twin' | 'inland'

const gauss = (dx: number, dy: number, s: number) => Math.exp(-(dx * dx + dy * dy) / (2 * s * s))

/** land — доля суши; freq — частота шума; low — вес крупного шума; warp — сила искажения берегов (0 — без); shape — общий рисунок */
const PRESETS: Record<Preset, { land: number; freq: number; low?: number; warp?: number; shape: (nx: number, ny: number) => number }> = {
  continent: {
    land: 0.4,
    freq: 1,
    shape: (nx, ny) => -Math.pow(Math.max(Math.abs(nx) * 2, Math.abs(ny) * 2), 3) * 0.55,
  },
  archipelago: {
    land: 0.24,
    freq: 2.8,
    low: 0.08,
    warp: 0.45,
    shape: (nx, ny) => -Math.pow(Math.max(Math.abs(nx) * 2, Math.abs(ny) * 2), 4) * 0.4,
  },
  twin: {
    land: 0.42,
    freq: 1.15,
    shape: (nx, ny) => (Math.max(gauss(nx + 0.22, ny + 0.04, 0.16), gauss(nx - 0.22, ny - 0.05, 0.15)) - 0.5) * 0.7,
  },
  inland: {
    land: 0.55,
    freq: 1,
    shape: (nx, ny) => -Math.pow(Math.max(Math.abs(nx) * 2, Math.abs(ny) * 2), 3) * 0.55 - gauss(nx, ny, 0.12) * 0.45,
  },
}

export const PRESET_LABEL: Record<Preset, string> = {
  continent: 'Материк',
  archipelago: 'Архипелаг',
  twin: 'Два континента',
  inland: 'Внутреннее море',
}
