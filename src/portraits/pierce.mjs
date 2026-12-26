/** Пирсинг: металл, продетый сквозь кожу. Места названы на исходной голове, поэтому кольцо само садится на чужой нос, ухо или губу.
 *  Середина кольца лежит в глубине края, половина дуги уходит внутрь — видно, что оно продето, а не приклеено */
import { join } from './bits.mjs'
import { STRIDE } from './geom.mjs'
import { rnd, tube } from './grow.mjs'
const TAU = Math.PI * 2, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], off = (v, n) => unit(add(v, n, -dot(v, n))), DOWN = [0, -1, 0]
const ball = (c, r, sx = 1) => { const V = [], I = [], nu = 16, nv = 10; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * TAU, b = j / nv * Math.PI, n = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; V.push(c[0] + n[0] * r, c[1] + n[1] * r * sx, c[2] + n[2] * r, ...n, i / nu, j / nv, ...c, 1); if (j < nv && i < nu) { const q = j * (nu + 1) + i; I.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1) } } return { V, idx: I } }
/** Кольцо в плоскости a, b; from … to — какая часть дуги, ends — шарики на концах */
const ring = (c, a, b, r, w, from = 0, to = TAU, ends = 0) => { const at = t => { const q = from + (to - from) * t; return add(add(c, a, Math.cos(q) * r), b, Math.sin(q) * r) }, m = [tube(Array.from({ length: 33 }, (_, i) => at(i / 32)), () => w, { nu: 8, n: 48 })]; if (ends) m.push(ball(at(0), ends), ball(at(1), ends)); return join(m) }
const bar = (p, w, r) => join([tube(p, () => w, { nu: 8, n: 20 }), ball(p[0], r), ball(p.at(-1), r)])
/** Гранёный камень лицом по n */
const gem = (c, n, r, tall = 1) => { const X = off(Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0], n), Y = cross(n, X), k = 8, V = [], P = (q, a, h) => add(add(add(c, X, Math.cos(a) * r * q * tall), Y, Math.sin(a) * r * q), n, h * r), tri = (a, b, d) => { let N = unit(cross(add(b, a, -1), add(d, a, -1))); if (dot(N, add(a, c, -1)) < 0) N = N.map(v => -v); for (const p of [a, b, d]) V.push(...p, ...N, 0, 0, ...c, 1) }
  for (let i = 0; i < k; i++) { const a = i / k * TAU, b = (i + 1) / k * TAU, m = (a + b) / 2; tri(P(1, a, .18), P(1, b, .18), P(.62, m, .62)); tri(P(.62, m, .62), P(1, b, .18), P(.62, m + TAU / k, .62)); tri(P(0, 0, .70), P(.62, m, .62), P(.62, m + TAU / k, .62)); tri(P(1, a, .18), P(1, b, .18), P(1, a, -.25)); tri(P(1, b, .18), P(1, b, -.25), P(1, a, -.25)) }
  return { V, idx: V.length / STRIDE ? Array.from({ length: V.length / STRIDE }, (_, i) => i) : [] } }
const cone = (p, d, L, r) => tube([p, add(p, d, L * .5), add(p, d, L)], t => r * (1.02 - t), { nu: 12, n: 16 })
/** Цепочка: звенья через одно повёрнуты боком */
const smooth = p => p.length < 4 ? p : p.flatMap((b, i) => { if (i === p.length - 1) return [b]; const a = p[Math.max(0, i - 1)], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; return [0, .25, .5, .75].map(u => [0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u))) })
const chain = (path0, step = .030, w = .0045) => { const path = smooth(path0); const seg = []; let l = 0; for (let i = 1; i < path.length; i++) { const d = Math.hypot(...add(path[i], path[i - 1], -1)); seg.push([l, d]); l += d } const n = Math.max(2, Math.round(l / step)), at = s => { const i = Math.max(0, seg.findIndex(([a, d]) => s <= a + d + 1e-6)), [a, d] = seg[i]; return add(path[i], add(path[i + 1], path[i], -1), (s - a) / (d || 1)) }
  return join(Array.from({ length: n }, (_, i) => { const c = at((i + .5) / n * l), D = unit(add(at(Math.min(l, (i + 1) / n * l)), at(i / n * l), -1)), X = off(i % 2 ? [.3, .2, 1] : [1, .3, -.4], D), k = l / n; return tube(Array.from({ length: 13 }, (_, j) => { const a = j / 12 * TAU; return add(add(c, D, Math.cos(a) * k * .66), X, Math.sin(a) * k * .34) }), () => w, { nu: 5, n: 14 }) })) }
