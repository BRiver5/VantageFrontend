/**
 * Кисть рельефа: поднять, опустить, сгладить, выровнять до высоты, размыть дождём. Работает прямо
 * по высотам в метрах (размер маски), затем суша и горы в масках подстраиваются под новые высоты —
 * поднятое со дна моря становится островом, срытая гора теряет значки вершин.
 */
import { erode } from './erosion'
import { grow, type Rect } from './masks'
import { fbm } from './noise'

export type SculptMode = 'raise' | 'lower' | 'smooth' | 'flatten' | 'erode' | 'ridge' | 'volcano' | 'terrace'

export const SCULPT_MODES: { id: SculptMode; label: string; hint: string }[] = [
  { id: 'raise', label: 'Поднять', hint: 'Поднимает землю; со дна моря вырастет остров. Правая кнопка — опустить.' },
  { id: 'lower', label: 'Опустить', hint: 'Опускает землю; ниже уровня моря — залив или пролив. Правая кнопка — поднять.' },
  { id: 'smooth', label: 'Сгладить', hint: 'Сглаживает склоны и острые гребни.' },
  { id: 'flatten', label: 'Выровнять', hint: 'Выравнивает до высоты там, где начали мазок: плато, долины, террасы.' },
  { id: 'erode', label: 'Размыть', hint: 'Дождь размывает склоны: появляются овраги и долины, внизу копятся наносы.' },
  { id: 'ridge', label: 'Хребет', hint: 'Ведите линию — вдоль неё встанет острый рваный хребет. Правая кнопка — глубокая долина.' },
  { id: 'volcano', label: 'Вулкан', hint: 'Щёлкните — встанет конус с кратером; размер кисти — его ширина, нажим — высота.' },
  { id: 'terrace', label: 'Террасы', hint: 'Склоны становятся ступенями по 200 м — уступы, плато, рисовые террасы.' },
]

/** Где кисть рельефа работает: везде, только выше или только ниже порога */
export type SculptLimit = { kind: 'all' | 'above' | 'below'; height: number }

/** Шаг террас, м */
export const TERRACE_STEP = 200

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
  /** работать только выше / ниже порога */
  limit?: SculptLimit
  /** правая кнопка: хребет становится долиной */
  invert?: boolean
}

/** Профиль вулкана по доле радиуса q: конус, в середине — кратер */
function volcanoShape(q: number): number {
  if (q >= 1) return 0
  const rim = 0.16
  const cone = Math.pow(1 - Math.max(q, rim), 1.4)
  return q < rim ? cone - 0.22 * (1 - q / rim) : cone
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
      const lim = d.limit
      if (lim && lim.kind !== 'all' && (lim.kind === 'above' ? v < lim.height : v > lim.height)) continue
      // поднять/опустить: шаг больше там, где перепады больше (горы растут быстрее равнин);
      // морское дно поднимается быстро — остров из глубины встаёт за пару мазков
      const step = (v < 0 ? 100 + Math.abs(v) * 0.15 : 30 + v * 0.03) * d.strength * f
      let nv = v
      if (d.mode === 'raise') nv = v + step
      else if (d.mode === 'lower') nv = v - step
      else if (d.mode === 'flatten') nv = v + (d.level - v) * Math.min(1, d.strength * f * 0.5)
      else if (d.mode === 'ridge') {
        // острый профиль вдоль мазка, гребень рваный от шума; повторные отпечатки не растят его выше цели
        const q = Math.hypot(x + 0.5 - d.x, y + 0.5 - d.y) / r
        const jag = 0.55 + 0.9 * fbm(x / 9, y / 9, d.seed % 1000, 3)
        const p = Math.pow(Math.max(0, 1 - q), 1.7)
        if (d.invert) {
          // долина: врезается от высоты начала мазка вниз, мягче по краям
          const t = d.level - (300 + 1800 * d.strength) * jag * Math.pow(Math.max(0, 1 - q), 1.2)
          nv = v + Math.min(0, t - v) * 0.6
        } else {
          const t = Math.max(0, d.level) + (500 + 2400 * d.strength) * jag * p
          nv = v + Math.max(0, t - v) * 0.6
        }
      } else if (d.mode === 'volcano') {
        const q = Math.hypot(x + 0.5 - d.x, y + 0.5 - d.y) / r
        const t = Math.max(0, d.level) + (900 + 3600 * d.strength) * volcanoShape(q)
        // кратер вдавливает и то, что выше
        nv = q < 0.16 ? t : v + Math.max(0, t - v)
      } else if (d.mode === 'terrace') {
        if (v <= 0) continue
        const k = v / TERRACE_STEP
        const fl = Math.floor(k)
        const t = (fl + smoothstep(0.7, 1, k - fl)) * TERRACE_STEP
        nv = v + (t - v) * Math.min(1, d.strength * f * 0.6)
      } else if (target) nv = v + (target[(y - y0) * ww + (x - x0)] - v) * Math.min(1, d.strength * f * (d.mode === 'erode' ? 1 : 0.6))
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

/** ниже этой высоты, м, маска суши уже неполная */
const DRY = 45

/**
 * Ущелье режет рельеф: вдоль линии (точки в клетках высот) дно опускается на depth м от местной высоты,
 * к концам мельче и уже. Суша остаётся сушей: дно не опускается ниже DRY, иначе маска суши
 * (masksFromHeights: −40…40 м) просядет и посреди ущелья появится море.
 */
export function cutCanyon(z: Float32Array, w: number, h: number, pts: [number, number][], half: number, depth: number, dirty: Rect, touched?: Uint8Array) {
  if (pts.length < 2) return
  const orig = Float32Array.from(z)
  const acc = [0]
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const len = acc[acc.length - 1] || 1
  const step = Math.max(0.5, half * 0.3)
  const rect: Rect = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]
    const [bx, by] = pts[i]
    const seg = acc[i] - acc[i - 1]
    const n = Math.max(1, Math.ceil(seg / step))
    for (let k = 0; k <= n; k++) {
      const t = k / n
      const x = ax + (bx - ax) * t
      const y = ay + (by - ay) * t
      // к концам ущелье сходит на нет
      const along = (acc[i - 1] + seg * t) / len
      const taper = Math.sqrt(Math.sin(Math.PI * along))
      const r = Math.max(1, half * (0.35 + 0.65 * taper))
      const cx = Math.min(w - 1, Math.max(0, Math.floor(x)))
      const cy = Math.min(h - 1, Math.max(0, Math.floor(y)))
      const x0 = Math.max(0, Math.floor(x - r))
      const y0 = Math.max(0, Math.floor(y - r))
      const x1 = Math.min(w, Math.ceil(x + r + 1))
      const y1 = Math.min(h, Math.ceil(y + r + 1))
      const local = orig[cy * w + cx]
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const q = Math.hypot(xx + 0.5 - x, yy + 0.5 - y) / r
          if (q >= 1) continue
          const i2 = yy * w + xx
          // стены крутые, дно плоское
          const prof = 1 - smoothstep(0.45, 1, q)
          let t2 = local - depth * taper * prof
          if (orig[i2] > 0) t2 = Math.max(Math.min(orig[i2], DRY), t2)
          if (t2 < z[i2]) {
            z[i2] = t2
            if (touched) touched[i2] = 1
          }
        }
      }
      grow(rect, x0, y0, x1, y1)
    }
  }
  if (rect.x1 > rect.x0) grow(dirty, rect.x0, rect.y0, rect.x1, rect.y1)
}
