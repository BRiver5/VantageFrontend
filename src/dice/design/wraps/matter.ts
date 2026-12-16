/**
 * Вещества и материалы: перья, мраморные прожилки, кровь, пузыри зелья, блуждающие огоньки.
 */
import { noise1, rng } from '../geom'
import { dot, add, sub, mul, norm, basis, at, randDir, spread, Turtle, item, ringAt, type V3, type Ring, type Item } from './sphere'

/* ---------- перья ---------- */
/**
 * Перья феникса: изогнутый стержень и бородки, к кончику бородки длиннее и рвутся языками пламени.
 */
export function feathers(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  for (const p of spread(rand, 2 + density * 2)) {
    const t = new Turtle(p, randDir(rand))
    const len = 0.8 + rand() * 0.5
    const ds = 0.012
    const steps = Math.ceil(len / ds)
    const bend = (rand() < 0.5 ? -1 : 1) * (0.006 + rand() * 0.006)
    const shaft: V3[] = []
    const sw: number[] = []
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      shaft.push(t.p)
      sw.push(0.006 * u * (1 - f * 0.8))
      // бородки с двух сторон, наклонены к кончику
      if (i > 2 && i % 2 === 0) {
        const vane = 0.06 + 0.12 * Math.sin(Math.PI * Math.min(1, f * 1.1)) ** 0.7 + (f > 0.75 ? (f - 0.75) * 0.5 : 0)
        for (const side of [1, -1]) {
          if (rand() < 0.06) continue // разрыв опахала
          const back = side * (0.55 + rand() * 0.15)
          const d1 = norm(add(mul(t.h, Math.cos(back)), mul(t.side(), Math.sin(back))))
          const d2 = norm(add(mul(t.h, Math.cos(back * 0.6)), mul(t.side(), Math.sin(back * 0.6))))
          const l = vane * (0.85 + rand() * 0.3)
          const a = t.p
          const b = norm(add(a, mul(d1, l * 0.5)))
          const c = norm(add(b, mul(d2, l * 0.5)))
          out.push(item([{ pts: [a, b, c], w: [0.0055 * u, 0.0045 * u, 0.0012 * u] }], []))
        }
      }
      t.turn(bend)
      t.step(ds)
    }
    for (let i = 0; i < shaft.length - 1; i += 20) out.push(item([{ pts: shaft.slice(i, i + 21), w: sw.slice(i, i + 21) }], []))
  }
  return out
}

/* ---------- мрамор ---------- */
/**
 * Прожилки мрамора: длинные плавно блуждающие жилы через весь кубик — то толще, то тоньше,
 * с ответвлениями, и между ними тонкие волосяные трещинки. Камень — цвет корпуса, жилы — краска слоя
 * (два слоя: широкий бледный под узким ярким — жила с ореолом).
 */
export function marble(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const nz = noise1(seed ^ 0x5a5a)
  const nw = noise1(seed ^ 0x1f1f)
  const out: Item[] = []
  let tick = 0
  const vein = (t: Turtle, len: number, w0: number, depth: number, bend: number) => {
    const ds = 0.01
    const steps = Math.ceil(len / ds)
    const pts: V3[] = []
    const w: number[] = []
    const from = tick
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      pts.push(t.p)
      // толщина «дышит» вдоль жилы и сходит на нет к концам
      w.push(w0 * (0.25 + 0.75 * nw((tick - from) * 0.05 + (seed % 97))) * Math.sin(Math.PI * Math.min(1, f * 1.05 + 0.02)) ** 0.5)
      t.turn((nz(tick++ * 0.035) - 0.5) * bend)
      t.step(ds)
      if (depth > 0 && i > 8 && i < steps - 8 && rand() < 0.014) {
        const b = t.clone()
        b.turn((rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.5))
        vein(b, len * (0.2 + rand() * 0.3), w0 * 0.55, depth - 1, bend * 1.5)
      }
    }
    for (let i = 0; i < pts.length - 1; i += 30) out.push(item([{ pts: pts.slice(i, i + 31), w: w.slice(i, i + 31) }], []))
  }
  for (const start of spread(rand, 2 + density)) vein(new Turtle(start, randDir(rand)), 1.8 + rand() * 1.4, 0.011 * u, 2, 0.05)
  for (const start of spread(rand, 3 + density * 2)) vein(new Turtle(start, randDir(rand)), 0.5 + rand() * 0.7, 0.0028 * u, 0, 0.09)
  return out
}

/* ---------- кровь ---------- */
/**
 * Брызги крови: рваная клякса, капли-спутники вокруг и потёки — все стекают к одному «низу» (полюс по seed).
 */
