/**
 * Узоры, привязанные к старшей грани кубика (top): око бездны с щупальцами, храмовый фриз, пламя.
 * Без старшей грани (образец в списке узоров) центр и ось берутся случайно по seed.
 */
import { noise1, rng } from '../geom'
import { dot, add, sub, mul, cross, norm, basis, at, randDir, spread, Turtle, item, ringAt, type V3, type WrapAnchor, type Ring, type Item } from './sphere'

/* ---------- око бездны ---------- */
/**
 * Щупальца, расходящиеся из одной точки, и глаз в этой точке (как спрут, глядящий из глубины).
 * Три слоя с одним seed и одной толщиной ложатся друг на друга:
 *  'body'  — ступица и щупальца, присоски — кольца-вырезы (сквозь них светится корпус);
 *  'hatch' — тонкие продольные штрихи по щупальцам, как на гравюре;
 *  'eye'   — глаз: белок миндалиной, радужка темнее (умножение), зрачок-щель — вырез до ступицы.
 */
export function kraken(seed: number, density: number, u: number, part: 'body' | 'hatch' | 'eye', top?: WrapAnchor): Item[] {
  const rand = rng(seed)
  const nz = noise1(seed ^ 0x4d4d)
  const out: Item[] = []
  let tick = 0
  // со старшей гранью: один глаз ровно в её центре, по размеру грани, щупальца — через весь кубик
  const anchored = !!top
  const hubFree = 0.15 * u
  // со старшей гранью навстречу из глубины тянутся щупальца с обратной стороны — без глаза
  const sites = top ? [top.n, mul(top.n, -1)] : spread(rand, density)
  let site = -1
  for (const c of sites) {
    site++
    const back = anchored && site === 1
    const [e1, e2] = basis(c)
    const spin = rand() * 6.28
    // глаз лежит вдоль горизонтали старшей грани — вровень с числом
    const look = top ? norm(sub(top.r, mul(c, dot(top.r, c)))) : norm(add(mul(e1, Math.cos(spin)), mul(e2, Math.sin(spin))))
    const hub = top ? top.ang * (back ? 0.2 : 0.6) : hubFree
    if (part === 'body' && !back) out.push(item([], [ringAt(c, look, () => hub * 1.05, 1, 40)]))
    if (part === 'eye' && !back) {
      // оси глаза в касательной плоскости: x — вдоль разреза, y — поперёк
      const ey = cross(c, look)
      const P = (x: number, y: number) => at(c, look, ey, x, y)
      const A = hub * 1.25
      const B = hub * 0.6
      const ring = (f: (t: number) => [number, number], n: number, sign: 1 | -1 = 1): Ring => ({
        pts: Array.from({ length: n }, (_, i) => P(...f((i / n) * Math.PI * 2))),
        sign,
      })
      // миндалина: острые уголки, веки — степенные дуги
      const almond = ring((t) => {
        const x = Math.cos(t)
        return [x * A, Math.sign(Math.sin(t)) * B * (1 - x * x) ** 0.8]
      }, 72)
      const circle = (r: number, sign: 1 | -1 = 1) => ring((t) => [Math.cos(t) * r, Math.sin(t) * r], 40, sign)
      // зрачок — вертикальная щель
      // на старшей грани с числом зрачок круглый — в нём стоит число; иначе — щель
      const slit = (sign: 1 | -1) =>
        anchored && !top?.blank
          ? ring((t) => [Math.cos(t) * B * 0.5, Math.sin(t) * B * 0.5], 30, sign)
          : ring((t) => [Math.cos(t) * B * 0.16, Math.sin(t) * B * 0.78], 30, sign)
      out.push(item([], [almond, slit(-1)]))
      // радужка темнее белка, по краю — ещё более тёмный ободок
      out.push(item([], [circle(B * 0.82), slit(-1)], true))
      out.push(item([], [circle(B * 0.82), circle(B * 0.66, -1)], true))
      // блик
      out.push(item([], [ring((t) => [B * 0.3 + Math.cos(t) * B * 0.1, B * 0.3 + Math.sin(t) * B * 0.1], 14)]))
      continue
    }
    if (part === 'eye') continue
    const n = back ? 6 : anchored ? 12 : 8
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + (rand() - 0.5) * 0.4
      const dir = norm(add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a))))
      const t = new Turtle(norm(add(c, mul(dir, hub * 0.6))), dir)
      const len = back ? 1.0 + rand() * 0.5 : anchored ? 2.1 + rand() * 0.8 : (0.8 + rand() * 0.7) * (0.55 + 0.45 * u)
      const ds = 0.01
      const steps = Math.ceil(len / ds)
      const curlFrom = anchored ? 0.7 + rand() * 0.15 : 0.45 + rand() * 0.2
      const dirTurn = k % 2 ? 1 : -1
      const w0 = (0.05 + rand() * 0.015) * u * (back ? 0.55 : anchored ? 0.9 : 1)
      let pts: V3[] = []
      let ws: number[] = []
      let rings: Ring[] = []
      const strands: V3[][] = [[], []]
      const flush = () => {
        if (part === 'body' && pts.length > 1) out.push(item([{ pts, w: ws }], rings))
        pts = pts.slice(-1)
        ws = ws.slice(-1)
        rings = []
      }
      for (let i = 0; i <= steps; i++) {
        const f = i / steps
        const w = w0 * (1 - f) ** 0.75 + 0.0015 * u
        pts.push(t.p)
        ws.push(w)
        // присоски по внутренней стороне изгиба: светлые кольца
        if (part === 'body' && i % 6 === 3 && f > 0.06 && f < 0.93) {
          const q = norm(add(t.p, mul(t.side(), dirTurn * w * 0.5)))
          const r = w * 0.34
          rings.push(
            ringAt(q, t.h, () => r, -1, 14),
            ringAt(q, t.h, () => r * 0.55, 1, 12),
          )
        }
        if (part === 'hatch' && f < 0.85) {
          // две пряди штриховки по внешней стороне, сходятся к кончику
          strands[0].push(norm(add(t.p, mul(t.side(), -dirTurn * w * 0.55))))
          strands[1].push(norm(add(t.p, mul(t.side(), -dirTurn * w * 0.2))))
        }
        if (pts.length > 24) flush()
        const curl = f > curlFrom ? ((f - curlFrom) / (1 - curlFrom)) ** 1.3 : 0
        t.turn((nz(tick++ * 0.04) - 0.5) * (anchored ? 0.05 : 0.1) + dirTurn * curl * 0.3)
        t.step(ds * (1 - curl * 0.6))
      }
      flush()
      if (part === 'hatch')
        for (const st of strands)
          for (let i = 0; i < st.length - 1; i += 24) {
            const seg = st.slice(i, i + 25)
            out.push(item([{ pts: seg, w: seg.map(() => 0.0022 * u) }], []))
          }
    }
  }
  return out
}

