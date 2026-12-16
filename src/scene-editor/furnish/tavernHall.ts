/**
 * Таверна: зал — кучи в углах, ковёр, столы со стульями, запасы вдоль стен, убранство стен, мелочь на полу.
 */
import type { Pt } from '../../maps/types'
import { pointInPolygon } from '../../scene/interiors'
import type { Role, KitItem } from './roles'
import { shuffle, sub, add, mul, dot, len, deg, segDist, facing, bounds, convexCorners } from './geometry'
import type { Tavern } from './tavern'

/** Углы: кучки бочек, ящиков и мешков (не у дверей). */
export function placeCornerPiles(t: Tavern) {
  const { kit, rnd, cell, poly, occ, P, edges, doors, roomy, put, box } = t
  const corners = convexCorners(poly, edges, cell)
  for (const cn of shuffle(corners, rnd)) {
    if (doors.some((o) => len(sub(mul(add(o.a, o.b), 0.5), cn.p)) < cell * 2.2)) continue
    const pile: Role[] = ['barrel', 'barrel', 'crate', 'sack', 'crate', 'barrel']
    // в тесном зале — без бочек-великанов: угол не должен съедать место под стол
    const pileMax = cell * (roomy < 0.85 ? 0.8 : 1.3)
    const pileOk = (x: KitItem) => !/side/.test(x.title) && Math.max(x.w, x.h) <= pileMax
    const first = P.pick(P.any(['barrel', 'crate']) ?? 'barrel', pileOk)
    if (!first) break
    const r = Math.max(first.w, first.h) / 2
    const p = add(cn.p, add(mul(cn.n1, r + 2), mul(cn.n2, r + 2)))
    const b = box(p, first, rnd() * 360)
    if (!occ.fits(b, 0, 0.7)) continue
    occ.mark(b, cell * 0.05)
    put(kit.barrel?.includes(first) ? 'barrel' : 'crate', first, p, b.rot)
    // ещё 2–4 вокруг, вдоль обеих стен и по диагонали
    const more = 2 + Math.floor(rnd() * 3)
    for (let i = 0; i < more; i++) {
      const role = pile[Math.floor(rnd() * pile.length)]
      const it = P.pick(role, pileOk) ?? P.pick('barrel', pileOk)
      if (!it) break
      const r2 = Math.max(it.w, it.h) / 2
      const along = i % 2 === 0 ? cn.n1 : cn.n2
      const across = i % 2 === 0 ? cn.n2 : cn.n1
      const step = Math.floor(i / 2) + 1
      const q = i === 3 ? add(p, mul(add(cn.n1, cn.n2), r + r2 * 0.7)) : add(add(cn.p, mul(along, r2 + 2)), mul(across, r * 2 * step + r2 + 2))
      const b2 = box(q, it, rnd() * 360)
      if (!occ.fits(b2, 0, 0.65)) continue
      occ.mark(b2, cell * 0.05)
      put(kit[role]?.includes(it) ? role : 'barrel', it, q, b2.rot)
    }
  }
}

/** Ковёр посередине зала (столы встанут поверх). */
export function placeCenterRug(t: Tavern) {
  const { cell, occ, edges, mid, put, box, rugFor } = t
  const big = rugFor(cell * 4, cell * 3)
  if (big) {
    const main = edges.reduce((a, b) => (b.len > a.len ? b : a))
    const rot = deg(Math.atan2(main.u.y, main.u.x)) + (big.turn ? 90 : 0)
    for (const f of [1, 0.8, 0.65]) {
      const b = box(mid, big.rug, rot, big.k * f)
      if (occ.within(b, 0.95) && occ.fits(b, 0, 0.6, true)) {
        put('rug', big.rug, mid, rot, { scale: big.k * f })
        break
      }
    }
  }
}

