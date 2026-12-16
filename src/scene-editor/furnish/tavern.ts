/**
 * Таверна: контекст расстановки (занятость, выбор ассетов, стены, проходы, «поставить у стены»,
 * «повесить») и порядок этапов. Этапы — в tavernWalls.ts и tavernHall.ts; порядок вызовов задаёт
 * и порядок rnd(), поэтому при тех же входе и seed результат тот же.
 */
import type { Pt } from '../../maps/types'
import { pointInPolygon } from '../../scene/interiors'
import { type Role, type KitItem, type Kit, type RoomShape, type Placed, Z, type FurnishOpts } from './roles'
import { sub, add, mul, dot, len, segDist, type Edge, edgesOf, freeSpans, facing, type Box, Occupancy, centroid } from './geometry'
import { Picker, chooseStyle, chooseWood } from './picker'
import { placeBar, placeFireplace, placeStage } from './tavernWalls'
import { placeCornerPiles, placeCenterRug, placeTables, placeAlongWalls, placeWallDecor, placeClutter } from './tavernHall'

export type Tavern = ReturnType<typeof tavernContext>

/** Всё, что этапы делят: где стены и проёмы, что занято, как поставить вещь. Строит проходы от дверей. */
function tavernContext(room: RoomShape, kit: Kit, rnd: () => number, cell: number, out: Placed[], occ: Occupancy, P: Picker, edges: Edge[]) {
  const poly = room.poly
  const reach = cell * 0.8
  const doors = room.openings.filter((o) => o.kind !== 'window')
  const spans = new Map(edges.map((e) => [e, freeSpans(e, room.openings, cell * 0.6, reach)]))
  const longest = (e: Edge) => Math.max(0, ...(spans.get(e) ?? []).map(([a, b]) => b - a))
  const hasDoor = (e: Edge) => doors.some((o) => segDist(o.a, e.a, e.b) < reach && segDist(o.b, e.a, e.b) < reach)
  const inSpan = (e: Edge, s0: number, s1: number) => (spans.get(e) ?? []).some(([a, b]) => s0 >= a && s1 <= b)

  // маленький зал — проходы уже и короче, иначе стойка и дорожка от двери съедают всё место под столы
  let area2 = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    area2 += a.x * b.y - b.x * a.y
  }
  const roomy = Math.max(0.6, Math.min(1, Math.sqrt(Math.abs(area2) / 2) / (cell * 10)))

  // проходы: от каждой двери прямо внутрь — свободная полоса (дальше люди обходят столы)
  const c = centroid(poly)
  const mid = pointInPolygon(c, poly) ? c : poly[0]
  for (const o of doors) {
    const dm = mul(add(o.a, o.b), 0.5)
    const e = edges.find((x) => segDist(dm, x.a, x.b) < reach)
    const n = e ? e.n : mul(sub(mid, dm), 1 / (len(sub(mid, dm)) || 1))
    const inward = add(dm, mul(n, cell * roomy))
    occ.mark({ x: inward.x, y: inward.y, w: cell * 2 * roomy, h: cell * 2 * roomy, rot: 0 }, 0, 1)
    occ.markLine(dm, add(dm, mul(n, cell * 2.6 * roomy)), cell * 1.3 * roomy)
  }

  const put = (role: Role, item: KitItem, p: Pt, rotation: number, extra: Partial<Placed> = {}): Placed => {
    const o: Placed = { role, item, x: Math.round(p.x), y: Math.round(p.y), rotation: Math.round(rotation), scale: 1, flip: false, z: Z[role], ...extra }
    out.push(o)
    return o
  }
  const flame = { flame: true, bright: 5, dim: 15 }
  const box = (p: Pt, it: KitItem, rot: number, scale = 1): Box => ({ x: p.x, y: p.y, w: it.w * scale, h: it.h * scale, rot })
  const wallPt = (e: Edge, s: number, off: number) => add(add(e.a, mul(e.u, s)), mul(e.n, off))
  /** занятые куски стен: мебель у стены и навесное — раздельно (картина может висеть над лавкой) */
  const floorUsed = new Map<Edge, [number, number][]>()
  const hungUsed = new Map<Edge, [number, number][]>()
  const claim = (m: Map<Edge, [number, number][]>, e: Edge, s0: number, s1: number) => m.set(e, [...(m.get(e) ?? []), [s0, s1]])
  const free = (m: Map<Edge, [number, number][]>, e: Edge, s0: number, s1: number) => !(m.get(e) ?? []).some(([a, b]) => s0 < b && a < s1)

  /** мебель спиной к стене: ребро e, точка s (px от a), отступ gap */
  const atWall = (role: Role, it: KitItem, e: Edge, s: number, opts: { gap?: number; pad?: number; scale?: number } = {}) => {
    const k = opts.scale ?? 1
    const half = (it.w * k) / 2
    if (!inSpan(e, s - half, s + half) || !free(floorUsed, e, s - half, s + half)) return null
    const p = wallPt(e, s, (opts.gap ?? 2) + (it.h * k) / 2)
    const rot = facing(e.n)
    const b = box(p, it, rot, k)
    if (!occ.fits(b, 0)) return null
    occ.mark(b, opts.pad ?? 0)
    claim(floorUsed, e, s - half, s + half)
    return put(role, it, p, rot, { scale: k })
  }
  /** навесное (факел, знамя, картина): утоплено в стену наполовину — центр на линии стены */
  const hang = (role: Role, it: KitItem, e: Edge, s: number, scale = 1, light: Placed['light'] = null) => {
    // в комнату выступает не больше ~0,4 клетки (половина глубины), иначе длинное знамя ляжет на пол
    scale = Math.min(scale, (cell * 0.8) / it.h)
    const half = (it.w * scale) / 2
    if (!inSpan(e, s - half, s + half) || !free(hungUsed, e, s - half - cell * 0.25, s + half + cell * 0.25)) return null
    claim(hungUsed, e, s - half, s + half)
    return put(role, it, wallPt(e, s, 0), facing(e.n), { scale, light })
  }
  const fitW = (it: KitItem, max: number) => Math.min(1, max / it.w)
  /** ковёр: аккуратный (не мятый, не рваный), длинной стороной вдоль u; scale — вписать в want×deep */
  const NEAT = (x: KitItem) => !/rumpled|damaged|lily|uneven|cloth|small/.test(x.title)
  const rugFor = (want: number, deep: number) => {
    const rug = P.pick('rug', (x) => NEAT(x) && Math.max(x.w, x.h) >= cell * 1.4) ?? P.pick('rug', NEAT)
    if (!rug) return null
    const turn = rug.h > rug.w // нарисован стоя — кладём боком
    const L = Math.max(rug.w, rug.h)
    const D = Math.min(rug.w, rug.h)
    const k = Math.max(0.5, Math.min(1.6, want / L, deep / D))
    return { rug, turn, k, L: L * k, D: D * k }
  }

  /** свободный кусок стены длиной need: ребро и центр s */
  const findWall = (need: number, prefer: Edge[]): { e: Edge; s: number } | null => {
    for (const e of prefer) {
      for (const [a, b] of [...(spans.get(e) ?? [])].sort((p, q) => q[1] - q[0] - (p[1] - p[0]))) {
        if (b - a < need) continue
        for (let tries = 0; tries < 6; tries++) {
          const s = a + need / 2 + (b - a - need) * (tries === 0 ? 0.3 + rnd() * 0.4 : rnd())
          if (free(floorUsed, e, s - need / 2, s + need / 2)) return { e, s }
        }
      }
    }
    return null
  }
  return {
    room,
    kit,
    rnd,
    cell,
    out,
    poly,
    occ,
    P,
    edges,
    reach,
    doors,
    spans,
    longest,
    hasDoor,
    inSpan,
    roomy,
    mid,
    put,
    flame,
    box,
    wallPt,
    floorUsed,
    hungUsed,
    claim,
    free,
    atWall,
    hang,
    fitW,
    NEAT,
    rugFor,
    findWall,
  }
}

