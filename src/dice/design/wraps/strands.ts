/**
 * Узоры-обёртки из длинных линий: нотный стан, дым, щупальца, цепь.
 */
import { noise1, rng } from '../geom'
import {
  dot,
  add,
  mul,
  cross,
  norm,
  randDir,
  spread,
  Turtle,
  item,
  ringAt,
  ellipse,
  stadium,
  band,
  tangentAt,
  offsetLine,
  type V3,
  type Ring,
  type Item,
} from './sphere'

/* ---------- нотный стан ---------- */
export function staff(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  const gap = 0.026 * u
  const lw = 0.0032 * u
  for (let s = 0; s < density; s++) {
    const path = band(rand, 0.32 + rand() * 0.15, 2 + Math.floor(rand() * 2), 0.015)
    // пять линеек — отдельными кусками, чтобы отсечение работало по частям
    const chunk = 24
    for (let j = -2; j <= 2; j++) {
      const line = offsetLine(path, j * gap)
      for (let i = 0; i < line.length - 1; i += chunk) {
        const pts = line.slice(i, i + chunk + 1)
        out.push(item([{ pts, w: pts.map(() => lw) }], []))
      }
    }
    // ноты
    let i = 6
    let inBar = 0
    while (i < path.length - 8) {
      const beam = rand() < 0.35
      const group = beam ? 2 : 1
      const heads: { p: V3; up: boolean; stemEnd: V3 }[] = []
      const pitch0 = Math.floor(rand() * 7) - 3
      for (let g = 0; g < group; g++) {
        const k = i + g * 5
        if (k >= path.length - 1) break
        const h = tangentAt(path, k)
        const bn = norm(cross(path[k], h))
        const pitch = beam ? pitch0 + g * (rand() < 0.5 ? 1 : -1) : Math.floor(rand() * 9) - 4
        const p = norm(add(path[k], mul(bn, (pitch * gap) / 2)))
        const up = beam ? pitch0 <= 0 : pitch <= 0
        const hollow = !beam && rand() < 0.3
        // головка наклонена, как в нотах
        const tilt = norm(add(mul(h, Math.cos(0.45)), mul(bn, Math.sin(0.45))))
        const rings: Ring[] = [ellipse(p, tilt, gap * 0.62, gap * 0.42)]
        if (hollow) rings.push(ellipse(p, tilt, gap * 0.42, gap * 0.2, -1))
        const sx = up ? gap * 0.56 : -gap * 0.56
        const base = norm(add(p, mul(h, sx)))
        const stemEnd = norm(add(base, mul(bn, (up ? 1 : -1) * gap * 3.3)))
        const stem = [base, norm(add(base, mul(bn, (up ? 1 : -1) * gap * 1.6))), stemEnd]
        heads.push({ p, up, stemEnd })
        out.push(item([{ pts: stem, w: stem.map(() => lw * 1.1) }], rings))
        // флажок у одиночной восьмой
        if (!beam && !hollow && rand() < 0.35) {
          const dirDown = up ? -1 : 1
          const flag = [
            stemEnd,
            norm(add(add(stemEnd, mul(h, gap * 0.7)), mul(bn, dirDown * gap * 0.9))),
            norm(add(add(stemEnd, mul(h, gap * 0.6)), mul(bn, dirDown * gap * 1.8))),
          ]
          out.push(item([{ pts: flag, w: [lw * 2.2, lw * 1.6, lw * 0.6] }], []))
        }
      }
      if (beam && heads.length === 2) {
        const [a, b] = heads
        const pts = [a.stemEnd, norm(add(a.stemEnd, b.stemEnd)), b.stemEnd]
        out.push(item([{ pts, w: pts.map(() => lw * 2.4) }], []))
      }
      i += group * 5 + 8 + Math.floor(rand() * 6)
      // тактовая черта
      if (++inBar >= 3 && i < path.length - 4) {
        inBar = 0
        const h = tangentAt(path, i)
        const bn = norm(cross(path[i], h))
        const pts = [norm(add(path[i], mul(bn, -2 * gap))), path[i], norm(add(path[i], mul(bn, 2 * gap)))]
        out.push(item([{ pts, w: pts.map(() => lw) }], []))
        i += 5
      }
    }
  }
  return out
}