export function blood(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  const down = randDir(rand)
  const k = Math.sqrt(u)
  for (const p of spread(rand, 3 + density * 2)) {
    const r = (0.1 + rand() * 0.08) * k
    const [e1, e2] = basis(p)
    // клякса: круг с неровными «лепестками»-выплесками
    const lobes = 5 + Math.floor(rand() * 4)
    const ph = rand() * Math.PI * 2
    const jag = Array.from({ length: lobes }, () => 0.15 + rand() * 0.45)
    out.push(
      item(
        [],
        [
          ringAt(
            p,
            e1,
            (phi) => {
              const f = (((phi + ph) / (Math.PI * 2)) * lobes) % lobes
              const i = Math.floor(f)
              const t = f - i
              const bump = jag[i] * Math.sin(Math.PI * t) ** 6
              return r * (0.8 + bump + 0.06 * Math.sin(phi * 11 + ph))
            },
            1,
            96,
          ),
        ],
      ),
    )
    // капли-спутники: мелкие точки на продолжении выплесков
    const drops: Ring[] = []
    for (let i = 0; i < 4 + density * 2; i++) {
      const a = rand() * Math.PI * 2
      const dist = r * (1.25 + rand() * 1.1)
      const q = at(p, e1, e2, Math.cos(a) * dist, Math.sin(a) * dist)
      const dr = r * (0.05 + rand() ** 2 * 0.16)
      drops.push(ringAt(q, e1, () => dr, 1, 12))
    }
    out.push(item([], drops))
    // потёки вниз: сужаются к середине и набухают каплей на конце
    const runs = Math.floor(rand() * 1.8)
    for (let j = 0; j < runs; j++) {
      const t = new Turtle(p, down)
      t.turn((rand() - 0.5) * 1.1)
      t.step(r * 0.55)
      const len = r * (0.9 + rand() * 1.3)
      const ds = 0.008
      const steps = Math.max(3, Math.ceil(len / ds))
      const w0 = r * (0.22 + rand() * 0.1)
      const pts: V3[] = []
      const w: number[] = []
      for (let i = 0; i <= steps; i++) {
        const f = i / steps
        pts.push(t.p)
        w.push(w0 * (1 - 0.45 * Math.sin(Math.PI * Math.min(1, f * 1.1))))
        const fall = sub(down, mul(t.p, dot(down, t.p)))
        t.turn(Math.atan2(dot(fall, t.side()), dot(fall, t.h)) * 0.15)
        t.step(ds)
      }
      out.push(item([{ pts, w }], [ringAt(t.p, t.h, () => w0 * 1.5, 1, 14)]))
    }
  }
  return out
}

/* ---------- пузыри ---------- */
/** Пузыри зелья: кольца разного размера с бликом-серпом, крупные реже; мелкая взвесь точками */
export function bubbles(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  const k = Math.sqrt(u)
  for (const p of spread(rand, 14 + density * 10)) {
    const r = (0.025 + rand() ** 2.2 * 0.09) * k
    const [e1, e2] = basis(p)
    const wall = Math.max(0.12, Math.min(0.24, 0.006 / r))
    const rings: Ring[] = [ringAt(p, e1, () => r, 1, 36), ringAt(p, e1, () => r * (1 - wall), -1, 36)]
    // блик: серп у верхнего левого края пузыря
    const hq = at(p, e1, e2, -r * 0.38, r * 0.38)
    rings.push(ringAt(hq, e1, () => r * 0.2, 1, 14))
    out.push(item([], rings))
  }
  for (const p of spread(rand, 20 + density * 12)) {
    const dr = (0.004 + rand() * 0.007) * k
    out.push(item([], [ringAt(p, basis(p)[0], () => dr, 1, 8)]))
  }
  return out
}

/* ---------- блуждающие огоньки ---------- */
/** Души-огоньки: круглая голова и длинный хвост, который тает и закручивается, как дымок */
export function wisps(seed: number, density: number, u: number): Item[] {
  const rand = rng(seed)
  const nz = noise1(seed ^ 0x6b6b)
  const out: Item[] = []
  const k = Math.sqrt(u)
  let tick = 0
  for (const p of spread(rand, 4 + density * 3)) {
    const r = (0.04 + rand() * 0.035) * k
    const t = new Turtle(p, randDir(rand))
    const len = r * (5 + rand() * 4)
    const ds = 0.008
    const steps = Math.ceil(len / ds)
    const dir = rand() < 0.5 ? -1 : 1
    const pts: V3[] = []
    const w: number[] = []
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      pts.push(t.p)
      w.push(r * (1 - f) ** 1.3 * (0.95 + 0.1 * Math.sin(f * 14)))
      // к концу хвост закручивается
      t.turn((nz(tick++ * 0.06) - 0.5) * 0.1 + dir * f ** 2 * 0.22)
      t.step(ds)
    }
    for (let i = 0; i < pts.length - 1; i += 30) out.push(item([{ pts: pts.slice(i, i + 31), w: w.slice(i, i + 31) }], []))
    out.push(item([], [ringAt(p, basis(p)[0], () => r * 1.05, 1, 24)]))
  }
  return out
}
