/**
 * Высоты карты мира в метрах. Пока правда — маски кистей: высоты выводятся из них детерминированно
 * (суша выше нуля, море ниже, горы — хребты из шума) и сохраняются рядом с масками 16-битной PNG,
 * чтобы следующие шаги (светотень и изолинии по высотам, реки, кисти «поднять/опустить») опирались на них.
 * Шум и расстояния считаются в долях ширины карты — маленькая и большая карта дают одно и то же.
 */
import { textureUrl } from '../../../api/devMedia'
import { MASK_SCALE, type MaskSet } from './masks'
import { fbm } from './noise'
import { blur } from './fields'
import type { Biomes } from './terrainGL'
import { canvas2d, canvasBlob } from '../../../lib/canvas'

export const HEIGHT_MIN = -6000
export const HEIGHT_MAX = 6000

/** Что нужно для высот: суша и горы 0…1, строки сверху вниз, размер маски */
export interface HeightInput {
  w: number
  h: number
  land: Float32Array
  mountain: Float32Array
}

/** Суша и горы прямо из масок кистей (без шумного берега шейдера) */
export function inputFromMasks(m: MaskSet): HeightInput {
  const n = m.w * m.h
  const land = new Float32Array(n)
  const mountain = new Float32Array(n)
  const A = m.data[0]
  for (let i = 0; i < n; i++) {
    land[i] = A[i * 4] / 255
    mountain[i] = A[i * 4 + 1] / 255
  }
  return { w: m.w, h: m.h, land, mountain }
}

/** Суша и горы такими, как их нарисовал шейдер (берег с шумом) — высоты совпадут с картинкой */
export function inputFromBiomes(b: Biomes): HeightInput {
  const n = b.w * b.h
  const land = new Float32Array(n)
  const mountain = new Float32Array(n)
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const i = y * b.w + x
      land[i] = b.at('land', x * MASK_SCALE, y * MASK_SCALE)
      mountain[i] = b.at('mountain', x * MASK_SCALE, y * MASK_SCALE)
    }
  }
  return { w: b.w, h: b.h, land, mountain }
}

/** Квадрат расстояния до ближайшей нулевой точки по строке — нижняя огибающая парабол (Felzenszwalb) */
function edt1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0
  v[0] = 0
  z[0] = -Infinity
  z[1] = Infinity
  for (let q = 1; q < n; q++) {
    if (f[q] === Infinity) continue
    if (f[v[0]] === Infinity) {
      v[0] = q
      continue
    }
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    while (k > 0 && s <= z[k]) {
      k--
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    }
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = Infinity
  }
  if (f[v[0]] === Infinity) {
    d.fill(Infinity, 0, n)
    return
  }
  k = 0
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]
  }
}

/** Точное евклидово расстояние до ближайшей отмеченной точки (Infinity, если отмеченных нет) */
function distanceTo(w: number, h: number, seed: (i: number) => boolean): Float32Array {
  const n = Math.max(w, h)
  const f = new Float64Array(n)
  const d = new Float64Array(n)
  const v = new Int32Array(n)
  const z = new Float64Array(n + 1)
  const g = new Float64Array(w * h)
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = seed(y * w + x) ? 0 : Infinity
    edt1d(f, h, d, v, z)
    for (let y = 0; y < h; y++) g[y * w + x] = d[y]
  }
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = g[y * w + x]
    edt1d(f, w, d, v, z)
    for (let x = 0; x < w; x++) out[y * w + x] = Math.sqrt(d[x])
  }
  return out
}

/**
 * Расстояние (в пикселях) от каждой точки до берега: для суши — до моря, для моря — до суши.
 * Берег — между пикселями, поэтому у самой кромки 0.5. Если другого рода нет вовсе — Infinity.
 */
export function coastDistance(w: number, h: number, isLand: Uint8Array): Float32Array {
  const toSea = distanceTo(w, h, (i) => !isLand[i])
  const toLand = distanceTo(w, h, (i) => !!isLand[i])
  const out = new Float32Array(w * h)
  for (let i = 0; i < out.length; i++) out[i] = (isLand[i] ? toSea[i] : toLand[i]) - 0.5
  return out
}

export { blur } from './fields'

