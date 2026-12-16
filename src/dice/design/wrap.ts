/**
 * Узоры «через грани»: рисунок строится один раз на сфере вокруг кубика и из центра
 * проецируется на плоскость каждой грани. Точка на общем ребре двух граней лежит на обеих
 * плоскостях, поэтому её проекция на обе грани совпадает — ветка, нотный стан или щупальце
 * переходят с грани на грань без разрыва.
 *
 * Размеры — в радианах на сфере; толщина слоя (width) — множитель (0.05 — обычная толщина),
 * плотность — сколько веток/лент/щупалец, seed — их раскладка, rot — поворот всего рисунка.
 *
 * Здесь — список узоров, выбор генератора, кэш и проекция на грань. Геометрия на сфере —
 * wraps/sphere.ts, генераторы рисунков — по семействам в wraps/.
 */
import type { P2 } from './geom'
import type { PatternLayer } from './types'
import { sakura, ivy, laurel } from './wraps/flora'
import { staff, smoke, tentacles, chain } from './wraps/strands'
import { rays, tracks, contours, lightning, circuit } from './wraps/signs'
import { glass, glassLead } from './wraps/glass'
import { kraken, frieze, flames } from './wraps/anchored'
import { feathers, marble, blood, bubbles, wisps } from './wraps/matter'
import { add, basis, dot, mul, sub, type Item, type V3, type WrapAnchor, type WrapFrame } from './wraps/sphere'

export type { V3, WrapAnchor, WrapFrame } from './wraps/sphere'

export const WRAP_IDS = [
  'wrap-sakura',
  'wrap-sakura-bloom',
  'wrap-staff',
  'wrap-smoke',
  'wrap-tentacles',
  'wrap-chain',
  'wrap-ivy',
  'wrap-rays',
  'wrap-laurel',
  'wrap-tracks',
  'wrap-contours',
  'wrap-lightning',
  'wrap-circuit',
  'wrap-glass',
  'wrap-glass-lead',
  'wrap-kraken',
  'wrap-kraken-hatch',
  'wrap-kraken-eye',
  'wrap-frieze',
  'wrap-frieze-trim',
  'wrap-frieze-pearls',
  'wrap-frieze-suns',
  'wrap-flames',
  'wrap-feathers',
  'wrap-marble',
  'wrap-blood',
  'wrap-bubbles',
  'wrap-wisps',
] as const
export type WrapId = (typeof WRAP_IDS)[number]
export const isWrap = (id: string): id is WrapId => (WRAP_IDS as readonly string[]).includes(id)

/* ---------- кэш ---------- */
const cache = new Map<string, Item[]>()
function geometry(layer: PatternLayer, top?: WrapAnchor): Item[] {
  const d = Math.max(1, Math.round(layer.density))
  const u = layer.width / 0.05
  // «око бездны» встаёт на старшую грань — у каждого кубика своя раскладка
  const anchor = layer.pattern.startsWith('wrap-kraken') || layer.pattern.startsWith('wrap-frieze') || layer.pattern === 'wrap-flames' ? top : undefined
  const key = `${layer.pattern}|${layer.seed}|${d}|${u}|${layer.rot}|${anchor ? anchor.n.map((x) => x.toFixed(4)).join(',') + (anchor.blank ? 'b' : '') : ''}`
  let items = cache.get(key)
  if (items) return items
  switch (layer.pattern as WrapId) {
    case 'wrap-sakura':
      items = sakura(layer.seed, d, u).branches
      break
    case 'wrap-sakura-bloom':
      items = sakura(layer.seed, d, u).blooms
      break
    case 'wrap-staff':
      items = staff(layer.seed, d, u)
      break
    case 'wrap-smoke':
      items = smoke(layer.seed, d, u)
      break
    case 'wrap-tentacles':
      items = tentacles(layer.seed, d, u)
      break
    case 'wrap-chain':
      items = chain(layer.seed, d, u)
      break
    case 'wrap-ivy':
      items = ivy(layer.seed, d, u)
      break
    case 'wrap-rays':
      items = rays(layer.seed, d, u)
      break
    case 'wrap-laurel':
      items = laurel(layer.seed, d, u)
      break
    case 'wrap-tracks':
      items = tracks(layer.seed, d, u)
      break
    case 'wrap-contours':
      items = contours(layer.seed, d, u)
      break
    case 'wrap-lightning':
      items = lightning(layer.seed, d, u)
      break
    case 'wrap-circuit':
      items = circuit(layer.seed, d, u)
      break
    case 'wrap-glass':
      items = glass(layer.seed, Math.min(3, d))
      break
    case 'wrap-glass-lead':
      items = glassLead(layer.seed, u)
      break
    case 'wrap-kraken':
      items = kraken(layer.seed, d, u, 'body', anchor)
      break
    case 'wrap-kraken-hatch':
      items = kraken(layer.seed, d, u, 'hatch', anchor)
      break
    case 'wrap-kraken-eye':
      items = kraken(layer.seed, d, u, 'eye', anchor)
      break
    case 'wrap-frieze':
      items = frieze(layer.seed, u, 'band', anchor)
      break
    case 'wrap-frieze-trim':
      items = frieze(layer.seed, u, 'trim', anchor)
      break
    case 'wrap-frieze-pearls':
      items = frieze(layer.seed, u, 'pearls', anchor)
      break
    case 'wrap-frieze-suns':
      items = frieze(layer.seed, u, 'suns', anchor)
      break
    case 'wrap-flames':
      items = flames(layer.seed, d, u, anchor)
      break
    case 'wrap-feathers':
      items = feathers(layer.seed, d, u)
      break
    case 'wrap-marble':
      items = marble(layer.seed, d, u)
      break
    case 'wrap-blood':
      items = blood(layer.seed, d, u)
      break
    case 'wrap-bubbles':
      items = bubbles(layer.seed, d, u)
      break
    case 'wrap-wisps':
      items = wisps(layer.seed, d, u)
      break
    default:
      items = []
  }
  if (layer.rot && !anchor) {
    // поворот всего рисунка вокруг оси z
    const a = (layer.rot * Math.PI) / 180
    const c = Math.cos(a)
    const s = Math.sin(a)
    const R = (p: V3): V3 => [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]
    items = items.map((it) => ({
      ...it,
      c: R(it.c),
      lines: it.lines.map((l) => ({ ...l, pts: l.pts.map(R) })),
      rings: it.rings.map((r) => ({ ...r, pts: r.pts.map(R) })),
    }))
  }
  if (cache.size > 48) cache.clear()
  cache.set(key, items)
  return items
}

