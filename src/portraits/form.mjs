/** Форма черепа: ползунки двигают опорные точки вида, а лепка идёт уже по сдвинутым — веки, рот и нос остаются чистыми.
    len длина морды · wide ширина черепа · muz ширина морды · tip раструб на конце · depth высота морды · arch горб (+) или вогнутость (−) · nose бугор над ноздрями
    droop конец морды вверх/вниз · crown темя · back затылок · jawd глубина нижней челюсти · jawp прикус · open рот · cheek скулы · brow надбровья
    eye размер · eyeUp, eyeOut, eyeZ место · look взгляд вперёд (+) или вбок · lid раскрытие · tilt наклон · nk шея */
import { ell, eye, loft, path, rod } from './sculpt.mjs'
import { ss } from './grow.mjs'
const mid = (a, b, t) => a + (b - a) * t
/** Частые сечения между заданными */
const dense = (st, n = 20) => Array.from({ length: n + 1 }, (_, i) => {
  const z0 = st[0][0], z = mid(z0, st.at(-1)[0], i / n); let k = 0; while (k < st.length - 2 && st[k + 1][0] < z) k++
  const a = st[Math.max(0, k - 1)], b = st[k], c = st[k + 1], d = st[Math.min(st.length - 1, k + 2)], H = c[0] - b[0], u = (z - b[0]) / H, u2 = u * u, u3 = u2 * u
  return [z, ...[1, 2, 3, 4, 5, 6].map(q => { const v = s => s[q] ?? 2.2, mb = b === a ? (v(c) - v(b)) / H : (v(c) - v(a)) / (c[0] - a[0]), mc = c === d ? (v(c) - v(b)) / H : (v(d) - v(b)) / (d[0] - b[0]); return (2 * u3 - 3 * u2 + 1) * v(b) + (u3 - 2 * u2 + u) * H * mb + (3 * u2 - 2 * u3) * v(c) + (u3 - u2) * H * mc })]
})
/** z0 — где начинается морда, z1 — её конец, ym — линия рта */
export function mould([z0, z1, ym], s) {
  const g = k => s[k] || 0, U = z => (z - z0) / (z1 - z0), M = z => ss(-.1, .45, U(z)), bell = (u, c, w) => Math.exp(-(((u - c) / w) ** 2))
  const Z = z => z > z0 ? z0 + (z - z0) * (1 + g('len')) : z < 0 ? z * (1 + g('back')) : z, kx = z => mid(1 + g('wide'), 1 + g('muz'), M(z)) * (1 + g('tip') * ss(.55, 1, U(z)))
  const Y = (y, z) => { const u = U(z), d = y - ym, n = Math.max(0, Math.min(1.1, u)); return ym + g('droop') * n * n + (d > 0 ? d * mid(1 + g('crown'), 1 + g('depth'), M(z)) + (g('arch') * bell(u, .5, .30) + g('nose') * bell(u, .95, .16)) * ss(0, .25, d) : d * (1 + g('jawd'))) }
  const at = ([x, y, z]) => [x * kx(z), Y(y, z), Z(z)]
  const back = (x, y, z) => { const a = z > z0 ? z0 + (z - z0) / (1 + g('len')) : z < 0 ? z / (1 + g('back')) : z; let b = y; for (let i = 0; i < 5; i++) b += (y - Y(b, a)) * .8; return [x / kx(a), b, a] }
  const size = p => { const e = .1, a = at([p[0], p[1] - e, p[2]]), b = at([p[0], p[1] + e, p[2]]); return Math.sqrt(kx(p[2]) * (b[1] - a[1]) / (2 * e)) }
  const F = {
    at, back, z: Z, nk: 1 + g('nk'), g,
    ell: (c, r, pitch = 0, k = 1) => { const y0 = Y(c[1] - r[1], c[2]), y1 = Y(c[1] + r[1], c[2]), a = Z(c[2] - r[2]), b = Z(c[2] + r[2]); return ell([c[0] * kx(c[2]), (y0 + y1) / 2, (a + b) / 2], [r[0] * kx(c[2]) * k, (y1 - y0) / 2 * k, (b - a) / 2 * k], pitch) },
    rod: (a, b, ra, rb, sx) => rod(at(a), at(b), ra * size(a), rb * size(b), sx),
    path: (l, r, k = 1) => path(l.map(at), Array.isArray(r) ? r.map((v, i) => v * k * size(l[i])) : r * k),
    loft: (st, o, dz = 0) => loft(dense(st).map(([z, t, m, b, w, p, q]) => [Z(z) + dz * ss(0, 1, U(z)), Y(t, z), Y(m, z), Y(b, z), w * kx(z), p, q]), o),
    eye: e => { const c = at(e.c), a = Math.atan2(e.dir[0], e.dir[2]) - g('look'), h = Math.hypot(e.dir[0], e.dir[2]); return eye({ ...e, c: [c[0] + g('eyeOut'), c[1] + g('eyeUp'), c[2] + g('eyeZ')], r: e.r * (1 + g('eye')), dir: [Math.sin(a) * h, e.dir[1], Math.cos(a) * h], h: Math.min(1.05, e.h * (1 + g('lid'))), tilt: e.tilt + g('tilt') }) },
  }
  return F
}