/** Озеро крупнее этой доли карты считается морем (внутреннее море, а не озеро) */
export const LAKE_MAX_SHARE = 0.02

/**
 * Море — вода, что касается края карты, и очень большие внутренние воды; остальная вода — озёра.
 * Озеро в горах не «тянет» сушу вниз: высота суши меряется от моря, а не от любой воды.
 */
export function seaMask(w: number, h: number, isLand: Uint8Array, maxLake = LAKE_MAX_SHARE): Uint8Array {
  const n = w * h
  const sea = new Uint8Array(n)
  const seen = new Uint8Array(n)
  const comp: number[] = []
  const limit = Math.max(1, Math.round(n * maxLake))
  for (let s = 0; s < n; s++) {
    if (isLand[s] || seen[s]) continue
    comp.length = 0
    comp.push(s)
    seen[s] = 1
    let edge = false
    for (let k = 0; k < comp.length; k++) {
      const c = comp[k]
      const x = c % w
      const y = (c - x) / w
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true
      for (const j of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1]) {
        if (j < 0 || isLand[j] || seen[j]) continue
        seen[j] = 1
        comp.push(j)
      }
    }
    if (edge || comp.length > limit) for (const c of comp) sea[c] = 1
  }
  return sea
}

const ease = (d: number, scale: number) => 1 - Math.exp(-d / scale)

function landHeight(u: number, v: number, dn: number, mount: number, s: number, max: number): number {
  const hills = (fbm(u * 14, v * 14, s + 501, 4) - 0.5) * 2
  const ridge = 1 - Math.abs(2 * fbm(u * 24 + 3.1, v * 24 + 7.7, s + 523, 5) - 1)
  const mt = smooth(0.05, 0.7, mount)
  const z = 2 + 420 * ease(dn, 0.06) + hills * 260 * ease(dn, 0.015) + mt * (500 + 1200 * mt + 2800 * mt * ridge * ridge)
  return Math.max(1, Math.min(max, z))
}
const smooth = (e0: number, e1: number, v: number) => {
  const k = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)))
  return k * k * (3 - 2 * k)
}

/**
 * Высоты в метрах. Суша: низины у берега, холмы вглубь, хребты там, где кисть «Горы»;
 * море: шельф у берега и глубина вдали; озеро — неглубокая чаша, сушу вокруг не опускает.
 * Знак всегда совпадает с сушей (порог 0.5): суша ≥ 1 м, вода ≤ −1 м.
 */
export function deriveHeights(inp: HeightInput, seed: number, min = HEIGHT_MIN, max = HEIGHT_MAX): Float32Array {
  const { w, h, land, mountain } = inp
  const n = w * h
  const isLand = new Uint8Array(n)
  for (let i = 0; i < n; i++) isLand[i] = land[i] >= 0.5 ? 1 : 0
  const dist = coastDistance(w, h, isLand)
  // суша меряется от моря: нарисованное в горах озеро не роет вокруг себя низину
  const sea = seaMask(w, h, isLand)
  let lakes = false
  for (let i = 0; i < n && !lakes; i++) lakes = !isLand[i] && !sea[i]
  const toSea = lakes ? distanceTo(w, h, (i) => !!sea[i]) : null
  // горы мягко поднимаются от подножий, а не стеной по краю кисти
  const mount = blur(mountain, w, h, Math.max(1, Math.round(w / 110)))
  const out = new Float32Array(n)
  const s = seed % 100000
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      // доли ширины карты: не зависят от разрешения
      const u = x / w
      const v = y / w
      const dn = Math.min(dist[i], 1e6) / w
      let z: number
      if (isLand[i]) {
        // без озёр расстояние до моря — то же, что до берега
        const ds = toSea ? Math.min(toSea[i] - 0.5, 1e6) / w : dn
        z = landHeight(u, v, ds, mount[i], s, max)
      } else if (!sea[i]) {
        // озеро: мелко у берега, к середине глубже, но не морская пучина
        z = -Math.min(120, 2 + 90 * ease(dn, 0.01))
      } else {
        const floor = (fbm(u * 8, v * 8, s + 547, 4) - 0.5) * 2
        z = -(6 + 180 * ease(dn, 0.008) + 3600 * ease(dn, 0.07) + floor * 400 * ease(dn, 0.03))
        z = Math.min(-1, Math.max(min, z))
      }
      out[i] = z
    }
  }
  return out
}