/* ---------- храмовый фриз ---------- */
/**
 * Пояс как на стене буддийского храма: красная лента, по краям чёрные полосы с белыми бусинами,
 * на ленте жёлтые солнца. Со старшей гранью пояс идёт по «экватору» вокруг неё — крит остаётся
 * чистым; без неё — вокруг случайной оси (по seed). Части — отдельные слои одного seed и толщины.
 */
export function frieze(seed: number, u: number, part: 'band' | 'trim' | 'pearls' | 'suns', top?: WrapAnchor): Item[] {
  const rand = rng(seed)
  const axis = top ? top.n : randDir(rand)
  const [b, c] = basis(axis)
  const W = 0.1 * u
  const T = 0.032 * u
  // точка пояса: долгота t, широта lat (радианы от экватора, к старшей грани — плюс)
  const P = (t: number, lat: number): V3 => norm(add(mul(add(mul(b, Math.cos(t)), mul(c, Math.sin(t))), Math.cos(lat)), mul(axis, Math.sin(lat))))
  const N = 360
  const out: Item[] = []
  // полоса между широтами lo..hi кусками по 6 шагов
  const strip = (lo: number, hi: number) => {
    for (let i = 0; i < N; i += 6) {
      const ts = Array.from({ length: 7 }, (_, k) => ((i + k) / N) * Math.PI * 2)
      out.push(item([], [{ pts: [...ts.map((t) => P(t, lo)), ...ts.reverse().map((t) => P(t, hi))], sign: 1 }]))
    }
  }
  if (part === 'band') strip(-W, W)
  if (part === 'trim') {
    strip(W, W + T)
    strip(-W - T, -W)
  }
  if (part === 'pearls') {
    const step = (T * 1.25) / 1
    const n = Math.round((Math.PI * 2) / step)
    for (const lat of [W + T / 2, -W - T / 2])
      for (let i = 0; i < n; i++) {
        const p = P((i / n) * Math.PI * 2, lat)
        out.push(item([], [ringAt(p, axis, () => T * 0.3, 1, 12)]))
      }
  }
  if (part === 'suns') {
    const n = 9
    const t0 = rand() * Math.PI * 2
    for (let i = 0; i < n; i++) {
      const p = P(t0 + (i / n) * Math.PI * 2, 0)
      out.push(item([], [ringAt(p, axis, () => W * 0.62, 1, 32)]))
    }
  }
  return out
}

