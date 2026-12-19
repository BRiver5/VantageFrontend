/**
 * Климат карты мира. Температура: широта, высота (−6.5 °C на км) и общий сдвиг «холоднее / теплее».
 * Влажность приносит ветер с моря: пассаты у экватора дуют с востока, в умеренных широтах — с запада,
 * у полюсов — снова с востока. Поднимаясь на хребет, воздух отдаёт влагу — за горами дождевая тень
 * и пустыни. Реки и озёра увлажняют берега. Из температуры и влажности — лес, пустыня, снег, болото.
 */
import { fbm } from './noise'
import { blur } from './fields'

/** Где на карте холодно: весь мир (полюса сверху и снизу), север сверху или юг сверху */
export type Latitude = 'globe' | 'north' | 'south'

export interface ClimateOpts {
  /** прежний выбор «весь мир / север / юг»; share и center, если заданы, — вместо него */
  latitude: Latitude
  /** доля пути от полюса до полюса по высоте карты: 1 — весь мир, 0.2 — одна область */
  share?: number | null
  /** широта середины карты: −1 — южный полюс, 0 — экватор, 1 — северный */
  center?: number | null
  /** −1 — холоднее, 1 — теплее */
  temperature: number
  /** −1 — суше, 1 — влажнее */
  humidity: number
}

export const DEFAULT_CLIMATE: ClimateOpts = { latitude: 'globe', temperature: 0, humidity: 0 }

export const LATITUDE_LABEL: Record<Latitude, string> = {
  globe: 'Весь мир: полюса сверху и снизу',
  north: 'Северное полушарие: холод сверху',
  south: 'Южное полушарие: холод снизу',
}

/** Положение карты на планете для прежних трёх вариантов */
export const LATITUDE_PLACE: Record<Latitude, { share: number; center: number }> = {
  globe: { share: 1, center: 0 },
  north: { share: 0.42, center: 0.5 },
  south: { share: 0.42, center: -0.5 },
}

/** Где карта на планете: заданные share и center или прежний вариант */
export function planetSpan(o: Pick<ClimateOpts, 'latitude' | 'share' | 'center'>): { share: number; center: number } {
  const d = LATITUDE_PLACE[o.latitude] ?? LATITUDE_PLACE.globe
  return { share: o.share ?? d.share, center: o.center ?? d.center }
}

/** Широта со знаком (−1…1) для доли высоты t: верх карты — севернее */
const signedLat = (t: number, p: { share: number; center: number }) => p.center + p.share * (1 - 2 * t)

/** Удалённость от экватора 0…1 (1 — полюс) для строки y; карта за полюсом — снова к экватору */
export function latOf(y: number, h: number, o: Latitude | Pick<ClimateOpts, 'latitude' | 'share' | 'center'>): number {
  const a = Math.abs(signedLat((y + 0.5) / h, planetSpan(typeof o === 'string' ? { latitude: o } : o)))
  return Math.min(1, a > 1 ? 2 - a : a)
}

/** Широты верха и низа карты, градусы (север — плюс), до ±90 */
export function latitudeRange(o: Pick<ClimateOpts, 'latitude' | 'share' | 'center'>): [number, number] {
  const p = planetSpan(o)
  const deg = (s: number) => Math.round(Math.max(-1, Math.min(1, s)) * 90)
  return [deg(signedLat(0, p)), deg(signedLat(1, p))]
}

/** «40° с. ш.», «12° ю. ш.», «экватор» */
export const latWord = (d: number) => (d === 0 ? 'экватор' : `${Math.abs(d)}° ${d > 0 ? 'с' : 'ю'}. ш.`)

const smooth = (e0: number, e1: number, v: number) => {
  const k = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)))
  return k * k * (3 - 2 * k)
}

export interface ClimateField {
  /** °C */
  temp: Float32Array
  /** влажность 0…1 */
  wet: Float32Array
}

