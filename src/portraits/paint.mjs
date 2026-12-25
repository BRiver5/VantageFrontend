/** Роспись по лицу: рисунок спереди в исходных координатах головы (x −1..1, y 6..8.6) */
import { rnd } from './grow.mjs'
import { scarify, wounds } from './scars.mjs'
import { brush, SIZE } from './skin.mjs'
const W = 512, X = x => (x / 2 + .5) * W, Y = y => (8.6 - y) / 2.6 * W
/** Всё, что нарисовано на коже: роспись, а поверх неё приметы */
export function paint(d) {
  if (d.flesh) return marks(d) // живая кожа сама даёт складки и тени (flesh.mjs): кисть поверх неё только мылит
  const base = brush(d), over = marks(d); if (over) base.getContext('2d').drawImage(over, 0, 0, SIZE, SIZE); return base
}
/** Рубцы на нарисованной коже: та же ткань, что у живой (scars.mjs), а свет сверху впечатан */
function tissue(g, d) {
  const w = W, h = Math.round(W * 1.3), k = W / 2, n = w * h, H = new Float32Array(n), B = new Float32Array(n), M = new Float32Array(n), hurt = wounds(d); if (!hurt) return
  scarify(hurt, H, B, M, w, h, k); const c = new OffscreenCanvas(w, h), q = c.getContext('2d'), I = q.createImageData(w, h), S = [1, 3, 5].map(i => parseInt((d.skinColor || '#d9a888').slice(i, i + 2), 16)), lum = (S[0] + S[1] + S[2]) / 3, pale = [1.18, .98, .95].map((m, i) => Math.min(238, (lum * .55 + S[i] * .45) * m + 26))
  for (let o = w; o < n - w; o++) {
    const T = Math.max(0, Math.min(1, (-M[o] - .4) / 3)), red = Math.max(0, Math.min(1, B[o] * .45)), sl = Math.max(-1, Math.min(1, (H[o + w] - H[o - w]) * 95 + (H[o + 1] - H[o - 1]) * 40)), a = Math.min(1, T * .92 + red * .55 * (1 - T) + Math.abs(sl) * .42 * (1 - T)); if (a < .01) continue
    const base = Math.min(1, T * .92 / a), sh = 1 - sl * .42; for (let i = 0; i < 3; i++) I.data[o * 4 + i] = Math.max(0, Math.min(255, (pale[i] * base + S[i] * [.96, .66, .62][i] * (1 - base)) * sh * (1 - red * [0, .22, .20][i]))); I.data[o * 4 + 3] = a * 255
  }
  q.putImageData(I, 0, 0); g.globalAlpha = 1; g.drawImage(c, 0, 0, W, W)
}
function marks(d) {
  if (!(d.scar && !d.flesh || d.tattoo || d.freckles || d.dirt || d.burn && !d.flesh || d.redNose || d.makeup || d.blush || d.marks)) // d.makeup строкой — остатки грима, набором — настоящий макияж, см. lines.mjs
    return null
  const c = new OffscreenCanvas(W, W); const g = c.getContext('2d'), r = rnd((d.seed || 1) * 17)
  const line = (p, w, col, a = 1) => { g.globalAlpha = a; g.fillStyle = col; const n = 40, at = t => { const k = t * (p.length - 1), i = Math.min(p.length - 2, k | 0), u = k - i, A = p[Math.max(0, i - 1)], B = p[i], C = p[i + 1], D = p[Math.min(p.length - 1, i + 2)]; return [0, 1].map(j => .5 * (2 * B[j] + (C[j] - A[j]) * u + (2 * A[j] - 5 * B[j] + 4 * C[j] - D[j]) * u * u + (3 * B[j] - A[j] - 3 * C[j] + D[j]) * u * u * u)) }; for (let i = 0; i <= n * 3; i++) { const t = i / n / 3, [x, y] = at(t); g.beginPath(); g.arc(X(x), Y(y), w * 256 * (.25 + .75 * Math.sin(Math.PI * Math.min(1, t * .92 + .04))), 0, 7); g.fill() } g.globalAlpha = 1 }
  const soft = (x, y, rx, ry, col, a) => { g.save(); g.translate(X(x), Y(y)); g.scale(rx * 256, ry * 197); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, col); q.addColorStop(1, col + '00'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore() }
  if (d.blush) for (const s of [1, -1]) soft(.46 * s, 6.98, .26, .22, '#b8402e', d.blush)
  // на тёмной коже краснота глуше
  const lum = [1, 3, 5].reduce((q, i) => q + parseInt((d.skinColor || '#d9a888').slice(i, i + 2), 16), 0) / 765, red = lum < .3 ? .4 : lum < .5 ? .65 : 1
  if (d.redNose) { soft(0, 6.96, .20, .20, red < 1 ? '#8a3226' : '#b03024', .75 * red); for (const s of [1, -1]) soft(.42 * s, 6.98, .28, .22, red < 1 ? '#8a3226' : '#b03024', .4 * red) }
  const M = typeof d.makeup === 'object' && d.makeup
  if (M?.blush) for (const s of [1, -1]) for (const [x, y, k] of [[.44, 7.00, .5], [.53, 7.08, .5], [.60, 7.15, .35]]) soft(x * s, y, .17, .14, M.blushColor || '#b8564a', M.blush * k)
  if (d.makeup && !M) for (const s of [1, -1]) { soft(.33 * s, 7.38, .25, .14, d.makeup, .75); line([[.16 * s, 7.25], [.33 * s, 7.375], [.56 * s, 7.33]], .010, '#1a0f12', .8) }
  if (d.freckles) { const many = d.freckles; for (let i = 0; i < 330 * many; i++) { const a = r() * 6.28, q = r() ** .62, wide = many > 1 && i % 2, x = Math.cos(a) * q * (wide ? .72 : .60), y = (wide ? 7.12 : 7.03) + Math.sin(a) * q * (wide ? .75 : .28); if (Math.hypot(Math.abs(x) - .31, (y - 7.29) * 1.6) < .13 || (Math.abs(x) < .3 && Math.abs(y - 6.6) < .11)) continue; g.globalAlpha = .14 + .36 * r() ** 1.5; g.fillStyle = i % 3 ? '#7a3d20' : '#8f5030'; g.beginPath(); g.arc(X(x), Y(y), .45 + 1.35 * r() ** 2.2 * (many > 1 ? 1.35 : 1), 0, 7); g.fill() } } g.globalAlpha = 1
  if (d.dirt) { g.save(); g.filter = 'blur(5px)'; for (let i = 0; i < 26; i++) { const a = r() * 6.28; g.globalAlpha = .10 + .14 * r(); g.fillStyle = '#15100c'; g.beginPath(); g.ellipse(X(Math.cos(a) * .7 * r()), Y(6.4 + 1.6 * r()), 10 + 34 * r(), 6 + 18 * r(), r() * 3, 0, 7); g.fill() } g.restore() }
  if ((d.scar || d.burn) && !d.flesh) tissue(g, d)
  const ink = d.tattooColor || '#1c2a3a', both = (p, w, a = .85) => { line(p, w, ink, a); line(p.map(([x, y]) => [-x, y]), w, ink, a) }
  if (d.tattoo === 'holy') { g.save(); g.globalAlpha = .8; g.strokeStyle = g.fillStyle = ink; g.lineWidth = 3; const x = X(0), y = Y(7.84); g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(x + Math.cos(a) * 13, y + Math.sin(a) * 13); g.lineTo(x + Math.cos(a) * (i % 2 ? 19 : 26), y + Math.sin(a) * (i % 2 ? 19 : 26)); g.stroke() } g.restore() }
  if (d.tattoo === 'runes') { both([[.30, 7.08], [.42, 6.95], [.44, 6.76], [.36, 6.60]], .013); both([[.46, 7.12], [.58, 6.98], [.58, 6.78]], .010); line([[0, 8.05], [0, 7.62]], .014, ink, .85); both([[.07, 7.98], [.12, 7.74]], .011); for (const s of [1, -1]) for (let i = 0; i < 3; i++) { g.globalAlpha = .85; g.fillStyle = ink; g.beginPath(); g.arc(X(.20 * s + .07 * i * s), Y(7.66 + .03 * i), 2.6, 0, 7); g.fill() } g.globalAlpha = 1 }
  if (d.marks === 'goliath') { both([[.0, 8.2], [.16, 7.95], [.12, 7.72], [.22, 7.58]], .022, .5); both([[.62, 7.42], [.50, 7.12], [.60, 6.90], [.48, 6.62]], .024, .5); both([[.30, 6.52], [.20, 6.34], [.24, 6.18]], .018, .45) }
  return c
}