const LOBE = [.742, 6.893, .572], RIM = [[.770, 6.985, .400], [.800, 7.090, .362], [.838, 7.165, .342], [.866, 7.245, .368], [.872, 7.305, .420], [.822, 7.350, .480], [.790, 7.340, .550]]
/** [где, имя, код]. K.at(x, y, z) — точка кожи и её нормаль, s — сторона, put(сетка, из чего) */
const D = {
  // ухо
  hoop: ['ear', 'серьга-кольцо', K => K.hang(.072, .0095)],
  bigHoop: ['ear', 'большое кольцо', K => K.hang(.145, .0100)],
  stud: ['ear', 'гвоздик', K => { const q = K.lobe(); K.put(ball(add(q.p, q.n, .010), .024)) }],
  gemStud: ['ear', 'гвоздик с камнем', K => { const q = K.lobe(); K.put(ring(add(q.p, q.n, .006), ...K.plane(q.n), .032, .0065)); K.put(gem(add(q.p, q.n, .008), q.n, .030), 'gem') }],
  row: ['ear', 'кольца по краю уха', K => { for (const t of [.25, .35, .45, .55]) K.rim(t, .036, .0072) }],
  cuff: ['ear', 'каффа', K => { for (const t of [.32, .355, .39]) K.rim(t, .040, .0100) }],
  industrial: ['ear', 'штанга через ухо', K => { const a = K.edge(5.6), b = K.edge(1.3), o = K.lat; K.put(bar([add(a.p, o, .034), add(b.p, o, .044)], .0085, .021)) }],
  tunnel: ['ear', 'тоннель в мочке', K => { const q = K.lobe(), c = add(q.p, [0, -.006, 0]), P = K.plane(q.n); K.put(ring(add(c, q.n, .012), ...P, .036, .0115)); const V = [], I = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * TAU; for (const r of [0, .034]) V.push(...add(add(add(c, q.n, .010), P[0], Math.cos(a) * r), P[1], Math.sin(a) * r), ...q.n, 0, 0, ...c, .1); if (i < 20) I.push(i * 2, i * 2 + 1, i * 2 + 3) } K.put({ V, idx: I }, 'dark') }],
  tooth: ['ear', 'серьга с клыком', K => { const e = K.hang(.036, .0070); K.put(tube([e, add(e, [0, -.07, .010]), add(e, [0, -.13, .035]), add(e, [0, -.19, .080])], t => .030 * (1 - t ** 1.6) * (.75 + .6 * Math.min(1, t * 4)) + .002, { nu: 12, n: 26 }), 'bone'); K.put(tube([add(e, [0, .010, 0]), add(e, [0, -.028, .003])], () => .0290, { nu: 14, n: 6 })) }],
  crystal: ['ear', 'серьга с кристаллом', K => { const e = K.hang(.034, .0065), c = add(e, [0, -.085, 0]); K.put(gem(c, unit([K.s * .55, 0, .85]), .036, 2.1), 'gem'); K.put(tube([add(e, [0, .008, 0]), add(e, [0, -.022, 0])], t => .012 + .014 * t, { nu: 12, n: 6 })) }],
  coins: ['ear', 'серьга из монет', K => { const e = K.hang(.050, .0070); for (const [x, y] of [[0, -.050], [.040, -.030], [-.040, -.030]]) { const n = unit([K.s * .6 + x * 3, .05, .8]), c = add(e, [x, y, 0]); K.put(tube([add(c, n, -.004), add(c, n, -.0039), add(c, n, .0039), add(c, n, .004)], t => t < .02 || t > .98 ? .001 : .032, { nu: 20, n: 40 })) } }],
  drops: ['ear', 'цепочка из уха', K => { const e = K.hang(.030, .0065); K.put(chain([e, add(e, [0, -.22, .01])], .024, .0040)); K.put(gem(add(e, [0, -.255, .01]), unit([K.s * .5, 0, .85]), .024, 1.5), 'gem') }],
  // нос
  noseStud: ['nose', 'гвоздик в ноздре', K => { const q = K.wing(); K.put(ball(add(q.p, q.n, .003), .0165)) }],
  noseGem: ['nose', 'камень в ноздре', K => { const q = K.wing(); K.put(ring(add(q.p, q.n, .002), ...K.plane(q.n), .0190, .0042)); K.put(gem(add(q.p, q.n, .003), q.n, .0185), 'gem') }],
  noseRing: ['nose', 'кольцо в ноздре', K => K.nostril(.048, .0066)],
  noseRings: ['nose', 'два кольца в ноздре', K => { K.nostril(.050, .0058); K.nostril(.044, .0058, .034) }],
  septum: ['septum', 'кольцо в перегородке', K => K.sept(.062, .0076)],
  shoe: ['septum', 'подкова в перегородке', K => K.sept(.062, .0080, .62, .0175)],
  bull: ['septum', 'бычье кольцо', K => K.sept(.100, .0120)],
  noseBone: ['septum', 'кость в носу', K => { const c = K.nib(), w = .245; K.put(tube([-1, -.6, -.2, .2, .6, 1].map(t => add(c, [t * w, -.012 + .038 * t * t, .006 - .06 * t * t])), t => { const u = Math.abs(t * 2 - 1); return .0190 * (1.05 - u ** 3) + .0015 }, { nu: 12, n: 44 }), 'bone') }],
  bridge: ['nose', 'штанга на переносице', K => { for (const s of [1, -1]) { const q = K.on(.088 * s, 7.345, 1.44); K.put(ball(add(q.p, q.n, .004), .0190)) } }],
  noseChain: ['nose', 'цепочка от носа к уху', K => { const q = K.nostril(.046, .0064), P = [[.33, 6.865, 1.40], [.45, 6.840, 1.34], [.56, 6.840, 1.22], [.645, 6.855, .98], [.685, 6.870, .74]].map(p => { const e = K.at(...p); return add(e.p, e.n, .013) }), l = K.lobe(); K.put(ball(add(l.p, l.n, .006), .020)); K.put(chain([q, ...P, add(l.p, l.n, .012)])) }],
  // бровь и лоб
  browRing: ['brow', 'кольцо в брови', K => K.brow(.515)],
  browRings: ['brow', 'два кольца в брови', K => { K.brow(.475); K.brow(.550) }],
  browBar: ['brow', 'штанга в брови', K => { const [a, , b] = K.span(.455); for (const [q, d] of [[a, -.020], [b, .020]]) K.put(ball(add(add(q.p, [0, d, 0]), q.n, .003), .0190)) }],
  spikes: ['brow', 'шипы над бровью', K => { for (const x of [.38, .455, .53]) { const q = K.above(x, .042); K.put(ball(q.p, .0150)); K.put(cone(q.p, q.n, .058, .0135)) } }],
  frontGem: ['front', 'камень во лбу', K => { const q = K.on(0, 7.765, 1.50); K.put(ring(add(q.p, q.n, .002), ...K.plane(q.n), .040, .0070)); K.put(gem(add(q.p, q.n, .004), q.n, .038), 'gem') }],
  frontRow: ['front', 'три бусины на лбу', K => { for (const [y, r] of [[7.700, .0165], [7.775, .0215], [7.860, .0165]]) { const q = K.on(0, y, 1.50); K.put(ball(add(q.p, q.n, .003), r)) } }],
  diadem: ['front', 'цепочка через лоб', K => { const P = Array.from({ length: 17 }, (_, i) => { const x = (i / 8 - 1) * .70, k = Math.abs(x), e = K.on(x, 7.745 + .11 * (k / .7) ** 1.6, 1.53 - .95 * k * k); return add(e.p, e.n, .012) }); K.put(chain(P)); const q = K.on(0, 7.70, 1.50); K.put(gem(add(q.p, q.n, .010), q.n, .028, 1.5), 'gem') }],
  // щёки и губы
  cheekRow: ['cheek', 'бусины на скуле', K => { for (const [x, y, z] of [[.40, 7.070, 1.40], [.470, 7.095, 1.37], [.535, 7.135, 1.32]]) { const q = K.at(x, y, z); K.put(ball(add(q.p, q.n, .003), .0165)) } }],
  dimples: ['cheek', 'гвоздики в щеках', K => { for (const s of [1, -1]) { const q = K.on(.405 * s, 6.690, 1.34); K.put(ball(add(q.p, q.n, .001), .0190)) } }],
  lipRing: ['lip', 'кольцо в губе', K => K.lip(0)],
  lipSide: ['lip', 'кольцо в губе сбоку', K => K.lip(.150 * K.s)],
  lipPair: ['lip', 'два кольца в губе', K => { K.lip(.165); K.lip(-.165) }],
  labret: ['lip', 'гвоздик под губой', K => { const q = K.on(0, 6.455, 1.48); K.put(ball(add(q.p, q.n, .003), .0205)) }],
  spike: ['lip', 'шип под губой', K => { const q = K.on(0, 6.450, 1.48), d = unit(add(q.n, DOWN, .25)); K.put(ball(q.p, .0230)); K.put(cone(q.p, d, .125, .0200)) }],
  fangs: ['lip', 'шипы по углам губ', K => { for (const s of [1, -1]) { const q = K.on(.175 * s, 6.480, 1.42), d = unit(add(q.n, DOWN, .30)); K.put(ball(q.p, .0175)); K.put(cone(q.p, d, .080, .0155)) } }],
  beauty: ['lip', 'гвоздик над губой', K => { const q = K.at(.165, 6.765, 1.46); K.put(ball(add(q.p, q.n, .009), .0155)) }],
  philtrum: ['lip', 'гвоздик под носом', K => { const q = K.on(0, 6.765, 1.56); K.put(ball(add(q.p, q.n, .002), .0160)) }],
  lipChain: ['lip', 'цепочка от губы к уху', K => { const e = K.lip(.165 * K.s), P = [[.27, 6.500, 1.36], [.38, 6.520, 1.25], [.49, 6.600, 1.14], [.58, 6.700, 1.00], [.655, 6.800, .80]].map(p => { const q = K.at(...p); return add(q.p, q.n, .013) }), l = K.lobe(); K.put(ball(add(l.p, l.n, .006), .020)); K.put(chain([e, ...P, add(l.p, l.n, .012)])) }],
}
export const PIERCINGS = Object.fromEntries(Object.entries(D).map(([k, [at, ru]]) => [k, { at, ru }]))
export const METALS = { gold: '#dca548', silver: '#cfd3da', steel: '#a4aab4', copper: '#c2703f', iron: '#4a4d55' }
export const STONES = { ruby: '#c01828', emerald: '#12a060', sapphire: '#2450d8', amethyst: '#8a3ad0', amber: '#e08a1c', turquoise: '#22b4b0', moon: '#cfdcf4', onyx: '#17171d' }
/** V — готовая кожа (gl STRIDE), list — имена или { kind, side, metal, stone }. Возвращает детали для кадра */
export function jewels(V, list, seed = 1, hairs = null) {
  const out = []; if (!list?.length) return out
  // ближайшая точка кожи по месту на исходной голове; нормаль — средняя по соседям, чтобы бусина не косилась на морщине
  const seat = (x, y, z) => { let b = 9, q = 0; for (let i = 0; i < V.length; i += STRIDE) { const d = (V[i + 8] - x) ** 2 + (V[i + 9] - y) ** 2 + (V[i + 10] - z) ** 2; if (d < b) b = d, q = i } const n = [0, 0, 0]; for (let i = 0; i < V.length; i += STRIDE) if ((V[i + 8] - V[q + 8]) ** 2 + (V[i + 9] - V[q + 9]) ** 2 + (V[i + 10] - V[q + 10]) ** 2 < 9e-4 && V[i + 3] * V[q + 3] + V[i + 4] * V[q + 4] + V[i + 5] * V[q + 5] > .3) for (let k = 0; k < 3; k++) n[k] += V[i + 3 + k]; return { p: [V[q], V[q + 1], V[q + 2]], n: unit(n) } }
  const face = (x, y) => { let b = 9, q = 0; for (let i = 0; i < V.length; i += STRIDE) { if (V[i + 10] < .9) continue; const d = (V[i] - x) ** 2 + (V[i + 1] - y) ** 2; if (d < b) b = d, q = i } return seat(V[q + 8], V[q + 9], V[q + 10]) } // то же, но место названо на готовом лице
  for (const [i, t] of list.map(t => typeof t === 'string' ? { kind: t } : t).filter(t => D[t.kind]).entries()) {
    const s = t.side || 1, r = rnd(seed * 19 + i), made = {}, ear = {}
    const K = {
      s, r, at: (x, y, z) => seat(x * s, y, z), on: seat, put: (m, of = 'metal') => (made[of] ||= []).push(m), plane: n => { const a = off([0, 1, 0], n); return [a, cross(n, a)] },
      lobe: () => ear.lobe ||= { p: K.at(...LOBE).p, n: unit(add(K.lat, [0, 0, .35])) }, edge: t => { const i = Math.min(RIM.length - 2, t | 0), u = t - i; return K.at(...RIM[i].map((v, k) => v + (RIM[i + 1][k] - v) * u)) },
      get lat() { return ear.lat ||= (() => { const a = K.edge(0).p, b = K.edge(3).p, c = K.edge(6).p, n = unit(cross(add(b, a, -1), add(c, a, -1))); return n[0] * s < 0 ? n.map(v => -v) : n })() },
      /** кольцо, продетое сверху вниз сквозь мочку; возвращает нижнюю точку */
      hang(R, w) { const q = K.lobe(), a = unit([s * .82, 0, .57]), c = add(q.p, [-s * .010, -R + .004, 0]); K.put(ring(c, a, DOWN, R, w)); return add(c, DOWN, R) },
      /** край уха от мочки (0) до верхнего корня (1), равным шагом по длине: у каждого уха завиток растянут по-своему */
      round(t) {
        const L = ear.line ||= Array.from({ length: 31 }, (_, i) => K.edge(i / 5).p).map((p, i, l) => i && i < 30 ? p.map((v, k) => (l[i - 1][k] + v * 2 + l[i + 1][k]) / 4) : p), A = ear.far ||= L.reduce((q, p, i) => [...q, i ? q.at(-1) + Math.hypot(...add(p, L[i - 1], -1)) : 0], [])
        const d = t * A.at(-1), i = Math.max(1, A.findIndex(v => v >= d)); return add(L[i - 1], add(L[i], L[i - 1], -1), (d - A[i - 1]) / (A[i] - A[i - 1] || 1))
      },
      /** кольцо через завиток; сам край ищем по готовой коже, только среди точек завитка — череп за ухом не в счёт */
      rim(t, R, w) {
        const big = ear.big ||= Math.max(1, Math.min(1.7, Math.hypot(...add(K.edge(4.5).p, K.edge(0).p, -1)) / .375)); R *= big; w *= .6 + .4 * big
        const skin = ear.skin ||= (() => { const l = [], P = Array.from({ length: 25 }, (_, i) => { const k = Math.min(5, i / 4 | 0), u = i / 4 - k; return RIM[k].map((v, n) => v + (RIM[k + 1][n] - v) * u) }); for (let i = 0; i < V.length; i += STRIDE) if (P.some(p => (V[i + 8] * s - p[0]) ** 2 + (V[i + 9] - p[1]) ** 2 + (V[i + 10] - p[2]) ** 2 < .0016)) l.push([V[i], V[i + 1], V[i + 2]]); return l })()
        const q = K.round(t), T = unit(add(K.round(t + .10), K.round(t - .10), -1)), m = K.lat, o = unit(cross(T, m)), e = dot(o, add(q, K.at(.78, 7.14, .52).p, -1)) < 0 ? o.map(v => -v) : o; let far = 0
        for (const p of skin) { const g = add(p, q, -1); if (Math.abs(dot(g, T)) < .018 && Math.abs(dot(g, m)) < .14) far = Math.max(far, Math.min(.12, dot(g, e))) }
        K.put(ring(add(q, e, far - R * .45), e, off(m, T), R, w))
      },
      wing: () => K.at(.148, 6.930, 1.560),
      nostril(R, w, up = 0) { const q = K.at(.150, 6.875 + up, 1.560), a = unit([s * .80, 0, .60]), c = add(add(q.p, a, -.022), [0, .010 + up * .2, 0]); K.put(ring(c, a, DOWN, R, w)); return add(add(c, a, R * .75), DOWN, R * .66) },
      nib: () => add(seat(0, 6.862, 1.640).p, [0, .006, -.040]),
      sept(R, w, gap = 0, ends = 0) { const c = add(K.nib(), [0, -R * .72, 0]), z = unit([0, -.96, .28]), g = gap / 2 + .001; K.put(ring(c, z, [1, 0, 0], R, w, gap ? g * 1.3 : 0, gap ? TAU - g * 1.3 : TAU, ends)) },
      /** низ, середина и верх брови на расстоянии x от носа, уже на готовом лице */
      /** бровь у каждого своей длины: x назван для брови от .13 до .60 */
      reach() { return K.ends ||= (() => { const l = []; if (hairs) for (let i = 0; i < hairs.length; i += STRIDE) if (hairs[i] * s > .05) l.push(hairs[i] * s); if (l.length < 60) return [.13, .54]; l.sort((a, b) => a - b); return [l[Math.floor(l.length * .02)], l[Math.floor(l.length * .985)]] })() },
      span(x0) { const [a, b] = K.reach(), x = a + (b - a) * (x0 - .13) / .47, l = []; if (hairs) for (let i = 0; i < hairs.length; i += STRIDE) if (Math.abs(hairs[i] * s - x) < .020) l.push(hairs[i + 1]); if (l.length < 12) return [7.415, 7.46, 7.505].map(y => K.at(x, y, 1.29)); l.sort((a, b) => a - b); return [.04, .5, .96].map(k => face(x * s, l[Math.floor(k * (l.length - 1))])) },
      above(x, h) { const b = K.span(x)[2].p; return face(b[0], b[1] + h) },
      brow(x) { const [a, q, b] = K.span(x), up = unit(add(b.p, a.p, -1)), R = Math.max(.042, Math.hypot(...add(b.p, a.p, -1)) * .5 + .010), c = add(add(a.p, b.p, 1).map(v => v / 2), q.n, -R * .22); K.put(ring(c, q.n, off(up, q.n), R, .0072)) },
      /** кольцо обнимает нижнюю губу: от ямки под ней до линии рта, впереди самого выпуклого места */
      lip(x) { const h = unit([x * 1.3, 0, 1]), a = seat(x, 6.485, 1.46 - Math.abs(x) * .4).p, b = seat(x, 6.600, 1.50 - Math.abs(x) * .4).p; let far = -9; for (let i = 0; i < V.length; i += STRIDE) if (Math.abs(V[i + 8] - x) < .035 && V[i + 9] > 6.475 && V[i + 9] < 6.60 && V[i + 10] > 1.1) far = Math.max(far, V[i] * h[0] + V[i + 2] * h[2]); const R = Math.max(.056, (b[1] - a[1]) * .5 + .012), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .008, (a[2] + b[2]) / 2], m = add(c, h, far - dot(c, h) - R + .016); K.put(ring(m, h, [0, 1, 0], R, .0080)); return add(add(m, h, R * .72), DOWN, R * .70) },
    }
    D[t.kind][2](K)
    for (const [of, l] of Object.entries(made)) out.push({ m: join(l), kind: 3, ...(of === 'dark' ? { noShadow: true } : {}), u: of === 'bone' ? { uCol: '#cdbd98', uK: [0, 0, .35, 26], uK2: [0, 1, 0, 0] } : of === 'dark' ? { uCol: '#0d0908', uK: [0, 0, 0, 10], uK2: [0, 1, 0, 0] } : { uCol: of === 'gem' ? STONES[t.stone] || STONES.ruby : METALS[t.metal] || METALS.silver, uK: [0, 0, 1, 30], uK2: [of === 'gem' ? 3 : 2, 1, 0, 0] } })
  }
  return out
}
