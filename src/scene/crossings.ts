/**
 * Дорога через рельеф: где путь пересекает обрыв — лестница, где соединяет два
 * возвышения над низиной — мост. Считается на лету из поля высот (не хранится):
 * правка рельефа или пути сразу двигает мосты и лестницы.
 *
 * - Профиль высот вдоль пути режется на участки одной высоты; короткие обрывки
 *   (меньше трети клетки) сливаются с соседом.
 * - Мост: участки a … b, между которыми всё ниже обоих хотя бы на MIN_DROP, а
 *   пролёт не длиннее maxSpan. Настил на высоте нижнего берега, с заходом на берега.
 * - Лестница: оставшиеся перепады. Спуск к югу (вниз по экрану) — там видна стенка
 *   утёса — лестница длиной со стенку на нижней стороне; на север и вбок — короткая.
 */
import type { Pt } from '../maps/types'
import { heightAt, ledgePx, type ReliefField } from './relief'
import { cumulative, sampleAt } from './spline'

/** перепад, с которого низина под мостом — уже низина, футы */
export const MIN_DROP = 3

export interface Crossing {
  kind: 'bridge' | 'stairs'
  /** от и до по длине пути, px */
  d0: number
  d1: number
  /** мост: высота настила и земли под ним, футы */
  deck: number
  ground: number
}

interface Run {
  h: number
  s0: number
  s1: number
}

/** Участки одной высоты вдоль ломаной */
export function profile(poly: readonly Pt[], f: ReliefField, minLen: number): Run[] {
  const acc = cumulative(poly as Pt[])
  const total = acc[acc.length - 1]
  if (!(total > 0)) return []
  const step = Math.max(1, f.texel * 0.75)
  const runs: Run[] = []
  for (let s = 0; s <= total; s += step) {
    const h = heightAt(f, sampleAt(poly as Pt[], acc, Math.min(s, total)).p)
    const last = runs[runs.length - 1]
    if (last && Math.abs(last.h - h) < 0.01) last.s1 = s
    else {
      if (last) last.s1 = s - step / 2
      runs.push({ h, s0: last ? s - step / 2 : 0, s1: s })
    }
  }
  runs[runs.length - 1].s1 = total
  // короткие обрывки — к более длинному соседу
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i]
    if (runs.length < 2 || r.s1 - r.s0 >= minLen) continue
    const prev = runs[i - 1]
    const next = runs[i + 1]
    const into = !prev ? next : !next ? prev : prev.s1 - prev.s0 >= next.s1 - next.s0 ? prev : next
    into.s0 = Math.min(into.s0, r.s0)
    into.s1 = Math.max(into.s1, r.s1)
    runs.splice(i, 1)
    i = -1
  }
  // соседи одной высоты после слияния — в один
  for (let i = 1; i < runs.length; i++)
    if (Math.abs(runs[i].h - runs[i - 1].h) < 0.01) {
      runs[i - 1].s1 = runs[i].s1
      runs.splice(i, 1)
      i--
    }
  return runs
}

export interface CrossingOpts {
  /** px на клетку и на фут */
  cell: number
  ppf: number
  /** ширина уступа на фут перепада (face·ppf), px — см. ledgePx */
  facePx: number
  /** самый длинный мост, px */
  maxSpan?: number
}

export function crossings(poly: readonly Pt[], f: ReliefField, o: CrossingOpts): Crossing[] {
  const runs = profile(poly, f, o.cell / 3)
  if (runs.length < 2) return []
  const acc = cumulative(poly as Pt[])
  const maxSpan = o.maxSpan ?? o.cell * 12
  const out: Crossing[] = []
  const bridged = new Set<number>()
  for (let a = 0; a < runs.length - 2; a++) {
    for (let b = a + 2; b < runs.length; b++) {
      const low = Math.max(...runs.slice(a + 1, b).map((r) => r.h))
      const deck = Math.min(runs[a].h, runs[b].h)
      if (deck - low < MIN_DROP) {
        if (low >= runs[a].h) break // поднялись выше берега — моста отсюда нет
        continue
      }
      const span = runs[b].s0 - runs[a].s1
      if (span > maxSpan) break
      const lip = o.cell * 0.35
      out.push({ kind: 'bridge', d0: Math.max(0, runs[a].s1 - lip), d1: Math.min(acc[acc.length - 1], runs[b].s0 + lip), deck, ground: Math.min(...runs.slice(a + 1, b).map((r) => r.h)) })
      for (let i = a; i < b; i++) bridged.add(i)
      a = b - 1
      break
    }
  }
  const total = acc[acc.length - 1]
  for (let i = 0; i < runs.length - 1; i++) {
    if (bridged.has(i)) continue
    const hi = runs[i]
    const lo = runs[i + 1]
    const drop = Math.abs(hi.h - lo.h)
    if (drop < 0.5) continue
    const at = hi.s1
    // направление спуска: от высокого к низкому
    const dir = sampleAt(poly as Pt[], acc, Math.min(total, Math.max(0, at))).angle
    const down = hi.h > lo.h ? 1 : -1
    const dy = Math.sin(dir) * down
    const short = o.cell * 0.3
    // вид сверху: уступ лежит на высокой стороне у края (у южных краёв шире) — лестница покрывает его
    // и чуть выходит на низину
    const band = ledgePx(drop, o.facePx, dy) + o.cell * 0.15
    const d0 = down > 0 ? at - band : at - short
    const d1 = down > 0 ? at + short : at + band
    out.push({ kind: 'stairs', d0: Math.max(0, d0), d1: Math.min(total, d1), deck: Math.max(hi.h, lo.h), ground: Math.min(hi.h, lo.h) })
  }
  return out.sort((x, y) => x.d0 - y.d0)
}

/** Мост по умолчанию — полоса «Мост тропа» (доски с перилами), лестница — «Песчаник бурый лестница кирпич широкий 1». */
export const DEFAULT_BRIDGE = '350b5e3c-eed4-4174-952d-3c5104807daa'
export const DEFAULT_STAIRS = '9411919c-5c33-48d1-9862-6700b74fa4d2'

export interface Chord {
  a: Pt
  b: Pt
  len: number
  /** угол a→b, радианы */
  angle: number
}

/** Прямой пролёт моста или лестницы: от точки пути на d0 до точки на d1 по прямой — мост не гнётся за дорогой. */
export function chordOf(poly: readonly Pt[], d0: number, d1: number): Chord {
  const acc = cumulative(poly as Pt[])
  const total = acc[acc.length - 1]
  const a = sampleAt(poly as Pt[], acc, Math.max(0, Math.min(total, d0))).p
  const b = sampleAt(poly as Pt[], acc, Math.max(0, Math.min(total, d1))).p
  return { a, b, len: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x) }
}

/**
 * Ступени от верха к низу: центры по хорде, каждая — на всю ширину лестницы поперёк спуска.
 * depth — желаемая глубина ступени, px; число ступеней — целое, глубина подгоняется под длину.
 */
export function stairSteps(top: Pt, bottom: Pt, depth: number): { p: Pt; depth: number; angle: number }[] {
  const len = Math.hypot(bottom.x - top.x, bottom.y - top.y)
  if (!(len > 0)) return []
  const n = Math.max(1, Math.round(len / Math.max(1, depth)))
  const angle = Math.atan2(bottom.y - top.y, bottom.x - top.x)
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n
    return { p: { x: top.x + (bottom.x - top.x) * t, y: top.y + (bottom.y - top.y) * t }, depth: len / n, angle }
  })
}
