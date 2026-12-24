/** Роспись кожи, как на текстурах нулевых: складки, тени и линии нарисованы кистью прямо по лицу.
 *  Координаты — исходная голова спереди (x −1..1, y 6..8.6), поэтому рисунок сам едет за ползунками.
 *  Свет по объёму и цветовые зоны считает шейдер (gl.mjs, кожа). */
import { rnd } from './grow.mjs'

export const SIZE = 1024
const X = x => (x / 2 + .5) * SIZE, Y = y => (8.6 - y) / 2.6 * SIZE, PX = SIZE / 2

const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16))
const rgba = (c, k, a) => `rgba(${c.map((v, i) => Math.max(0, Math.min(255, Math.round(v * k[i])))).join(',')},${a})`

/** Плавная кривая по пяти опорным точкам, t 0..1 */
const along = (l, t) => { if (!l) return 0; const k = Math.max(0, Math.min(.9999, t)) * 4, i = k | 0, u = k - i, w = u * u * (3 - 2 * u); return l[i] * (1 - w) + l[i + 1] * w }
/** Брови по волоску. line — подъём линии в пяти местах от носа к виску; thick — толщина (1 обычная), gap — раздвинуть, tilt — внешний край выше, arch — излом, tail — длина хвоста */
function brows(d, g, r) {
  const b = d.brows, col = hex(d.browColor || d.hairColor || '#3a281c').map((v, i) => v * .72 + [52, 36, 28][i] * .22), f = d.sex < .5, x0 = .118 + (b.gap || 0), len = .400 * (b.tail ?? 1), ss = (a, c, v) => { const t = Math.max(0, Math.min(1, (v - a) / (c - a))); return t * t * (3 - 2 * t) }
  const mid = t => 7.440 + (.026 + (b.arch || 0)) * Math.sin(Math.PI / 2 * Math.min(1, (t + .1) / .72)) - (.024 + (b.arch || 0) * .9) * ss(.50, 1.1, t) + (b.tilt || 0) * (t - .4) + along(b.line, t) - .030 * ss(.70, 1.05, t), half = t => (f ? .033 : .047) * (b.thick ?? 1) * (.70 + .30 * ss(0, .28, t)) * (1 - .80 * ss(.50, 1.03, t)) * ss(-.06, .06, t)
  for (const s of [1, -1]) {
    const P = (t, v) => [(x0 + len * t) * s, mid(t) + half(t) * v], dy = s > 0 ? 0 : (r() - .5) * .008
    // мягкая тень под волосками, чтобы бровь не распадалась на штрихи
    for (const [w, a] of [[1.2, .14], [.95, .26], [.65, .30]]) { const q = g.createLinearGradient(X(x0 * s), 0, X((x0 + len) * s), 0), C = k => `rgba(${col.map(Math.round).join(',')},${a * k})`; q.addColorStop(0, C(.25)); q.addColorStop(.16, C(1)); q.addColorStop(.62, C(1)); q.addColorStop(.98, C(0)); g.fillStyle = q; g.beginPath(); for (let i = 0; i <= 40; i++) { const [x, y] = P(i / 40, w); g.lineTo(X(x), Y(y + dy)) } for (let i = 40; i >= 0; i--) { const [x, y] = P(i / 40, -w); g.lineTo(X(x), Y(y + dy)) } g.fill() }
    const n = Math.round(430 * (.55 + .45 * (b.thick ?? 1)))
    for (let i = 0; i < n; i++) {
      const t = r() ** .85, v = (r() + r() - 1) * 1.05, [x, y] = P(t, v), k = .75 + .55 * r(), L = (.030 + .018 * r()) * (1 - .35 * t) * (f ? .9 : 1.1), up = 1.25 * (1 - ss(.0, .38, t)) + .30 - .55 * ss(.4, .9, t) - v * .45 * ss(.1, .4, t) + (r() - .5) * .3
      g.strokeStyle = `rgba(${col.map(q => Math.round(Math.min(255, q * k))).join(',')},${(.45 + .4 * r()) * (1 - .6 * ss(.7, 1, t)) * (b.dense ?? 1)})`; g.lineWidth = 1.1 + .9 * r(); g.beginPath(); g.moveTo(X(x), Y(y + dy - L * .3 * Math.sin(up))); g.quadraticCurveTo(X(x + s * L * .5 * Math.cos(up)), Y(y + dy + L * .35 * Math.sin(up)), X(x + s * L * Math.cos(up * .8)), Y(y + dy + L * .6 * Math.sin(up * .8))); g.stroke()
    }
  }
}
export function brush(d) {
  const c = new OffscreenCanvas(SIZE, SIZE), g = c.getContext('2d'), r = rnd((d.seed || 1) * 29 + 7), skin = hex(d.skinColor || '#d9a888'), f = d.sex < .5
  const dark = (skin[0] + skin[1] + skin[2]) / 765 < .3, SHADE = dark ? [.50, .43, .44] : [.50, .27, .24], LITE = dark ? [1.7, 1.55, 1.45] : [1.16, 1.12, 1.06]
  const old = Math.max(0, Math.min(1, (d.age - .62) / .3)), ripe = Math.max(0, Math.min(1, (d.age - .5) / .2))
  const soften = f ? .35 : 1 // у женщин складки мягче, пока не старость
  g.lineCap = g.lineJoin = 'round'
  const LINE = [[2.2, .22], [1.3, .34], [.6, .55]], CREASE = [[5, .07], [3.6, .10], [2.4, .13], [1.4, .15]] // линия и мягкая складка: без тонкой сердцевины, иначе похоже на царапину
  /** Мазок с мягким краем и сужением к концам; p — точки, w — ширина */
  const at = (p, t) => { const k = t * (p.length - 1), i = Math.min(p.length - 2, k | 0), u = k - i, A = p[Math.max(0, i - 1)], B = p[i], C = p[i + 1], D = p[Math.min(p.length - 1, i + 2)]; return [0, 1].map(j => .5 * (2 * B[j] + (C[j] - A[j]) * u + (2 * A[j] - 5 * B[j] + 4 * C[j] - D[j]) * u * u + (3 * B[j] - A[j] - 3 * C[j] + D[j]) * u * u * u)) }
  const stroke = (p, w, k, a, taper = 1, pass = LINE) => { if (a <= .01) return; for (const [m, q] of pass) { g.strokeStyle = rgba(skin, k, a * q); const n = 14; for (let i = 0; i < n; i++) { const t = (i + .5) / n, A = at(p, i / n), B = at(p, (i + 1) / n); g.lineWidth = Math.max(.6, w * PX * m * (1 - taper + taper * Math.sin(Math.PI * (.08 + .84 * t)))); g.lineCap = 'butt'; g.beginPath(); g.moveTo(X(A[0]), Y(A[1])); g.lineTo(X(B[0]), Y(B[1])); g.stroke() } } }
  /** Складка: тёмная линия и светлый валик рядом; легкая дрожь, чтобы стороны не были зеркальны */
  const fold = (p, w, a, off = [0, -.03], soft1 = CREASE) => { for (const s of [1, -1]) { const q = p.map(([x, y]) => [(x + (r() - .5) * .012) * s, y + (r() - .5) * .012]); stroke(q.map(([x, y]) => [x + off[0] * s, y + off[1]]), w * 1.2, LITE, a * .5, 1, soft1); stroke(q, w, SHADE, a, 1, soft1) } }
  const soft = (x, y, rx, ry, k, a) => { g.save(); g.translate(X(x), Y(y)); g.scale(rx * PX, ry * SIZE / 2.6); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, rgba(skin, k, a)); q.addColorStop(.5, rgba(skin, k, a * .5)); q.addColorStop(1, rgba(skin, k, 0)); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore() }

  // глазницы, тень под носом и под губой, впадина щеки
  for (const s of [1, -1]) { soft(.17 * s, 7.36, .13, .17, SHADE, f ? .02 : .18); soft(.34 * s, 7.43, .24, .09, SHADE, f ? .04 : .16); soft(.33 * s, 7.13, .20, .07, SHADE, (f ? .06 : .16) + .30 * old); soft(.50 * s, 6.72, .15, .24, SHADE, (f ? .06 : .14) + .2 * old - .25 * Math.max(0, d.weight - .55)) }
  soft(0, 6.80, .17, .06, SHADE, .22); soft(0, 6.40, .17, .06, SHADE, .36)
  // боковые плоскости носа
  for (const s of [1, -1]) { stroke([[.115 * s, 7.40], [.10 * s, 7.22], [.13 * s, 7.05]], .045, SHADE, f ? .06 : .11);}
  stroke([[0, 7.46], [.004, 7.22], [0, 7.02]], .035, LITE, .16); soft(0, 6.975, .075, .055, LITE, .30); for (const s of [1, -1]) soft(.072 * s, 6.862, .032, .020, [.30, .14, .12], .55)
  // крыло носа: ложбинка вокруг и мягкий блик на самом крыле
  for (const s of [1, -1]) { stroke([[.150 * s, 7.005], [.190 * s, 6.965], [.203 * s, 6.905], [.186 * s, 6.855]], .012, SHADE, .42, 1, CREASE); soft(.140 * s, 6.915, .038, .034, LITE, .22) }
  // веко: складка, тёмный край у ресниц
  const hood = Math.max(0, Math.min(1, d.m?.['v-hood'] || 0)) // нависшая складка сама даёт тень, линия нужна только открытому веку
  fold([[.17, 7.31], [.25, 7.385], [.36, 7.405], [.47, 7.36], [.53, 7.30]], .010, (.55 + .2 * ripe) * Math.max(0, 1 - hood * 1.8), [0, .028])
  for (const s of [1, -1]) stroke([[.19 * s, 7.315], [.26 * s, 7.362], [.35 * s, 7.374], [.45 * s, 7.345], [.52 * s, 7.29]], .012, SHADE, .55 * hood, 1, CREASE)
  // край верхнего века у ресниц: при любом свете самая тёмная линия лица, к внешнему уголку толще
  for (const s of [1, -1]) { const l = [[.185 * s, 7.285], [.235 * s, 7.318], [.31 * s, 7.338], [.38 * s, 7.334], [.43 * s, 7.312], [.465 * s, 7.285]]; stroke(l, f ? .017 : .012, [.20, .11, .09], f ? .95 : .7, .7); stroke([[.25 * s, 7.232], [.32 * s, 7.226], [.39 * s, 7.236], [.44 * s, 7.262]], .008, [.40, .22, .18], f ? .5 : .32) }
  // рот: линия смыкания и уголки
  if (!d.smile) stroke([[-.262, 6.609], [-.15, 6.606], [-.06, 6.606], [0, 6.603], [.06, 6.606], [.15, 6.606], [.262, 6.609]], .008, dark ? [.22, .13, .12] : [.38, .16, .14], .55)
  for (const s of [1, -1]) soft(.278 * s, 6.606, .026, .030, SHADE, d.smile ? .20 : .40)
  // носогубные складки, межбровье, лоб, мешки, «гусиные лапки», опущенные уголки
  for (const s of [1, -1]) soft(.31 * s, 6.84, .10, .17, SHADE, f ? .04 + .24 * old : .10 + .16 * ripe + .14 * old)
  fold([[.235, 6.93], [.30, 6.84], [.355, 6.72], [.375, 6.60]], .014 + .008 * old, (.03 + .24 * ripe) * soften + .40 * old + (d.folds === 'smile' ? f ? .05 : .10 : 0), [.022, .01])
  if (old > .1 || (!f && (ripe > .3 || d.folds === 'stern'))) fold([[.062, 7.565], [.050, 7.50], [.068, 7.44]], .018, .10 * ripe + .26 * old + (d.folds === 'stern' ? .16 : 0), [-.02, 0])
  const lines = f ? old : Math.max(old, ripe * .45); if (lines > .05) for (let i = 0; i < 3; i++) { const y = 7.66 + i * .095, w = .40 - i * .05; stroke([[-w, y - .012], [-.18, y + .018 + r() * .01], [0, y + (r() - .5) * .02], [.18, y + .018 + r() * .01], [w, y - .012]], .010, SHADE, lines * .6, 1, CREASE); stroke([[-w, y - .035], [0, y - .022], [w, y - .035]], .016, LITE, lines * .3, 1, CREASE) }
  fold([[.20, 7.17], [.30, 7.10], [.42, 7.115], [.50, 7.17]], .010, .14 * ripe * soften + .5 * old, [0, -.022])
  if (old > .1 || d.folds === 'smile') for (const y of [.05, .0, -.05]) fold([[.55, 7.27 + y * .5], [.61, 7.265 + y], [.66, 7.255 + y * 1.8]], .006, .12 + .42 * old, [0, -.014])
  if (old > .1) { fold([[.35, 6.53], [.375, 6.43], [.35, 6.33]], .012, .5 * old, [.02, 0]); fold([[.56, 6.88], [.52, 6.70], [.50, 6.52]], .012, .28 * old, [.02, 0]); for (let i = 0; i < 7; i++) stroke([[-.2 + i * .066, 6.70], [-.2 + i * .066 + .004, 6.76]], .005, SHADE, .35 * old) }
  // живые неровности тона, родинки
  for (let i = 0; i < 60; i++) { const a = r() * 6.28, q = Math.sqrt(r()); soft(Math.cos(a) * q * .7, 7.05 + Math.sin(a) * q * .85, .03 + .07 * r(), .03 + .06 * r(), i % 2 ? [1.08, .92, .86] : [.88, .80, .76], .05 + .07 * r()) }
  if (r() < .45) for (let i = 0; i < 1 + r() * 2; i++) { const x = (r() - .5) * 1.1, y0 = 6.5 + r() * 1.2, y = Math.abs(x) < .34 && y0 < 6.78 ? y0 - .34 : y0; g.fillStyle = rgba(skin, [.32, .20, .18], .8); g.beginPath(); g.arc(X(x), Y(y), 2 + 2 * r(), 0, 7); g.fill() }
  // кожа отвечает мышцам бровей: сведённые — бороздки у переносицы, поднятые — морщины лба над тем краем, который поднят
  const M = d.m || {}, on = (k, s) => (M[k] || 0) + (M[k + (s > 0 ? ':l' : ':r')] || 0), age = .45 + .55 * Math.max(ripe, old)
  for (const s of [1, -1]) {
    const c = Math.max(0, on('b-corr', s)); if (c > .15) { stroke([[.070 * s, 7.60], [.058 * s, 7.53], [.074 * s, 7.45]], .016, SHADE, .85 * c * age * soften, 1, CREASE); stroke([[.046 * s, 7.58], [.034 * s, 7.52], [.045 * s, 7.46]], .012, LITE, .4 * c * age, 1, CREASE); soft(.12 * s, 7.43, .08, .06, SHADE, .16 * c) }
    for (let i = 0; i < 3; i++) { const y = 7.67 + i * .085, a = Math.max(0, on('b-in', s)) * age, b = Math.max(0, on('b-mid', s)) * age; if (a > .15) stroke([[0, y - .005], [.10 * s, y + .012], [.22 * s, y - .004]], .010, SHADE, .60 * a * (1 - i * .2) * soften, 1, CREASE); if (b > .15) stroke([[.12 * s, y - .006], [.30 * s, y + .030], [.46 * s, y - .006]], .010, SHADE, .55 * b * (1 - i * .2) * soften, 1, CREASE) }
  }
  { const p = Math.max(0, M['b-proc'] || 0); if (p > .15) stroke([[-.10, 7.40], [0, 7.385], [.10, 7.40]], .012, SHADE, .5 * p * age, 1, CREASE) }
  if (d.brows && d.brow && !d.noBrow) brows(d, g, r)
  if (old > .4) for (let i = 0; i < 16; i++) soft((r() - .5) * 1.4, 7.0 + r(), .015 + .03 * r(), .012 + .02 * r(), [.72, .58, .48], .3 * r())
  return c
}
