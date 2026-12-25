/** Телосложение: плечи и грудь под стать голове. k — размер тела, w — ширина плеч, d — глубина груди, slope — покатость плеч, hump — горб трапеций у шеи, hunch — холка (сутулость орка). Шея и всё выше остаются на месте */
import { ss } from './grow.mjs'
export const BUILD = {
  'полурослик': { k: .84, w: .95, slope: .06 }, 'гном': { k: .78, w: .95, slope: .06 }, 'глубинный гном': { k: .78, w: .95, slope: .06 }, 'лесной гном': { k: .76, w: .92, slope: .08 }, 'фея': { k: .76, w: .88, slope: .12 },
  'дварф': { k: 1.0, w: 1.08, d: 1.06 }, 'серый дварф': { k: .98, w: 1.06 }, 'голиаф': { k: 1.16, w: 1.05 }, 'фирболг': { k: 1.14, w: 1.03 }, 'эльф': { k: .95, w: .95, slope: .04 }, 'дроу': { k: .93, w: .95, slope: .04 },
}
/** Как точка тела сдвигается; y ниже ворота, ось шеи (0, z0) */
export function bodyMap({ k = 1, w = 1, d = 1, slope = 0 } = {}, z0 = .1) {
  const S = (r, q) => 1 + (q - 1) * ss(.25, 1.35, r)
  return (x, y, z, t = ss(6.05, 5.45, y)) => { if (!t) return [x, y, z]; const a = Math.abs(x), X = x * S(a, k * w), Z = z0 + (z - z0) * S(Math.abs(z - z0) * 1.25, k * d), Y = (y < 5.7 ? 5.7 - (5.7 - y) * k : y) - slope * Math.max(0, Math.abs(X) - .45) * 1.2; return [x + (X - x) * t, y + (Y - y) * t, z + (Z - z) * t] }
}
export function shapeBody(P, A, b, z0) {
  // у малых народов вся голова сидит ниже: сдвиг шеи вычитается, а граница берётся по исходной сетке — лицо не задевается
  let my = 0, mz = 0, n = 0; for (let i = 0; i < P.length; i += 3) if (A.pos[i + 1] > 5.6 && A.pos[i + 1] < 6 && Math.abs(A.pos[i]) < .7) { my += P[i + 1] - A.pos[i + 1]; mz += P[i + 2] - A.pos[i + 2]; n++ } my /= n; mz /= n
  const f = bodyMap(b, z0); for (let i = 0; i < P.length; i += 3) { const t = ss(6.05, 5.45, A.pos[i + 1]); if (!t) continue; const q = f(P[i], P[i + 1] - my, P[i + 2] - mz, t); P[i] = q[0]; P[i + 1] = q[1] + my; P[i + 2] = q[2] + mz }
  // сутулость и короткая шея: плечи подняты к голове и отведены назад
  const up = b?.lift || 0, bz = b?.back || 0, hump = b?.hump || 0; const deep = Math.max(0, 1.2 * (1 - (b?.k || 1)) + up) * 2.2; for (let i = 0; i < P.length; i += 3) { const y = A.pos[i + 1]; P[i + 1] += up - deep * ss(5.05, 4.35, y); P[i + 2] -= bz; if (hump) P[i + 1] += hump * Math.exp(-(((Math.abs(P[i]) - .62) / .42) ** 2)) * ss(4.8, 5.5, y) * ss(6.1, 5.8, y) * (.55 + .45 * ss(.45, -.1, P[i + 2] + bz)) }
  // холка: спина за головой поднимается до ушей, плечи — до рта, а грудь и ярёмная ямка остаются внизу, под подбородком. h — рост холки
  const h = b?.hunch || 0; if (h) for (let i = 0; i < P.length; i += 3) { const y = A.pos[i + 1], z = A.pos[i + 2], r = Math.abs(P[i]), t = ss(4.2, 5.5, y); if (!t) continue; const rear = ss(.55, -.35, z), fore = ss(.05, .75, z) * ss(1.5, .5, r); P[i + 1] += h * t * (rear * .98 * Math.exp(-((r / 1.25) ** 2)) + .30 * ss(.7, 1.5, r) * (1 - .4 * fore) - .42 * fore); P[i + 2] -= h * t * (.22 * rear * Math.exp(-((r / 1.1) ** 2)) - .10 * fore) }
  return p0 => { const p = [p0[0], p0[1] - up, p0[2] + bz]; let q = p; for (let i = 0; i < 6; i++) { const g = f(...q); q = q.map((v, c) => v + (p[c] - g[c])) } return q }
}
