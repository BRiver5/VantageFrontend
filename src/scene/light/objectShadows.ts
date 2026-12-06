/**
 * Тени объектов от источников света — как в жизни:
 *
 * - Каждый источник бросает свою тень от каждого объекта, прочь от себя.
 *   Тень вычитается только из света этого источника: где светят двое —
 *   две полупрозрачные тени, каждая заполнена светом соседа.
 * - Длина — из подобия треугольников: огонь на высоте h, верх объекта H.
 *   h > H — тень кончается на d·H/(h−H) за объектом; ниже верха — до края света.
 * - Лучи расходятся: дальше от объекта тень шире (масштаб (d+s)/d).
 * - Тень светлеет к концу (рассеянный свет), а сторона объекта к огню остаётся
 *   освещённой — тень начинается не с центра, а чуть за ним.
 * - Мягкий край — маска в низком разрешении, растянутая сглаживанием.
 *
 * Маска строится в координатах мира и кэшируется: пересчёт только когда
 * двигают свет или объекты (мерцание факела её не трогает).
 */
import { pxPerFt } from '../../maps/geometry'
import type { BattleMap, MapObject, Pt } from '../../maps/types'
import type { Lit } from './engine'

export type ImageOf = (url: string | null | undefined) => HTMLImageElement | null

/** высота огня над полом, футы: факел в руке, фонарь на столбе */
export const LIGHT_HAND_FT = 5
/** запас на анимацию радиуса: маска чуть шире R0 */
const REACH = 1.12
/** сторона маски, px: мягкость и цена */
const MASK_MAX = 320

export interface Caster {
  o: MapObject
  /** расстояние от огня до центра, px */
  d: number
  /** направление от огня (единичный) */
  u: Pt
  /** полуразмер на земле, px */
  r: number
  /** длина тени за центром, px */
  len: number
}

/** Высота объекта, футы: задана — она; нет — по размеру картинки (дерево выше камня) */
export function objectHeightFt(o: Pick<MapObject, 'height_ft' | 'base_ft' | 'w' | 'h' | 'scale'>, ppf: number): number {
  const own = (o.base_ft ?? 0) + (o.height_ft ?? 0)
  if (own > 0 && o.height_ft < 900) return own
  return (Math.max(o.w, o.h) * (o.scale ?? 1)) / Math.max(1e-6, ppf)
}

/**
 * Длина тени за объектом (px) от огня на высоте h над объектом высотой H на
 * расстоянии d; не дальше края света reach.
 */
export function shadowLength(d: number, h: number, H: number, reach: number): number {
  const rest = Math.max(0, reach - d)
  if (h <= H + 0.05) return rest
  return Math.min(rest, (d * H) / (h - H))
}

/** Кто бросает тень от источника s: видимые объекты с картинкой в его круге, огонь не внутри кроны */
export function castersOf(m: Pick<BattleMap, 'objects' | 'grid'>, s: Pick<Lit, 'at' | 'R0' | 'l'>): Caster[] {
  const ppf = pxPerFt(m.grid)
  const h = (s.l.elevation_ft ?? 0) + LIGHT_HAND_FT
  const out: Caster[] = []
  for (const o of m.objects ?? []) {
    if (o.hidden || o.shadow === 'none' || !o.image_url || o.blocks_light) continue
    const k = o.scale ?? 1
    const r = (Math.min(o.w, o.h) * k) / 2
    const dx = o.x - s.at.x
    const dy = o.y - s.at.y
    const d = Math.hypot(dx, dy)
    if (d - r > s.R0 || d < r * 0.6) continue
    const len = shadowLength(d, h, objectHeightFt(o, ppf), s.R0 * REACH)
    if (len < r * 0.15) continue
    out.push({ o, d, u: { x: dx / d, y: dy / d }, r, len })
  }
  return out
}

