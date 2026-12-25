/** Острое ухо: верх уха вытягивается и сужается, череп на месте. len — насколько длиннее, up/back/out — куда смотрит, slim — насколько узкое, curl — изгиб кончика вверх */
const cache = new WeakMap()
/** Какие вершины — ухо и насколько они свободны от черепа: берём из готового ползунка ear-elf */
const verts = A => {
  let l = cache.get(A); if (l) return l; l = []; const q = A['mi:ear-elf'], e = A['md:ear-elf']; let top = 0; for (let i = 0; i < q.length; i++) top = Math.max(top, e[i * 3 + 1])
  const raw = [...q].map((v, i) => [v, e[i * 3 + 1], Math.max(0, Math.min(1, (A.pos[v * 3 + 1] - 7.02) / .53))]); let k0 = 0; for (const [, d, r] of raw) if (r > .3) k0 = Math.max(k0, d / r ** 1.7)
  for (const [v, d, r] of raw) l.push([v, r < .12 ? 1 : Math.max(0, Math.min(1, d / r ** 1.7 / k0))]); cache.set(A, l); return l
}
export function point(P, A, e) {
  const R = A.pos, { len = .9, up = .55, back = .52, out = .26, slim = .8, curl = 0 } = e
  for (const [v, k] of verts(A)) { const i = v * 3, s = R[i] < 0 ? -1 : 1, r = Math.max(0, Math.min(1, (R[i + 1] - 7.0) / .55)), q = r ** 1.6 * len * k; P[i] += s * out * q; P[i + 1] += (up + curl * r * r) * q; P[i + 2] += -back * q + (.50 - R[i + 2]) * slim * r ** 1.25 * k }
  return P
}
