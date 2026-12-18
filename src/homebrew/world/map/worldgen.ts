/**
 * Генератор мира: тектонические плиты → высоты в метрах → эрозия → озёра и реки → климат → маски кистей.
 * Всё считается в долях ширины карты, поэтому миниатюра и большая карта с тем же зерном похожи.
 * Миниатюры («preview») пропускают эрозию и реки — они дорогие и на 128 пикселях не видны.
 *
 * Плиты: ячейки Вороного с искажёнными границами, материковые или океанические, у каждой своё движение.
 * Столкновение двух материков поднимает хребет вдоль границы, материка с океаном — прибрежные горы
 * и жёлоб, двух океанических — дугу вулканических островов; расхождение — рифт или срединный хребет.
 */
import { fbm, rng } from './noise'
import { resample, resampleRGBA } from './fields'
import { erode } from './erosion'
import { hydrology, type River } from './hydrology'
import { biomes, climate, DEFAULT_CLIMATE, type ClimateOpts } from './climate'

export type Preset = 'continent' | 'archipelago' | 'twin' | 'inland'

export const PRESET_LABEL: Record<Preset, string> = {
  continent: 'Материк',
  archipelago: 'Архипелаг',
  twin: 'Два континента',
  inland: 'Внутреннее море',
}

const gauss = (dx: number, dy: number, s: number) => Math.exp(-(dx * dx + dy * dy) / (2 * s * s))

/**
 * land — доля суши; plates — число плит; cont — доля материковых; detail — частота шума берегов;
 * shape — общий рисунок (nx, ny от −0.5 до 0.5): плиты ближе к высокому месту рисунка становятся материками
 */
const PRESETS: Record<Preset, { land: number; plates: number; cont: number; detail: number; shape: (nx: number, ny: number) => number }> = {
  continent: {
    land: 0.4,
    plates: 12,
    cont: 0.42,
    detail: 1,
    shape: (nx, ny) => -Math.pow(Math.max(Math.abs(nx) * 2, Math.abs(ny) * 2), 3) * 0.55,
  },
  archipelago: {
    land: 0.24,
    plates: 22,
    cont: 0.22,
    detail: 2.2,
    shape: (nx, ny) => -Math.pow(Math.max(Math.abs(nx) * 2, Math.abs(ny) * 2), 4) * 0.4,
  },
  twin: {
    land: 0.42,
    plates: 12,
    cont: 0.45,
    detail: 1.1,
    shape: (nx, ny) => (Math.max(gauss(nx + 0.22, ny + 0.04, 0.16), gauss(nx - 0.22, ny - 0.05, 0.15)) - 0.5) * 0.7,
  },
  inland: {
    land: 0.55,
    plates: 10,
    cont: 0.6,
    detail: 1,
    shape: (nx, ny) => -Math.pow(Math.max(Math.abs(nx) * 2, Math.abs(ny) * 2), 3) * 0.55 - gauss(nx, ny, 0.13) * 1.1,
  },
}

export interface Plate {
  x: number
  y: number
  vx: number
  vy: number
  continental: boolean
}