/** Образец в списке узоров (и раскладки без рамок): грань смотрит прямо на первый элемент рисунка */
function fallback(items: Item[]): WrapFrame {
  const n = items[0]?.c ?? [0, 0, 1]
  const [r, u] = basis(n)
  return { o: n, r, u, n, s: 0.5 }
}

const area = (q: P2[]) => q.reduce((s, a, i) => s + a[0] * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * a[1], 0)

/** Нарисовать узор-обёртку на грани. Контекст: координаты грани, обрезан по ней, краска выставлена */
export function drawWrap(g: CanvasRenderingContext2D, layer: PatternLayer, poly: P2[], frame?: WrapFrame) {
  const items = geometry(layer, frame?.top)
  const f = frame ?? fallback(items)
  const h = dot(f.n, f.o)
  if (h <= 0) return
  const maxQ = Math.max(...poly.map(([x, y]) => Math.hypot(x, y)))
  const faceAng = Math.atan((maxQ * f.s) / h)
  const proj = (d: V3): P2 | null => {
    const nd = dot(f.n, d)
    if (nd < 0.08) return null
    const x = sub(mul(d, h / nd), f.o)
    return [dot(x, f.r) / f.s, dot(x, f.u) / f.s]
  }
  // радианы на сфере → единицы грани (у точки d)
  const scale = (d: V3) => h / dot(f.n, d) / f.s
  for (const it of items) {
    const lim = Math.min(1.45, faceAng + it.rad)
    if (dot(it.c, f.n) < Math.cos(lim)) continue
    const path = new Path2D()
    let any = false
    for (const line of it.lines) {
      // непрерывные участки, где точки проецируются
      let run: { q: P2; w: number }[] = []
      const flush = () => {
        if (run.length >= 2) {
          any = true
          outline(path, run)
        }
        run = []
      }
      line.pts.forEach((p, i) => {
        const q = proj(p)
        if (!q || Math.hypot(q[0], q[1]) > maxQ * 4) return flush()
        run.push({ q, w: line.w[i] * scale(p) })
      })
      flush()
    }
    for (const ring of it.rings) {
      // часть кольца за краем видимой полусферы срезаем плоскостью (а не выбрасываем кольцо целиком)
      const q = clipHalf(ring.pts, f.n).map(proj)
      if (q.length < 3 || q.some((x) => !x)) continue
      let pts = q as P2[]
      if (Math.sign(area(pts)) !== ring.sign) pts = [...pts].reverse()
      pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)))
      path.closePath()
      any = true
    }
    if (!any) continue
    if (it.dark) {
      g.save()
      g.globalCompositeOperation = 'multiply'
      g.fill(path, 'nonzero')
      g.restore()
    } else g.fill(path, 'nonzero')
  }
}

/** Срезать замкнутый контур по плоскости n·p ≥ 0.1 (Сазерленд — Ходжман); точки среза — без нормировки, проекции это не мешает */
function clipHalf(pts: V3[], n: V3, eps = 0.1): V3[] {
  if (pts.every((p) => dot(p, n) >= eps)) return pts
  const out: V3[] = []
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length]
    const fa = dot(a, n) - eps
    const fb = dot(b, n) - eps
    if (fa >= 0) out.push(a)
    if (fa >= 0 !== fb >= 0) out.push(add(a, mul(sub(b, a), fa / (fa - fb))))
  })
  return out
}

/** Контур линии переменной ширины: полоса против часовой стрелки и круглые концы */
function outline(path: Path2D, run: { q: P2; w: number }[]) {
  const left: P2[] = []
  const right: P2[] = []
  run.forEach(({ q, w }, i) => {
    const a = run[Math.max(0, i - 1)].q
    const b = run[Math.min(run.length - 1, i + 1)].q
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const l = Math.hypot(dx, dy) || 1
    left.push([q[0] - (dy / l) * w, q[1] + (dx / l) * w])
    right.push([q[0] + (dy / l) * w, q[1] - (dx / l) * w])
  })
  let poly = [...right, ...left.reverse()]
  if (area(poly) < 0) poly = poly.reverse()
  poly.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)))
  path.closePath()
  for (const e of [run[0], run[run.length - 1]]) {
    path.moveTo(e.q[0] + e.w, e.q[1])
    path.arc(e.q[0], e.q[1], e.w, 0, Math.PI * 2)
    path.closePath()
  }
}
