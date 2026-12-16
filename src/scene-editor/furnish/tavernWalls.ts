/**
 * Таверна: то, что встаёт к стенам по одному — стойка, камин, сцена.
 */
import type { Role } from './roles'
import { sub, add, mul, dot, len, type Edge, facing, wallFrame, type Box } from './geometry'
import type { Tavern } from './tavern'

/** Стойка у длинной глухой стены: полки и бочки за ней, кружки и бутылки на ней, табуреты перед ней. Возвращает её стену. */
export function placeBar(t: Tavern, ranked: Edge[]): Edge | null {
  const { kit, rnd, cell, occ, P, spans, roomy, put, box, wallPt, floorUsed, hungUsed, claim } = t
  let barEdge: Edge | null = null
  const mid0 = P.pick('bar')
  if (mid0) {
    for (const e of ranked) {
      const span = [...(spans.get(e) ?? [])].sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0]
      if (!span || span[1] - span[0] < cell * 4) continue
      const corner = P.pick('barCorner')
      const cw = corner ? corner.w : 0
      const avail = span[1] - span[0] - cw * 2 - cell * 0.4
      const n = Math.max(2, Math.min(Math.floor(avail / mid0.w), Math.round((cell * 7) / mid0.w), Math.round((e.len * 0.65) / mid0.w)))
      if (n * mid0.w > avail) continue
      // проход за стойкой: полки и бармен; в тесном зале — уже
      const tight = roomy < 0.85
      const lane = cell * (tight ? 0.9 : 1.25)
      const total = n * mid0.w + cw * 2
      const slack = span[1] - span[0] - total
      const s0 = span[0] + slack * (0.25 + rnd() * 0.5)
      const at = wallFrame(wallPt(e, s0, 0), e.n)
      const X = { x: e.n.y, y: -e.n.x }
      // локальный x кадра идёт вдоль X; ребро — вдоль u: если направления разные — отражаем
      const sx = dot(X, e.u) >= 0 ? 1 : -1
      const lx = (s: number) => s * sx
      const rot = facing(e.n)
      const frontY = lane + mid0.h
      occ.mark({ ...at(lx(total / 2), frontY / 2), w: total, h: frontY, rot })
      claim(floorUsed, e, s0, s0 + total)
      claim(hungUsed, e, s0, s0 + total)
      barEdge = e
      for (let i = 0; i < n; i++) put('bar', mid0, at(lx(cw + mid0.w * (i + 0.5)), lane + mid0.h / 2), rot)
      if (corner) {
        put('barCorner', corner, at(lx(cw / 2), frontY - corner.h / 2), rot, { flip: sx < 0 })
        put('barCorner', corner, at(lx(total - cw / 2), frontY - corner.h / 2), rot, { flip: sx > 0 })
      }
      // за стойкой вдоль стены — полки и шкафы вплотную
      let s = cell * 0.1
      while (s < total - cell * 0.3) {
        const role: Role = P.has('shelf') && (rnd() < 0.6 || !P.has('cabinet')) ? 'shelf' : 'cabinet'
        const it = P.pick(role)
        if (!it || s + it.w > total + cell * 0.1) break
        put(role, it, at(lx(s + it.w / 2), 2 + it.h / 2), rot)
        s += it.w + cell * 0.04
      }
      // в проходе за стойкой — бочки на боку (краны) и ящик у краёв
      for (const end of [0, 1]) {
        const it = P.pick('barrel', (x) => /side|keg|tap/.test(x.title) && !/giant|large/.test(x.title)) ?? P.pick('crate')
        if (!it || lane < Math.min(it.w, it.h) * 1.15) continue
        const deep = lane < it.h * 1.15
        const w = deep ? it.h : it.w
        const t = end === 0 ? cw + w / 2 + cell * 0.05 : total - cw - w / 2 - cell * 0.05
        put(kit.barrel?.includes(it) ? 'barrel' : 'crate', it, at(lx(t), lane - (deep ? it.w : it.h) / 2 - 1), rot + (deep ? 90 : 0))
      }
      // на стойке — кружки, бутылки, кувшин: примерно по штуке на клетку
      const nOn = Math.round((n * mid0.w) / cell) + 1 + Math.floor(rnd() * 3)
      for (let i = 0; i < nOn; i++) {
        const role: Role = rnd() < 0.6 ? 'drink' : 'bottle'
        const it = P.pick(role) ?? P.pick('drink')
        if (!it) break
        const t = cw + mid0.w * (0.25 + rnd() * (n - 0.5))
        put(role, it, at(lx(t), lane + mid0.h * (0.25 + rnd() * 0.5)), rnd() * 360)
      }
      // табуреты у стойки, лицом к ней
      const seat = (P.has('stool') ? 'stool' : 'chair') as Role
      const stoolStep = cell * 0.95
      const nStools = Math.max(1, Math.floor((n * mid0.w) / stoolStep))
      const pad0 = cw + (n * mid0.w - nStools * stoolStep) / 2
      for (let i = 0; i < nStools; i++) {
        const it = P.pick(seat)
        if (!it) break
        const p = at(lx(pad0 + stoolStep * (i + 0.5) + (rnd() - 0.5) * cell * 0.15), frontY + it.h / 2 + cell * 0.12)
        const knocked = rnd() < 0.1
        const r = facing(mul(e.n, -1)) + (knocked ? (rnd() < 0.5 ? -1 : 1) * (70 + rnd() * 40) : (rnd() - 0.5) * 14)
        const b = box(p, it, r)
        if (!occ.within(b, 0.6)) continue
        occ.mark(b)
        put(seat, it, p, r)
      }
      // перед табуретами — проход; в тесном зале его нет: столы и так держатся от табуретов на шаг
      if (!tight) occ.mark({ ...at(lx(total / 2), frontY + cell * 0.6), w: total, h: cell * 1.0, rot }, 0, 1)
      break
    }
  }
  return barEdge
}