/** Плиты: центры «лучшим из кандидатов» (не слипаются), материковые — те, что ближе к высокому месту рисунка */
export function makePlates(seed: number, preset: Preset, aspect: number): Plate[] {
  const P = PRESETS[preset]
  const r = rng(seed * 7 + 3)
  const pts: [number, number][] = []
  for (let i = 0; i < P.plates; i++) {
    let best: [number, number] = [r(), r() * aspect]
    let bestD = -1
    for (let k = 0; k < 12; k++) {
      const c: [number, number] = [r(), r() * aspect]
      let d = Infinity
      for (const p of pts) d = Math.min(d, (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2)
      if (d > bestD) {
        bestD = d
        best = c
      }
    }
    pts.push(best)
  }
  const plates = pts.map(([x, y]) => {
    const a = r() * Math.PI * 2
    const sp = 0.4 + r() * 0.6
    return { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, continental: false, score: P.shape(x - 0.5, y / aspect - 0.5) + (r() - 0.5) * 0.35 }
  })
  const k = Math.max(1, Math.round(P.plates * P.cont))
  ;[...plates]
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .forEach((p) => (p.continental = true))
  return plates.map(({ x, y, vx, vy, continental }) => ({ x, y, vx, vy, continental }))
}

const bell = (x: number) => Math.exp(-x * x)

/** Сырая высота (без единиц) от плит, их границ и шума; размер w×h — сетка маски */
export function tectonics(w: number, h: number, seed: number, preset: Preset): Float32Array {
  const P = PRESETS[preset]
  const aspect = h / w
  const plates = makePlates(seed, preset, aspect)
  const E = new Float32Array(w * h)
  const s = seed % 100000
  const df = P.detail
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w
      const v = y / w
      // границы плит не прямые: координаты для поиска ближайших центров искажены шумом
      const qx = fbm(u * 3 + 1.3, v * 3 + 7.1, s + 11, 4) - 0.5
      const qy = fbm(u * 3 + 5.9, v * 3 + 2.4, s + 13, 4) - 0.5
      const wu = u + qx * 0.3
      const wv = v + qy * 0.3
      let i1 = 0
      let i2 = 0
      let d1 = Infinity
      let d2 = Infinity
      for (let i = 0; i < plates.length; i++) {
        const d = (plates[i].x - wu) ** 2 + (plates[i].y - wv) ** 2
        if (d < d1) {
          d2 = d1
          i2 = i1
          d1 = d
          i1 = i
        } else if (d < d2) {
          d2 = d
          i2 = i
        }
      }
      const a = plates[i1]
      const b = plates[i2]
      const L = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6
      const nx = (b.x - a.x) / L
      const ny = (b.y - a.y) / L
      // расстояние до границы (серединного перпендикуляра)
      const bd = (d2 - d1) / (2 * L)
      const ba = a.continental ? 0.3 : -0.3
      const bb = b.continental ? 0.3 : -0.3
      const t = Math.min(1, bd / 0.08)
      let e = ba * (0.5 + 0.5 * t) + bb * (0.5 - 0.5 * t)
      // сближение: вторая плита движется к первой
      const conv = -((b.vx - a.vx) * nx + (b.vy - a.vy) * ny)
      let up: number
      if (conv > 0) {
        if (a.continental && b.continental) up = conv * 0.9 * bell(bd / 0.035)
        else if (a.continental) up = conv * 0.75 * bell((bd - 0.03) / 0.03)
        else if (b.continental) up = -conv * 0.35 * bell(bd / 0.02)
        else up = conv * 0.55 * bell(bd / 0.018)
      } else {
        const d = -conv
        if (a.continental && b.continental) up = -d * 0.3 * bell(bd / 0.03)
        else if (!a.continental && !b.continental) up = d * 0.2 * bell(bd / 0.02)
        else up = -d * 0.15 * bell(bd / 0.03)
      }
      // горы — цепями: гребни из «ridged»-шума
      if (up > 0) up *= 0.45 + 0.9 * (1 - Math.abs(2 * fbm(wu * 14, wv * 14, s + 29, 4) - 1))
      e += up
      // берега — от шума, а не от прямых границ плит
      const cx = u + (fbm(u * 7 + 3.3, v * 7 + 8.1, s + 17, 3) - 0.5) * 0.06
      const cy = v + (fbm(u * 7 + 9.4, v * 7 + 4.6, s + 19, 3) - 0.5) * 0.06
      e += (fbm(cx * 4 * df, cy * 4 * df, s, 6) - 0.5) * 0.75 + (fbm(cx * 14 * df, cy * 14 * df, s + 5, 4) - 0.5) * 0.18
      e += P.shape(u - 0.5 + qx * 0.05, y / h - 0.5 + qy * 0.05) * 0.8
      // у краёв листа — море: материк не обрезается рамкой
      const edge = Math.min(x / w, 1 - x / w, (y / h) * (h / w), (1 - y / h) * (h / w)) + (fbm(u * 3.5 + 2.2, v * 3.5 + 6.6, s + 23, 4) - 0.5) * 0.26
      e -= Math.max(0, 1 - edge / 0.1) ** 1.5 * 1.2
      E[y * w + x] = e
    }
  }
  return E
}

/** Перцентиль массива (0…1) */
function percentile(a: Float32Array, p: number): number {
  const sorted = Float32Array.from(a).sort()
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * p)))]
}

/** Сырую высоту — в метры: порог суши по нужной доле, равнины низкие, горы до ~5 км, глубины до ~5.5 км */
export function toMeters(E: Float32Array, landFrac: number): Float32Array {
  const t = percentile(E, 1 - landFrac)
  const top = Math.max(t + 1e-3, percentile(E, 0.997))
  const bottom = Math.min(t - 1e-3, percentile(E, 0.003))
  const out = new Float32Array(E.length)
  for (let i = 0; i < E.length; i++) {
    const e = E[i]
    if (e > t) {
      const k = Math.min(1.25, (e - t) / (top - t))
      out[i] = Math.min(5800, 6 + 5200 * Math.pow(k, 2.2))
    } else {
      const k = Math.min(1.2, (t - e) / (t - bottom))
      out[i] = Math.max(-5900, -(12 + 5200 * Math.pow(k, 0.6)))
    }
  }
  return out
}

export interface WorldOpts {
  /** preview — без эрозии и рек (миниатюры) */
  quality?: 'preview' | 'full'
  climate?: ClimateOpts
}

export interface World {
  w: number
  h: number
  /** высоты, м (озёра — отрицательные: глубина) */
  heights: Float32Array
  /** маски кистей RGBA: A — суша, горы, лес; B — пустыня, снег, болото */
  A: Uint8ClampedArray<ArrayBuffer>
  B: Uint8ClampedArray<ArrayBuffer>
  rivers: River[]
}