/* ---------- пламя ---------- */
/**
 * Огонь по всему кубику: языки поднимаются к старшей грани (без неё — к полюсу из seed),
 * извиваются всё сильнее к кончику, отпускают отростки.
 * Раскладка и форма пути зависят только от seed и плотности; width задаёт толщину и длину
 * (длина ~ √толщины). Слои одного seed ложатся друг в друга, как настоящее пламя:
 * широкий тёмно-красный — самый длинный, жёлтая сердцевина — узкая и короткая, у основания.
 */
export function flames(seed: number, density: number, u: number, top?: WrapAnchor): Item[] {
  const rand = rng(seed)
  const out: Item[] = []
  const pole = top ? top.n : randDir(rand)
  // на старшей грани — эмблема: языки только лижут её края
  const stopAt = top ? Math.cos(top.ang * 0.8) : 2
  const lenK = Math.min(1.25, Math.sqrt(u / 2.4))
  const ds = 0.008
  const tongue = (tr: () => number, t: Turtle, len: number, w0: number, depth: number) => {
    // все случайные числа — заранее: у слоёв разной длины путь совпадает
    const ph = tr() * Math.PI * 2
    const freq = 0.16 + tr() * 0.1
    const amp = 0.05 + tr() * 0.05
    const fork = depth === 0 && tr() < 0.7 ? 0.2 + tr() * 0.3 : -1
    const forkSide = tr() < 0.5 ? -1 : 1
    const forkTurn = 0.35 + tr() * 0.25
    const forkLen = 0.35 + tr() * 0.3
    const forkSeed = Math.floor(tr() * 1e9)
    const steps = Math.max(2, Math.ceil((len * lenK) / ds))
    let pts: V3[] = [t.p]
    let ws: number[] = [w0 * u * 0.45]
    for (let i = 1; i <= steps; i++) {
      const f = i / steps
      const s = (i * ds) / len
      const up = sub(pole, mul(t.p, dot(pole, t.p)))
      const err = Math.atan2(dot(up, t.side()), dot(up, t.h))
      t.turn(err * 0.06 + Math.sin(i * freq + ph) * amp * (0.25 + s))
      t.step(ds)
      if (dot(t.p, pole) > stopAt) break
      pts.push(t.p)
      ws.push(w0 * u * (0.45 + 0.55 * Math.min(1, f * 4)) * (1 - f) ** 1.1)
      if (fork > 0 && i === Math.round((fork * len) / ds)) {
        const c = t.clone()
        c.turn(forkSide * forkTurn)
        tongue(rng(forkSeed), c, len * forkLen, w0 * 0.6, 1)
      }
      if (pts.length > 22) {
        out.push(item([{ pts, w: ws }], []))
        pts = pts.slice(-1)
        ws = ws.slice(-1)
      }
    }
    if (pts.length > 1) out.push(item([{ pts, w: ws }], []))
  }
  for (const p of spread(rand, 40 + density * 16)) {
    const tr = rng(Math.floor(rand() * 1e9))
    const t = new Turtle(p, randDir(tr))
    const up = sub(pole, mul(t.p, dot(pole, t.p)))
    if (Math.hypot(...up) > 1e-3) t.h = norm(up)
    t.turn((tr() - 0.5) * 0.7)
    tongue(tr, t, 0.3 + tr() * 0.35, 0.03 + tr() * 0.02, 0)
  }
  return out
}