/* ---------- дым ---------- */
export function smoke(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const nz = noise1(seed ^ 0x3c3c)
  const out: Item[] = []
  let tick = 0
  for (const start of spread(rand, 3 + density * 2)) {
    const t = new Turtle(start, randDir(rand))
    const len = 0.9 + rand() * 0.9
    const ds = 0.012
    const steps = Math.ceil(len / ds)
    const curlFrom = 0.62 + rand() * 0.15
    const dirTurn = rand() < 0.5 ? -1 : 1
    const center: V3[] = []
    const sides: V3[] = []
    let step = ds
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      center.push(t.p)
      sides.push(t.side())
      // ближе к концу струйка закручивается в завиток
      const curl = f > curlFrom ? ((f - curlFrom) / (1 - curlFrom)) ** 1.4 : 0
      t.turn((nz(tick++ * 0.05) - 0.5) * 0.12 + dirTurn * curl * 0.3)
      if (curl > 0) step = ds * (1 - curl * 0.55)
      t.step(step)
    }
    // 2–3 пряди: расходятся и сходятся, тоньше к концам
    const strands = 2 + Math.floor(rand() * 2)
    for (let k = 0; k < strands; k++) {
      const ph = rand() * Math.PI * 2
      const pts = center.map((p, i) => {
        const f = i / steps
        const off = (k - (strands - 1) / 2) * 0.022 * u * Math.sin(f * Math.PI * 2.2 + ph) * (1 - f * 0.7)
        return norm(add(p, mul(sides[i], off)))
      })
      const w = pts.map((_, i) => {
        const f = i / steps
        return 0.014 * u * Math.sin(Math.PI * Math.min(1, f * 1.05 + 0.02)) ** 0.6 * (0.6 + 0.4 * Math.sin(f * 9 + ph))
      })
      // на куски — длинная струйка через полкубика иначе отсекается целиком
      for (let i = 0; i < pts.length - 1; i += 30) out.push(item([{ pts: pts.slice(i, i + 31), w: w.slice(i, i + 31) }], []))
    }
  }
  return out
}

/* ---------- щупальца ---------- */
export function tentacles(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const nz = noise1(seed ^ 0x7e7e)
  const out: Item[] = []
  let tick = 0
  for (const start of spread(rand, 2 + density)) {
    const t = new Turtle(start, randDir(rand))
    const len = 1.4 + rand() * 0.8
    const ds = 0.01
    const steps = Math.ceil(len / ds)
    const curlFrom = 0.55 + rand() * 0.15
    const dirTurn = rand() < 0.5 ? -1 : 1
    const w0 = 0.055 * u
    let step = ds
    let piece: { pts: V3[]; w: number[]; rings: Ring[] } = { pts: [], w: [], rings: [] }
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      const w = w0 * (1 - f) ** 0.85 + 0.002 * u
      piece.pts.push(t.p)
      piece.w.push(w)
      // присоски — вдоль внутренней стороны изгиба
      if (i % 7 === 3 && f < 0.92) {
        const q = norm(add(t.p, mul(t.side(), dirTurn * w * 0.45)))
        const r = w * 0.33
        piece.rings.push(
          ringAt(q, t.h, () => r, -1, 14),
          ringAt(q, t.h, () => r * 0.45, 1, 10),
        )
      }
      // кусок — отдельный элемент: отсечение по граням работает по частям
      if (piece.pts.length > 24) {
        out.push(item([{ pts: piece.pts, w: piece.w }], piece.rings))
        piece = { pts: [t.p], w: [w], rings: [] }
      }
      const curl = f > curlFrom ? ((f - curlFrom) / (1 - curlFrom)) ** 1.3 : 0
      t.turn((nz(tick++ * 0.04) - 0.5) * 0.08 + dirTurn * curl * 0.28)
      step = ds * (1 - curl * 0.6)
      t.step(step)
    }
    if (piece.pts.length > 1) out.push(item([{ pts: piece.pts, w: piece.w }], piece.rings))
  }
  return out
}

/* ---------- цепь ---------- */
export function chain(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  const L = 0.085 * u
  for (let s = 0; s < density; s++) {
    const path = band(rand, 0.25 + rand() * 0.2, 2, 0.004)
    // равный шаг звеньев по длине ленты
    let acc = 0
    let k = 0
    for (let i = 1; i < path.length; i++) {
      acc += Math.acos(Math.min(1, dot(path[i - 1], path[i])))
      if (acc < L) continue
      acc = 0
      const p = path[i]
      const h = tangentAt(path, i)
      if (k++ % 2 === 0) out.push(item([], [stadium(p, h, L * 0.68, L * 0.34), stadium(p, h, L * 0.46, L * 0.13, -1)]))
      else out.push(item([], [stadium(p, h, L * 0.74, L * 0.12)]))
    }
  }
  return out
}