/** Столы рядами от середины зала: стулья или лавки, часть опрокинута; на столах свеча, еда, кружки, кости и карты. */
export function placeTables(t: Tavern) {
  const { kit, rnd, cell, poly, occ, P, edges, mid, put, flame, box } = t
  const main = edges.reduce((a, b) => (b.len > a.len ? b : a))
  const axis = deg(Math.atan2(main.u.y, main.u.x))
  const chairs = P.has('chair') ? 'chair' : P.has('stool') ? 'stool' : null
  const bb = bounds(poly)
  // зал: столы плотно, рядами вдоль главной стены — укладка точка за точкой,
  // поэтому ряды сами подстраиваются под стойку, сцену и камин, а не режутся ими
  const U = { x: Math.cos((axis * Math.PI) / 180), y: Math.sin((axis * Math.PI) / 180) }
  const V = { x: -U.y, y: U.x }
  const corners4 = [
    { x: bb.x0, y: bb.y0 },
    { x: bb.x1, y: bb.y0 },
    { x: bb.x1, y: bb.y1 },
    { x: bb.x0, y: bb.y1 },
  ]
  const us = corners4.map((q) => dot(q, U))
  const vs = corners4.map((q) => dot(q, V))
  const step = cell * 0.3
  const scan: { q: Pt; v: number; u: number }[] = []
  for (let v = Math.min(...vs) + step / 2; v < Math.max(...vs); v += step)
    for (let u = Math.min(...us) + step / 2; u < Math.max(...us); u += step) {
      const q = add(mul(U, u), mul(V, v))
      if (pointInPolygon(q, poly)) scan.push({ q, v: v + rnd() * step * 0.8, u: u + rnd() * step * 0.8 })
    }
  // от середины зала наружу: сначала средний ряд от центра к краям, потом соседние — середина
  // заполняется первой, а пристенные щели достаются бочкам и шкафам
  const um = dot(mid, U)
  const vm = dot(mid, V)
  const band = (x: { v: number }) => Math.round(Math.abs(x.v - vm) / step)
  scan.sort((a, b) => band(a) - band(b) || Math.abs(a.u - um) - Math.abs(b.u - um))
  // между краями столов — место под стулья с обеих сторон и проход
  const gapT = cell * 0.4
  let feast = rnd() < 0.6 ? 1 : 0
  const small = (x: KitItem) => Math.max(x.w, x.h) <= cell * 1.7
  for (const { q } of scan) {
    if (!P.has('table') && !P.has('tableRound')) break
    // на точке ряда пробуем обычный стол, не влез — маленький круглый
    let placed: { tb: KitItem; p: Pt; rot: number; round: boolean } | null = null
    for (const attempt of [0, 1, 2]) {
      const round = P.has('tableRound') && (attempt > 0 || rnd() < 0.35 || !P.has('table'))
      const long = !round && feast > 0 && attempt === 0 && rnd() < 0.4
      const tb = round
        ? P.pick('tableRound', attempt === 2 ? (x) => Math.max(x.w, x.h) <= cell * 1.1 : small)
        : P.pick('table', long ? (x) => !small(x) : small)
      if (!tb) continue
      const rot = axis + (rnd() < 0.2 ? 90 : 0) + (rnd() - 0.5) * 10
      const p = q
      const b = box(p, tb, rot)
      // сам стол — внутри (можно вплотную к стене, как в нише), вокруг — место под стулья от других вещей
      // от прохода — чуть меньше: стулья могут на него слегка заходить
      if (!occ.fits(b, cell * 0.2, 1) || !occ.clear(b, gapT, 2)) continue
      placed = { tb, p, rot, round }
      break
    }
    if (!placed) continue
    const { tb, p, rot, round } = placed
    occ.mark(box(p, tb, rot), gapT)
    put(round ? 'tableRound' : 'table', tb, p, rot)
    if (!small(tb)) feast--
    const seats: { at: Pt; face: number }[] = []
    const a = (rot * Math.PI) / 180
    const ux = { x: Math.cos(a), y: Math.sin(a) }
    const uy = { x: -Math.sin(a), y: Math.cos(a) }
    let benches = false
    if (round) {
      const n = 3 + Math.floor(rnd() * 2)
      const R = Math.max(tb.w, tb.h) / 2
      const a0 = rnd() * Math.PI * 2
      for (let i = 0; i < n; i++) {
        const t = a0 + (i * Math.PI * 2) / n
        seats.push({ at: add(p, { x: Math.cos(t) * (R + cell * 0.12), y: Math.sin(t) * (R + cell * 0.12) }), face: t + Math.PI })
      }
    } else {
      const lng = tb.w >= tb.h
      const L = lng ? tb.w : tb.h
      const D = lng ? tb.h : tb.w
      const along = lng ? ux : uy
      const across = lng ? uy : ux
      // длинный стол — лавки вдоль, если есть
      const bench = L >= cell * 1.8 && rnd() < 0.7 ? P.pick('bench', (x) => Math.max(x.w, x.h) <= L * 1.1) : null
      if (bench) {
        benches = true
        for (const side of [-1, 1]) {
          const at = add(p, mul(across, side * (D / 2 + Math.min(bench.w, bench.h) * 0.45)))
          const r = facing(mul(across, -side))
          put('bench', bench, at, bench.w >= bench.h ? r : r + 90)
        }
      }
      const per = Math.max(1, Math.floor(L / (cell * 0.75)))
      for (const side of [-1, 1])
        for (let i = 0; i < per; i++) {
          const t = (i + 0.5) / per - 0.5
          seats.push({ at: add(p, add(mul(along, t * L), mul(across, side * (D / 2 + cell * 0.12)))), face: Math.atan2(-across.y * side, -across.x * side) })
        }
      if (L < cell * 2.2)
        for (const side of [-1, 1])
          if (rnd() < 0.4) seats.push({ at: add(p, mul(along, side * (L / 2 + cell * 0.12))), face: Math.atan2(-along.y * side, -along.x * side) })
    }
    let knockedHere = false
    const used: { at: Pt; dir: Pt }[] = []
    for (const s of seats) {
      const dir = { x: Math.cos(s.face), y: Math.sin(s.face) }
      if (benches) {
        used.push({ at: s.at, dir })
        continue
      }
      if (!chairs || rnd() < 0.1) continue
      const broken = P.has('brokenChair') && rnd() < 0.05
      const knocked = !broken && rnd() < 0.14
      const role: Role = broken ? 'brokenChair' : chairs
      const it = P.pick(role)
      if (!it) continue
      let at = add(s.at, mul(dir, -it.h * 0.25))
      let r = facing(dir) + (rnd() - 0.5) * 16
      if (knocked || broken) {
        at = add(at, mul(dir, -cell * 0.35))
        r += (rnd() < 0.5 ? -1 : 1) * (70 + rnd() * 50)
        knockedHere = true
      }
      if (!occ.within(box(at, it, r), 0.6)) continue
      put(role, it, at, r)
      if (!knocked && !broken) used.push({ at: s.at, dir })
    }
    if (knockedHere && rnd() < 0.6) {
      const d = P.pick('debris') ?? P.pick('drink')
      if (d) put(kit.debris?.includes(d) ? 'debris' : 'drink', d, add(p, mul(ux, (rnd() - 0.5) * tb.w * 1.5)), rnd() * 360)
    }
    // у каждого занятого места — кружка или тарелка на краю стола
    for (const u of used) {
      if (rnd() < 0.3) continue
      const role: Role = rnd() < 0.55 ? 'drink' : 'plate'
      const it = P.pick(role)
      if (!it || Math.max(it.w, it.h) > Math.min(tb.w, tb.h) * 0.6) continue
      put(role, it, add(u.at, mul(u.dir, cell * 0.12 + Math.max(it.w, it.h) / 2)), rnd() * 360)
    }
    // посередине: свеча, еда, иногда карты или кости
    const inner = (f: number) => add(p, add(mul(ux, (rnd() - 0.5) * tb.w * f), mul(uy, (rnd() - 0.5) * tb.h * f)))
    const cd = rnd() < 0.85 ? P.pick('candle') : null
    if (cd) put('candle', cd, inner(0.15), rnd() * 360, { light: flame })
    // еда на каждом столе: 2–4 блюда (крупное — на большие столы), бутылка или кувшин
    const fitsOn = (x: KitItem) => Math.max(x.w, x.h) <= Math.min(tb.w, tb.h) * 0.85
    const nFood = 2 + Math.floor(rnd() * (round ? 2 : 3))
    for (let i = 0, got = 0; got < nFood && i < nFood * 4; i++) {
      const role: Role = got === 0 || rnd() < 0.75 ? 'food' : rnd() < 0.5 ? 'plate' : 'bottle'
      const it = P.pick(role, fitsOn) ?? P.pick('food', fitsOn)
      if (!it || !fitsOn(it)) continue
      put(kit[role]?.includes(it) ? role : 'food', it, inner(0.5), rnd() * 360)
      got++
    }
    if (rnd() < 0.25) {
      const g = P.pick('game', (x) => Math.max(x.w, x.h) <= Math.min(tb.w, tb.h) * 0.7)
      if (g) put('game', g, inner(0.3), rnd() * 360)
    }
  }
}