/** Высоты в RGBA: 0…65535 ↔ min…max, старший байт в R, младший в G, альфа 255 (PNG без премультипликации) */
export function encodeHeights(z: Float32Array, min = HEIGHT_MIN, max = HEIGHT_MAX): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(z.length * 4)
  const k = 65535 / (max - min)
  for (let i = 0; i < z.length; i++) {
    const q = Math.max(0, Math.min(65535, Math.round((z[i] - min) * k)))
    out[i * 4] = q >> 8
    out[i * 4 + 1] = q & 255
    out[i * 4 + 3] = 255
  }
  return out
}

export function decodeHeights(rgba: ArrayLike<number>, min = HEIGHT_MIN, max = HEIGHT_MAX): Float32Array {
  const out = new Float32Array(rgba.length / 4)
  const k = (max - min) / 65535
  for (let i = 0; i < out.length; i++) out[i] = min + (rgba[i * 4] * 256 + rgba[i * 4 + 1]) * k
  return out
}

/** Высоты в PNG для медиа */
export function heightsBlob(z: Float32Array, w: number, h: number, min = HEIGHT_MIN, max = HEIGHT_MAX): Promise<Blob> {
  const [c, ctx] = canvas2d(w, h)
  ctx.putImageData(new ImageData(encodeHeights(z, min, max), w, h), 0, 0)
  return canvasBlob(c, 'image/png', undefined, 'Не удалось сохранить высоты')
}

/** Высоты из сохранённой PNG — без пересчёта цвета и премультипликации, иначе байты поплывут */
export async function loadHeights(url: string, min = HEIGHT_MIN, max = HEIGHT_MAX): Promise<{ w: number; h: number; z: Float32Array }> {
  const res = await fetch(textureUrl(url), { mode: 'cors' })
  if (!res.ok) throw new Error('Не удалось загрузить высоты')
  const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const [, ctx] = canvas2d(bmp.width, bmp.height, { willReadFrequently: true })
  ctx.drawImage(bmp, 0, 0)
  const { width: w, height: h } = bmp
  bmp.close()
  return { w, h, z: decodeHeights(ctx.getImageData(0, 0, w, h).data, min, max) }
}

/**
 * Высоты в редакторе: основа (сгенерированный мир или сохранённая карта) плюс то, что кисти поменяли
 * с тех пор. Разница считается по «выведенным из масок» высотам: сейчас минус в момент появления основы.
 * Так долины и хребты генератора не пропадают, а кисть гор по-прежнему поднимает горы.
 * Где кисть поменяла сушу на море или наоборот, основа не годится — там высоты просто из масок.
 */
export class HeightModel {
  base: Float32Array | null = null
  dbase: Float32Array | null = null

  setBase(base: Float32Array | null, dbase: Float32Array | null = null) {
    this.base = base
    this.dbase = base ? dbase : null
  }

  /** Высоты по суше и горам; первый расчёт после новой основы — её точка отсчёта (возвращается, чтобы хранить для отмены) */
  compute(inp: HeightInput, seed: number): { z: Float32Array; dbase?: Float32Array } {
    const now = deriveHeights(inp, seed)
    const { base } = this
    if (!base || base.length !== now.length) return { z: now }
    let fresh: Float32Array | undefined
    if (!this.dbase || this.dbase.length !== now.length) {
      this.dbase = now
      fresh = Float32Array.from(now)
    }
    return { z: combineHeights(base, this.dbase, now, inp.land), dbase: fresh }
  }
}

export function combineHeights(base: Float32Array, dbase: Float32Array, now: Float32Array, land: Float32Array): Float32Array {
  const out = new Float32Array(now.length)
  for (let i = 0; i < now.length; i++) {
    const isLand = land[i] >= 0.5
    if (base[i] > 0 === isLand) {
      const v = base[i] + now[i] - dbase[i]
      out[i] = isLand ? Math.max(1, v) : Math.min(-1, v)
    } else out[i] = now[i]
  }
  return out
}