/** Оттиски силуэта вдоль тени: смещение s от центра, масштаб расхождения, сила */
export function stamps(c: Pick<Caster, 'd' | 'r' | 'len'>): { s: number; scale: number; alpha: number }[] {
  const s0 = c.r * 0.3
  // часто и слабо: оттиски сливаются в сплошную тень без ступенек
  const n = Math.max(4, Math.min(64, Math.ceil(c.len / Math.max(1.5, c.r * 0.08))))
  const a = 1 - Math.pow(1 - 0.85, 1 / Math.min(n, 12))
  const out = []
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 1 : i / (n - 1)
    const s = s0 + (c.len - s0 * 0.5) * f
    // светлеет к концу: рассеянный свет и дальность
    out.push({ s, scale: (c.d + s) / c.d, alpha: a * (1 - 0.8 * f) })
  }
  return out
}

interface Mask {
  key: string
  canvas: HTMLCanvasElement
  /** охват маски в мире */
  x: number
  y: number
  size: number
}

const masks = new WeakMap<readonly MapObject[], Map<string, Mask>>()

/** Маска тени источника (альфа — сколько света убрать) или null, если тени нет */
export function shadowMask(m: Pick<BattleMap, 'objects' | 'grid'>, s: Pick<Lit, 'at' | 'R0' | 'l'>, img: ImageOf): Mask | null {
  const casters = castersOf(m, s)
  if (!casters.length) return null
  const loaded = casters.filter((c) => img(c.o.image_url)).length
  if (!loaded) return null
  const objs = m.objects
  let byLight = masks.get(objs)
  if (!byLight) masks.set(objs, (byLight = new Map()))
  const key = `${s.at.x.toFixed(1)},${s.at.y.toFixed(1)},${s.R0.toFixed(1)},${s.l.elevation_ft ?? 0},${loaded}`
  const hit = byLight.get(s.l.id)
  if (hit && hit.key === key) return hit

  const reach = s.R0 * REACH
  const size = reach * 2
  const res = Math.max(32, Math.min(MASK_MAX, Math.round(size * 0.3)))
  const canvas = hit?.canvas ?? document.createElement('canvas')
  canvas.width = res
  canvas.height = res
  const x = canvas.getContext('2d')!
  const k = res / size
  x.setTransform(k, 0, 0, k, -(s.at.x - reach) * k, -(s.at.y - reach) * k)
  x.clearRect(s.at.x - reach, s.at.y - reach, size, size)
  for (const c of casters) {
    const im = img(c.o.image_url)
    if (!im) continue
    const sc = c.o.scale ?? 1
    const w = c.o.w * sc
    const h = c.o.h * sc
    for (const st of stamps(c)) {
      x.save()
      x.globalAlpha = st.alpha
      x.translate(c.o.x + c.u.x * st.s, c.o.y + c.u.y * st.s)
      x.rotate((c.o.rotation * Math.PI) / 180)
      x.scale(c.o.flip_x ? -st.scale : st.scale, st.scale)
      x.drawImage(im, -w / 2, -h / 2, w, h)
      x.restore()
    }
  }
  // сам объект сверху освещён: на нём остаётся лишь лёгкая тень дальней стороны
  x.globalCompositeOperation = 'destination-out'
  for (const c of casters) {
    const im = img(c.o.image_url)
    if (!im) continue
    const sc = c.o.scale ?? 1
    x.save()
    x.globalAlpha = 0.7
    x.translate(c.o.x, c.o.y)
    x.rotate((c.o.rotation * Math.PI) / 180)
    x.scale(c.o.flip_x ? -1 : 1, 1)
    x.drawImage(im, (-c.o.w * sc) / 2, (-c.o.h * sc) / 2, c.o.w * sc, c.o.h * sc)
    x.restore()
  }
  x.globalCompositeOperation = 'source-over'
  const mask = { key, canvas, x: s.at.x - reach, y: s.at.y - reach, size }
  byLight.set(s.l.id, mask)
  return mask
}