/**
 * Таверна: одна стойка у длинной глухой стены, за ней полки и шкафы, у стойки табуреты;
 * камин на другой стене с ковром; сцена с инструментом и знамёнами; бочки по углам;
 * на свободном месте — столы со стульями (часть опрокинута), на столах свечи и еда;
 * по стенам — знамёна и факелы. Проходы от дверей к середине свободны.
 */
export function furnishTavern(room: RoomShape, kit: Kit, { rnd, cell }: FurnishOpts): Placed[] {
  const out: Placed[] = []
  const poly = room.poly
  if (poly.length < 3) return out
  const occ = new Occupancy(poly, cell / 4)
  for (const b of room.blocked ?? []) occ.mark({ ...b, w: b.w * 0.8, h: b.h * 0.8 })
  const style = chooseStyle(kit, rnd)
  const P = new Picker(kit, rnd, chooseWood(kit, rnd, style), style)
  const edges = edgesOf(poly, cell).filter((e) => e.len >= cell * 1.2)
  if (!edges.length) return out
  const t = tavernContext(room, kit, rnd, cell, out, occ, P, edges)
  const { longest, hasDoor } = t
  const ranked = [...edges].sort((a, b) => longest(b) - (hasDoor(b) ? cell * 2 : 0) - (longest(a) - (hasDoor(a) ? cell * 2 : 0)))

  const barEdge = placeBar(t, ranked)
  const opposite = (e: Edge) => (barEdge ? dot(e.n, barEdge.n) : 0)
  // камин и сцена: чаще напротив стойки и на длинных стенах, но не всегда на одних и тех же
  const key = new Map(edges.map((e) => [e, opposite(e) * 0.5 - longest(e) / (cell * 10) + rnd() * 1.4]))
  const others = ranked.filter((e) => e !== barEdge).sort((a, b) => key.get(a)! - key.get(b)!)

  placeFireplace(t, others)
  placeStage(t, others)
  placeCornerPiles(t)
  placeCenterRug(t)
  placeTables(t)
  placeAlongWalls(t)
  placeWallDecor(t)
  placeClutter(t)
  return out
}