/** Вдоль стен — запасы и мебель: ящики, бочки, мешки, сундуки, шкафы, лавки, растения. */
export function placeAlongWalls(t: Tavern) {
  const { kit, rnd, cell, occ, P, edges, spans, put, box, atWall } = t
  const ALONG: Role[] = ['crate', 'crate', 'barrel', 'barrel', 'sack', 'sack', 'chest', 'cabinet', 'shelf', 'bench', 'plant', 'plant', 'weaponRack', 'basket']
  for (const e of shuffle(edges, rnd)) {
    for (const [a, b] of spans.get(e) ?? []) {
      let s = a + cell * (0.2 + rnd() * 0.6)
      while (s < b - cell * 0.4) {
        if (rnd() < 0.3) {
          s += cell * (0.6 + rnd() * 0.8) // просвет
          continue
        }
        const role = P.any(ALONG)
        if (!role) break
        const it = P.pick(role, role === 'barrel' ? (x) => !/side/.test(x.title) : undefined)
        if (!it) break
        const placed = atWall(role, it, e, s + it.w / 2, { gap: 2 })
        s += placed ? it.w + cell * (0.05 + rnd() * 0.35) : cell * 0.5
        // рядом с ящиком — ещё один сверху вразнобой, мешок у бочки
        if (placed && (role === 'crate' || role === 'barrel') && rnd() < 0.35) {
          const it2 = P.pick(role === 'crate' ? 'sack' : 'barrel', (x) => !/side/.test(x.title))
          if (it2) {
            const q = add({ x: placed.x, y: placed.y }, mul(e.n, (it.h + it2.h) / 2 + 2))
            const b2 = box(q, it2, rnd() * 360)
            if (occ.fits(b2, 0, 0.7)) {
              occ.mark(b2)
              put(kit.sack?.includes(it2) ? 'sack' : 'barrel', it2, q, b2.rot)
            }
          }
        }
      }
    }
  }
}

