/** Затенение складок на базовой голове: лучи из каждой вершины. Запускает сам build.py */
import { readFileSync } from 'node:fs'
const dir = process.argv[2], b = readFileSync(dir + '/base.bin'), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n)), o = 4 + n
const T = { float32: Float32Array, uint16: Uint16Array, int16: Int16Array }, get = k => { const [t, at, len] = h.arrays[k], A = T[t]; return new A(b.buffer.slice(b.byteOffset + o + at, b.byteOffset + o + at + len * A.BYTES_PER_ELEMENT)) }
const P = get('pos'), vi = get('vi'), idx = get('idx'), nv = P.length / 3, N = new Float32Array(P.length), F = Array.from(idx, i => vi[i])
const used = new Set(F), nt = F.length / 3, E = new Float32Array(nt * 9)
for (let t = 0; t < nt; t++) { const [a, c, d] = [F[t * 3] * 3, F[t * 3 + 1] * 3, F[t * 3 + 2] * 3], e = [0, 1, 2].map(k => P[c + k] - P[a + k]), f = [0, 1, 2].map(k => P[d + k] - P[a + k]), q = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (const i of [a, c, d]) for (let k = 0; k < 3; k++) N[i + k] += q[k]; for (let k = 0; k < 3; k++) { E[t * 9 + k] = P[a + k]; E[t * 9 + 3 + k] = e[k]; E[t * 9 + 6 + k] = f[k] } }
const R = 48, D = []; for (let i = 0; i < R; i++) { const y = 1 - 2 * (i + .5) / R, r = Math.sqrt(1 - y * y), a = i * 2.39996; D.push([Math.cos(a) * r, y, Math.sin(a) * r]) }
const MAX = 1.3, ao = new Array(nv).fill(255)
for (const v of used) { const i = v * 3, l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1, n0 = N[i] / l, n1 = N[i + 1] / l, n2 = N[i + 2] / l, x = P[i] + n0 * .012, y = P[i + 1] + n1 * .012, z = P[i + 2] + n2 * .012; let s = 0, w = 0
  const near = []; for (let t = 0; t < nt; t++) { const k = t * 9; if (Math.abs(E[k] - x) < MAX && Math.abs(E[k + 1] - y) < MAX && Math.abs(E[k + 2] - z) < MAX) near.push(k) }
  for (const [a, b2, c] of D) { const cs = a * n0 + b2 * n1 + c * n2; if (cs < .05) continue; w += cs; let hit = MAX; for (const k of near) { const e0 = E[k + 3], e1 = E[k + 4], e2 = E[k + 5], f0 = E[k + 6], f1 = E[k + 7], f2 = E[k + 8], p0 = b2 * f2 - c * f1, p1 = c * f0 - a * f2, p2 = a * f1 - b2 * f0, det = e0 * p0 + e1 * p1 + e2 * p2; if (Math.abs(det) < 1e-9) continue; const t0 = x - E[k], t1 = y - E[k + 1], t2 = z - E[k + 2], u = (t0 * p0 + t1 * p1 + t2 * p2) / det; if (u < 0 || u > 1) continue; const q0 = t1 * e2 - t2 * e1, q1 = t2 * e0 - t0 * e2, q2 = t0 * e1 - t1 * e0, vv = (a * q0 + b2 * q1 + c * q2) / det; if (vv < 0 || u + vv > 1) continue; const tt = (f0 * q0 + f1 * q1 + f2 * q2) / det; if (tt > .001 && tt < hit) hit = tt } s += cs * (hit / MAX) ** .7 }
  ao[v] = Math.round(255 * s / w) }
process.stdout.write(JSON.stringify(ao))