/** Камин на свободной стене (лучше напротив стойки): ковёр, кресла к огню, дрова, светильники по бокам. */
export function placeFireplace(t: Tavern, others: Edge[]) {
  const { kit, rnd, cell, occ, P, put, flame, box, wallPt, floorUsed, hungUsed, claim, atWall, hang, rugFor, findWall } = t
  const fire = P.pick('fireplace', (x) => /\blit\b|lit$|burning|горящ|зажж/.test(x.title) && !/unlit/.test(x.title))
  if (fire) {
    const w = findWall(fire.w + cell * 1.4, others)
    const f = w && atWall('fireplace', fire, w.e, w.s, { gap: 1, pad: cell * 0.15 })
    if (w && f) {
      f.light = { flame: true, bright: 10, dim: 20 }
      claim(floorUsed, w.e, w.s - fire.w / 2 - cell * 0.7, w.s + fire.w / 2 + cell * 0.7)
      claim(hungUsed, w.e, w.s - fire.w / 2, w.s + fire.w / 2)
      // по бокам камина — настенные светильники
      const wl = P.pick('wallLight')
      if (wl) for (const side of [-1, 1]) hang('wallLight', wl, w.e, w.s + side * (fire.w / 2 + cell * 0.45), 1, flame)
      // корзина или ящик сбоку — дрова
      const wood = P.pick('basket') ?? P.pick('crate')
      if (wood) {
        const side = rnd() < 0.5 ? -1 : 1
        const p = wallPt(w.e, w.s + side * (fire.w / 2 + wood.w / 2 + cell * 0.1), 2 + wood.h / 2)
        const b = box(p, wood, facing(w.e.n) + (rnd() - 0.5) * 30)
        if (occ.fits(b, 0, 0.7)) {
          occ.mark(b)
          put(kit.basket?.includes(wood) ? 'basket' : 'crate', wood, p, b.rot)
        }
      }
      const rf = rugFor(fire.w + cell, cell * 1.8)
      const front = wallPt(w.e, w.s, fire.h + cell * 0.25)
      // ковёр с креслами не налезает на стойку и прочее: не влез — поменьше
      const fit = rf
        ? [1, 0.8, 0.65]
            .map((f) => ({ ...rf, k: rf.k * f, L: rf.L * f, D: rf.D * f }))
            .find((r) => {
              const b = box(add(front, mul(w.e.n, r.D / 2)), r.rug, facing(w.e.n) + (r.turn ? 90 : 0), r.k)
              return occ.within(b, 0.9) && occ.fits(b, 0, 0.9, true)
            })
        : null
      if (fit) {
        const rf = fit
        const { rug, k } = rf
        const p = add(front, mul(w.e.n, rf.D / 2))
        const rr = facing(w.e.n) + (rf.turn ? 90 : 0)
        const b = box(p, rug, rr, k)
        {
          put('rug', rug, p, rr, { scale: k })
          occ.mark(b, cell * 0.1)
          for (const side of [-1, 1]) {
            const role: Role = P.has('armchair') ? 'armchair' : 'chair'
            const ch = P.pick(role)
            if (!ch) break
            const X = { x: w.e.n.y, y: -w.e.n.x }
            const q = add(p, add(mul(X, side * (rf.L / 2 - ch.w * 0.3)), mul(w.e.n, cell * 0.1)))
            const look = sub(add(front, mul(w.e.n, -fire.h / 2)), q)
            put(role, ch, q, facing(mul(look, 1 / (len(look) || 1))) + (rnd() - 0.5) * 10)
          }
          // кружка или бутылка на полу у кресла
          const cup = P.pick('drink')
          if (cup && rnd() < 0.6) put('drink', cup, add(p, mul(w.e.n, rf.D / 3)), rnd() * 360)
        }
      }
    }
  }
}