/** На стенах: доска объявлений у входа, факелы через равные промежутки, между ними знамёна, картины, щиты. */
export function placeWallDecor(t: Tavern) {
  const { rnd, cell, P, edges, reach, doors, spans, flame, hang, fitW } = t
  // доска объявлений — у входа
  const bd = P.pick('board')
  if (bd)
    for (const o of doors) {
      const dm = mul(add(o.a, o.b), 0.5)
      const e = edges.find((x) => segDist(dm, x.a, x.b) < reach)
      if (!e) continue
      const s = dot(sub(dm, e.a), e.u)
      const k = fitW(bd, cell * 1.4)
      const w2 = (bd.w * k) / 2 + len(sub(o.b, o.a)) / 2 + cell * 0.7
      if (hang('board', bd, e, s + w2, k) || hang('board', bd, e, s - w2, k)) break
    }
  for (const e of edges) {
    for (const [a, b] of spans.get(e) ?? []) {
      // факелы: каждые ~3 клетки
      const L = b - a
      const nT = Math.max(L > cell * 2 ? 1 : 0, Math.round(L / (cell * 3.2)))
      const wl = P.pick('wallLight')
      if (wl) for (let i = 0; i < nT; i++) hang('wallLight', wl, e, a + ((i + 0.5) * L) / nT, 1, flame)
      // между факелами — украшения
      let s = a + cell * 0.6
      while (s < b - cell * 0.6) {
        const role: Role | null = P.any(['wallDecor', 'wallDecor', 'wallDecor', 'banner'])
        if (!role) break
        const it = P.pick(role)
        if (!it) break
        const k = fitW(it, role === 'banner' ? cell * 1.5 : cell * 1.3)
        const w = it.w * k
        if (hang(role, it, e, s + w / 2, k)) s += w + cell * (0.5 + rnd() * 0.9)
        else s += cell * 0.4
      }
    }
  }
}

/** На полу — черепки, корзины, кружки: чтобы не было стерильно. */
export function placeClutter(t: Tavern) {
  const { poly, rnd, cell, occ, P, put, box } = t
  const bb = bounds(poly)
  const nClutter = Math.round(occ.freeArea() / (cell * cell * 12)) + 2
  for (let i = 0, tries = 0; i < nClutter && tries < nClutter * 20; tries++) {
    const role = P.any(['debris', 'debris', 'basket', 'drink', 'sack'])
    if (!role) break
    const it = P.pick(role, (x) => Math.max(x.w, x.h) <= cell * 0.8)
    if (!it) break
    const q = { x: bb.x0 + rnd() * (bb.x1 - bb.x0), y: bb.y0 + rnd() * (bb.y1 - bb.y0) }
    const b = box(q, it, rnd() * 360)
    if (!occ.fits(b, cell * 0.1, 1)) continue
    occ.mark(b)
    put(role, it, q, b.rot)
    i++
  }
}