const smooth = (e0: number, e1: number, v: number) => {
  const k = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)))
  return k * k * (3 - 2 * k)
}

/** Маски кистей из высот и климата */
export function masksFrom(heights: Float32Array, w: number, h: number, seed: number, opts: ClimateOpts, water?: Uint8Array) {
  const n = w * h
  const t = climate(heights, w, h, opts, water)
  const bio = biomes(heights, w, h, seed, t)
  const A = new Uint8ClampedArray(n * 4)
  const B = new Uint8ClampedArray(n * 4)
  for (let i = 0; i < n; i++) {
    const z = heights[i]
    const p = i * 4
    A[p] = smooth(-40, 40, z) * 255
    A[p + 1] = smooth(1400, 2400, z) * 255
    A[p + 2] = bio.forest[i] * 255
    A[p + 3] = 255
    B[p] = bio.desert[i] * 255
    B[p + 1] = bio.snow[i] * 255
    B[p + 2] = bio.swamp[i] * 255
    B[p + 3] = 255
  }
  return { A, B }
}

/** Шире этого мир считается на уменьшенной сетке и растягивается: карта 4096 — за секунды, а не за десяток */
export const GEN_MAX_W = 1024

/** Весь мир по зерну и заготовке: высоты, маски, реки */
export function generateWorld(w: number, h: number, seed: number, preset: Preset, opts: WorldOpts = {}): World {
  if (w > GEN_MAX_W) {
    const gw = GEN_MAX_W
    const gh = Math.max(1, Math.round((h * gw) / w))
    const small = generateWorld(gw, gh, seed, preset, opts)
    return {
      w,
      h,
      heights: resample(small.heights, gw, gh, w, h),
      A: resampleRGBA(small.A, gw, gh, w, h),
      B: resampleRGBA(small.B, gw, gh, w, h),
      rivers: small.rivers,
    }
  }
  const full = opts.quality !== 'preview'
  const cl = opts.climate ?? DEFAULT_CLIMATE
  const heights = toMeters(tectonics(w, h, seed, preset), PRESETS[preset].land)
  let rivers: River[] = []
  let water: Uint8Array | undefined
  if (full) {
    erode(heights, w, h, seed)
    // дождь для рек — по климату до рек; потом реки и озёра увлажняют берега
    const wet = climate(heights, w, h, cl).wet
    const hy = hydrology(heights, w, h, { rain: wet })
    for (let i = 0; i < heights.length; i++) if (hy.lake[i]) heights[i] = -Math.max(2, hy.depth[i])
    rivers = hy.rivers
    water = hy.water
  }
  const { A, B } = masksFrom(heights, w, h, seed, cl, water)
  return { w, h, heights, A, B, rivers }
}

/**
 * Заново раскрасить климат на готовой карте: суша и горы (A.r, A.g) остаются, лес, пустыня, снег
 * и болото пересчитываются по высотам. Большая карта считается на уменьшенной сетке.
 */
export function reclimate(heights: Float32Array, A: Uint8ClampedArray, B: Uint8ClampedArray, w: number, h: number, seed: number, cl: ClimateOpts) {
  let z = heights
  let gw = w
  let gh = h
  if (w > GEN_MAX_W) {
    gw = GEN_MAX_W
    gh = Math.max(1, Math.round((h * gw) / w))
    z = resample(heights, w, h, gw, gh)
  }
  let m = masksFrom(z, gw, gh, seed, cl)
  if (gw !== w) m = { A: resampleRGBA(m.A, gw, gh, w, h), B: resampleRGBA(m.B, gw, gh, w, h) }
  const outA = Uint8ClampedArray.from(A)
  const outB = Uint8ClampedArray.from(B)
  for (let i = 0; i < w * h; i++) {
    const p = i * 4
    // на суше масок, а не высот: там, где кисть суши уже правила берег
    const land = A[p] / 255
    outA[p + 2] = m.A[p + 2] * land
    outB[p] = m.B[p] * land
    outB[p + 1] = m.B[p + 1] * land
    outB[p + 2] = m.B[p + 2] * land
  }
  return { A: outA, B: outB }
}

/** Реки по готовым высотам (кнопка «Проложить реки заново»): без новых озёр, берег не трогаем */
export function rerivers(heights: Float32Array, w: number, h: number, cl: ClimateOpts): River[] {
  let z = heights
  let gw = w
  let gh = h
  if (w > GEN_MAX_W) {
    gw = GEN_MAX_W
    gh = Math.max(1, Math.round((h * gw) / w))
    z = resample(heights, w, h, gw, gh)
  }
  return hydrology(z, gw, gh, { rain: climate(z, gw, gh, cl).wet, lakeDepth: Infinity }).rivers
}