/** Сцена: помост (или ковёр), инструмент со стулом, свечи по краям, знамёна по бокам и над ней. */
export function placeStage(t: Tavern, others: Edge[]) {
  const { kit, rnd, cell, occ, P, put, flame, wallPt, floorUsed, claim, hang, fitW, rugFor, findWall } = t
  const stageW = cell * 4
  const stageD = cell * 2.2
  const sw = findWall(stageW + cell * 0.6, others)
  if (sw) {
    const e = sw.e
    const at = wallFrame(wallPt(e, sw.s, 0), e.n)
    const rot = facing(e.n)
    const area: Box = { ...at(0, stageD / 2 + 2), w: stageW, h: stageD, rot }
    if (occ.fits(area, 0, 0.95)) {
      const deck = P.pick('stage')
      if (deck) {
        const k = Math.min(3, Math.max(0.5, stageW / deck.w))
        put('stage', deck, at(0, 2 + (deck.h * k) / 2), rot, { scale: k })
      } else {
        // помоста в паках нет — сцену обозначает ковёр во всю её ширину
        const rf = rugFor(stageW, stageD)
        if (rf) put('rug', rf.rug, at(0, 2 + rf.D / 2), rot + (rf.turn ? 90 : 0), { scale: rf.k })
      }
      occ.mark(area, cell * 0.25)
      claim(floorUsed, e, sw.s - stageW / 2, sw.s + stageW / 2)
      const ins = P.pick('instrument', (x) => /piano|пианино|рояль|organ|орган/.test(x.title))
      if (ins) {
        const k = Math.min(1, (stageW * 0.5) / ins.w)
        const off = (rnd() - 0.5) * (stageW - ins.w * k) * 0.6
        put('instrument', ins, at(off, 2 + (ins.h * k) / 2), rot, { scale: k })
        const st = P.pick('stool') ?? P.pick('chair')
        if (st) put(kit.stool?.includes(st) ? 'stool' : 'chair', st, at(off, 2 + ins.h * k + st.h / 2 + cell * 0.05), facing(mul(e.n, -1)))
        // второй инструмент (лютня, лира) — на краю сцены
        const small = P.pick('instrument', (x) => x !== ins && Math.max(x.w, x.h) < cell)
        if (small && small !== ins && rnd() < 0.7)
          put('instrument', small, at(-off * 0.3 + (stageW / 4) * (off > 0 ? -1 : 1), stageD * 0.6), rot + (rnd() - 0.5) * 60)
      }
      for (const side of [-1, 1]) {
        const cd = P.pick('candelabra') ?? P.pick('candle')
        if (!cd) break
        put(kit.candelabra?.includes(cd) ? 'candelabra' : 'candle', cd, at((side * (stageW - cell * 0.6)) / 2, stageD - cell * 0.35), 0, { light: flame })
      }
      const ban = P.pick('banner')
      if (ban) {
        const k = fitW(ban, cell * 1.4)
        for (const side of [-1, 1]) hang('banner', ban, e, sw.s + side * (stageW / 2 + (ban.w * k) / 2 + cell * 0.1), k)
        // над сценой — третье, по центру (висит над инструментом выше всех)
        const top = P.pick('banner', (x) => x !== ban) ?? ban
        hang('banner', top, e, sw.s, fitW(top, stageW * 0.5))
      }
    }
  }
}
