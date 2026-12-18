/**
 * Кисть рельефа: поднять, опустить, сгладить, выровнять до высоты, размыть дождём. Работает прямо
 * по высотам в метрах (размер маски), затем суша и горы в масках подстраиваются под новые высоты —
 * поднятое со дна моря становится островом, срытая гора теряет значки вершин.
 */
import { erode } from './erosion'
import { grow, type Rect } from './masks'

export type SculptMode = 'raise' | 'lower' | 'smooth' | 'flatten' | 'erode'

export const SCULPT_MODES: { id: SculptMode; label: string; hint: string }[] = [
  { id: 'raise', label: 'Поднять', hint: 'Поднимает землю; со дна моря вырастет остров. Правая кнопка — опустить.' },
  { id: 'lower', label: 'Опустить', hint: 'Опускает землю; ниже уровня моря — залив или пролив. Правая кнопка — поднять.' },
  { id: 'smooth', label: 'Сгладить', hint: 'Сглаживает склоны и острые гребни.' },
  { id: 'flatten', label: 'Выровнять', hint: 'Выравнивает до высоты там, где начали мазок: плато, долины, террасы.' },
  { id: 'erode', label: 'Размыть', hint: 'Дождь размывает склоны: появляются овраги и долины, внизу копятся наносы.' },
]

const smoothstep = (e0: number, e1: number, v: number) => {
  const k = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)))
  return k * k * (3 - 2 * k)
}

/** Мягкий край кисти: 1 в центре, 0 на радиусе */
const falloff = (d: number, r: number) => smoothstep(r, r * 0.25, d)

export interface Dab {
  /** центр и радиус в пикселях высот (размер маски) */
  x: number
  y: number
  r: number
  mode: SculptMode
  /** нажим 0…1 */
  strength: number
  /** высота «выровнять», м */
  level: number
  seed: number
}

/** Один отпечаток кисти по высотам z (меняются на месте); dirty растёт на тронутое, touched отмечает клетки */
export function sculptDab(z: Float32Array, w: number, h: number, d: Dab, dirty: Rect, touched?: Uint8Array) {
  const r = Math.max(1, d.r)
  const x0 = Math.max(0, Math.floor(d.x - r))
  const y0 = Math.max(0, Math.floor(d.y - r))
  const x1 = Math.min(w, Math.ceil(d.x + r + 1))
  const y1 = Math.min(h, Math.ceil(d.y + r + 1))
  if (x1 <= x0 || y1 <= y0) return
  const ww = x1 - x0
  const wh = y1 - y0
  let target: Float32Array | null = null
  if (d.mode === 'smooth') target = boxBlur(z, w, x0, y0, ww, wh, Math.max(1, Math.round(r / 4)))
  else if (d.mode === 'erode') {
    target = new Float32Array(ww * wh)
    for (let y = 0; y < wh; y++) for (let x = 0; x < ww; x++) target[y * ww + x] = z[(y + y0) * w + x + x0]
    erode(target, ww, wh, d.seed, 0.25 + d.strength * 0.5, w)
  }
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const f = falloff(Math.hypot(x + 0.5 - d.x, y + 0.5 - d.y), r)
      if (f <= 0) continue
      const i = y * w + x
      const v = z[i]
      // поднять/опустить: шаг больше там, где перепады больше (горы растут быстрее равнин);
      // морское дно поднимается быстро — остров из глубины встаёт за пару мазков
      const step = (v < 0 ? 100 + Math.abs(v) * 0.15 : 30 + v * 0.03) * d.strength * f
      let nv = v
      if (d.mode === 'raise') nv = v + step
      else if (d.mode === 'lower') nv = v - step
      else if (d.mode === 'flatten') nv = v + (d.level - v) * Math.min(1, d.strength * f * 0.5)
      else if (target) nv = v + (target[(y - y0) * ww + (x - x0)] - v) * Math.min(1, d.strength * f * (d.mode === 'erode' ? 1 : 0.6))
      // не даём высоте застрять на нуле: у моря и суши знак всегда разный
      if (nv > -1 && nv < 1) nv = nv >= v ? 1 : -1
      z[i] = Math.max(-5900, Math.min(5900, nv))
      if (touched) touched[i] = 1
    }
  }
  grow(dirty, x0, y0, x1, y1)
}

/** Среднее по квадрату (2k+1)² для окна; края карты — по тому, что есть */
function boxBlur(z: Float32Array, w: number, x0: number, y0: number, ww: number, wh: number, k: number): Float32Array {
  const h = z.length / w
  // окно с запасом k — суммы по прямоугольникам (summed-area table)
  const ax = Math.max(0, x0 - k)
  const ay = Math.max(0, y0 - k)
  const bx = Math.min(w, x0 + ww + k)
  const by = Math.min(h, y0 + wh + k)
  const sw = bx - ax
  const sh = by - ay
  const S = new Float64Array((sw + 1) * (sh + 1))
  for (let y = 0; y < sh; y++) {
    let row = 0
    for (let x = 0; x < sw; x++) {
      row += z[(y + ay) * w + x + ax]
      S[(y + 1) * (sw + 1) + x + 1] = S[y * (sw + 1) + x + 1] + row
    }
  }
  const out = new Float32Array(ww * wh)
  for (let y = 0; y < wh; y++) {
    for (let x = 0; x < ww; x++) {
      const gx = x + x0 - ax
      const gy = y + y0 - ay
      const l = Math.max(0, gx - k)
      const t = Math.max(0, gy - k)
      const r = Math.min(sw, gx + k + 1)
      const b = Math.min(sh, gy + k + 1)
      const sum = S[b * (sw + 1) + r] - S[t * (sw + 1) + r] - S[b * (sw + 1) + l] + S[t * (sw + 1) + l]
      out[y * ww + x] = sum / ((r - l) * (b - t))
    }
  }
  return out
}

/**
 * Суша и горы в масках A по высотам внутри прямоугольника — как у генератора: берег по нулю,
 * горы от 1400 м. Лес, пустыни и прочее (маски B) кисть рельефа не трогает.
 */
export function masksFromHeights(z: Float32Array, A: Uint8ClampedArray, w: number, r: Rect, touched?: Uint8Array) {
  for (let y = r.y0; y < r.y1; y++) {
    for (let x = r.x0; x < r.x1; x++) {
      const i = y * w + x
      if (touched && !touched[i]) continue
      const v = z[i]
      A[i * 4] = Math.round(smoothstep(-40, 40, v) * 255)
      A[i * 4 + 1] = Math.round(smoothstep(1400, 2400, v) * 255)
    }
  }
}