export function climate(z: Float32Array, w: number, h: number, opts: ClimateOpts, water?: Uint8Array): ClimateField {
  const n = w * h
  const temp = new Float32Array(n)
  const wet = new Float32Array(n)
  // скорости — на клетку карты в 1024 пикселя: широкая и узкая карта сохнут одинаково по долям ширины
  const sc = 1024 / w
  // для дождя на склонах — сглаженный рельеф: мелкие бугры не выжимают влагу, только хребты
  const zs = blur(
    z.map((v) => Math.max(0, v)),
    w,
    h,
    Math.max(1, Math.round(w / 80)),
  )
  /**
   * Ветер с запада (dir = 1) или с востока (−1): все строки идут вместе, и на каждом шаге влага
   * перемешивается с соседними строками — иначе каждая строка сохла бы сама по себе, полосами
   */
  const sweep = (dir: 1 | -1): Float32Array => {
    const out = new Float32Array(n)
    let q = new Float32Array(h).fill(0.7)
    let q2 = new Float32Array(h)
    const prev = new Float32Array(h)
    // размах перемешивания — в долях высоты карты на любом разрешении
    const mixK = 0.45
    const mixes = 2 * Math.max(1, Math.round(w / 512))
    for (let k = 0; k < w; k++) {
      const x = dir > 0 ? k : w - 1 - k
      for (let y = 0; y < h; y++) {
        const i = y * w + x
        const si = zs[i]
        let qy = q[y]
        if (z[i] <= 0) {
          qy += (1 - qy) * 0.05 * sc * (temp[i] > 0 ? 1 : 0.4)
          out[i] = qy
        } else {
          const rise = Math.max(0, si - prev[y])
          qy -= Math.min(qy, qy * (0.0008 * sc + rise * 0.00035))
          // на наветренном склоне дождя больше
          out[i] = Math.min(1, qy * (1 + rise * 0.02))
        }
        q[y] = qy
        prev[y] = si
      }
      for (let m = 0; m < mixes; m++) {
        for (let y = 0; y < h; y++) q2[y] = q[y] * (1 - mixK) + (q[Math.max(0, y - 1)] + q[Math.min(h - 1, y + 1)]) * (mixK / 2)
        ;[q, q2] = [q2, q]
      }
    }
    return out
  }
  // широта с шумом: границы климатических поясов не по линейке
  const latN = new Float32Array(n)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const lat = Math.min(1, Math.max(0, latOf(y, h, opts) + (fbm((x / w) * 4, (y / w) * 4, 397, 4) - 0.5) * 0.36))
      latN[i] = lat
      temp[i] = 30 - 45 * Math.pow(lat, 1.6) + opts.temperature * 14 - (6.5 * Math.max(0, z[i])) / 1000
    }
  }
  // ветер по поясам: с востока у экватора и полюсов, с запада в умеренных широтах; между поясами — плавно
  const wetW = sweep(1)
  const wetE = sweep(-1)
  for (let i = 0; i < n; i++) {
    const lat = latN[i]
    const west = smooth(0.18, 0.45, lat) * (1 - smooth(0.58, 0.8, lat))
    wet[i] = wetW[i] * west + wetE[i] * (1 - west)
  }
  const sm = blur(wet, w, h, Math.max(1, Math.round(w / 90)))
  const wb = water ? blur(Float32Array.from(water), w, h, Math.max(1, Math.round(w / 200))) : null
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      // сухой пояс у 25–30° и влажный экватор (там дожди от жары, ветер не важен)
      const lat = latN[i]
      const belt = 1 - 0.35 * Math.exp(-(((lat - 0.3) / 0.09) ** 2))
      let v = sm[i] * belt + 0.45 * Math.exp(-((lat / 0.16) ** 2)) + opts.humidity * 0.3
      if (wb) v += Math.min(0.25, wb[i])
      wet[i] = Math.min(1, Math.max(0, v))
    }
  }
  return { temp, wet }
}

/** Биомы 0…1 по температуре и влажности (диаграмма Уиттекера, упрощённо); только на суше */
export function biomes(z: Float32Array, w: number, h: number, seed: number, c: ClimateField) {
  const n = w * h
  const forest = new Float32Array(n)
  const desert = new Float32Array(n)
  const snow = new Float32Array(n)
  const swamp = new Float32Array(n)
  const s = seed % 100000
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const zi = z[i]
      if (zi <= 0) continue
      const u = x / w
      const v = y / w
      const nz = fbm(u * 12, v * 12, s + 71, 4) - 0.5
      const big = fbm(u * 4, v * 4, s + 83, 3) - 0.5
      // климат читаем со сдвигом: границы лесов и пустынь извилистые, а не по изолиниям ветра и широты
      const sx = Math.min(w - 1, Math.max(0, Math.round(x + (fbm(u * 5 + 1.7, v * 5 + 3.1, s + 91, 3) - 0.5) * w * 0.12)))
      const sy = Math.min(h - 1, Math.max(0, Math.round(y + (fbm(u * 5 + 7.3, v * 5 + 5.9, s + 97, 3) - 0.5) * w * 0.12)))
      const j = sy * w + sx
      const T = c.temp[j] + (zi - Math.max(0, z[j])) * -0.0065 + nz * 5 + big * 8
      const M = c.wet[j] + nz * 0.14 + big * 0.22
      const sn = smooth(-6, -12, T)
      const de = smooth(0.4, 0.27, M) * smooth(6, 13, T) * (1 - sn)
      const sw = smooth(0.9, 0.98, M) * smooth(160, 40, zi) * smooth(2, 8, T) * (1 - de)
      const fo = smooth(0.6, 0.72, M) * smooth(-7, -1, T) * (1 - de) * (1 - smooth(1700, 2500, zi)) * (1 - sw * 0.7)
      snow[i] = sn
      desert[i] = de
      swamp[i] = sw
      forest[i] = fo
    }
  }
  return { forest, desert, snow, swamp }
}
