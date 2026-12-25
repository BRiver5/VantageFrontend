import { warp } from './faces.mjs'
/** Циркуль. Сходство держится на расстояниях между точками лица, а не на словах «тонкий нос»: ширины считаются
 *  к ширине глаз, высоты — к высоте лица. measure() снимает пропорции, solve() подбирает под них ползунки. */
/** Точки: номера вершин базовой сетки, парные — слева. n переносица, tr линия волос, go угол челюсти, zy скула */
const AT = { tr: 983, fh: 2081, gl: 234, n: 136, prn: 1943, sn: 343, ls: 466, sto: 540, li: 492, pg: 2060, me: 747, en: 2754, ex: 2713, up: 3651, lo: 3665, al: 4508, ch: 3066, zy: 2945, go: 3360, ck: 4649 }
const NAMES = Object.keys(AT), X = 0, Y = 1, Z = 2
/** Пропорции: [как считать, вес при подгонке] */
const RATIOS = {
  gap: [p => p.en[X] / p.ex[X], 1.2], // просвет между глазами
  nose: [p => p.al[X] / p.ex[X], 1], // крылья носа
  mouth: [p => p.ch[X] / p.ex[X], 1],
  face: [p => p.zy[X] / p.ex[X], 1.2], // лицо на уровне глаз
  cheek: [p => p.ck[X] / p.ex[X], .8],
  jaw: [p => p.go[X] / p.ex[X], 1],
  tall: [p => (p.n[Y] - p.me[Y]) / p.ex[X] / 2, 1.2], // высота лица к ширине глаз
  brow: [p => (p.tr[Y] - p.n[Y]) / (p.n[Y] - p.me[Y]), .7], // лоб
  long: [p => (p.n[Y] - p.sn[Y]) / (p.n[Y] - p.me[Y]), 1.2], // нос по высоте
  gutter: [p => (p.sn[Y] - p.ls[Y]) / (p.n[Y] - p.me[Y]), .25], // от носа до губы
  upper: [p => (p.ls[Y] - p.sto[Y]) / (p.n[Y] - p.me[Y]), .22],
  lower: [p => (p.sto[Y] - p.li[Y]) / (p.n[Y] - p.me[Y]), .25],
  chin: [p => (p.li[Y] - p.me[Y]) / (p.n[Y] - p.me[Y]), .8],
  open: [p => (p.up[Y] - p.lo[Y]) / (p.ex[X] - p.en[X]), .2], // раскрытие глаза
  tilt: [p => (p.ex[Y] - p.en[Y]) / (p.ex[X] - p.en[X]), 0],
  tip: [p => (p.prn[Z] - p.sn[Z]) / (p.n[Y] - p.me[Y]), 0], // вынос носа
  root: [p => (p.n[Z] - p.en[Z]) / (p.n[Y] - p.me[Y]), 0],
  snub: [p => (p.prn[Y] - p.sn[Y]) / (p.n[Y] - p.me[Y]), 0],
  jut: [p => (p.pg[Z] - p.li[Z]) / (p.n[Y] - p.me[Y]), 0], // подбородок вперёд
  ridge: [p => (p.gl[Z] - p.n[Z]) / (p.n[Y] - p.me[Y]), 0],
  slope: [p => (p.fh[Z] - p.gl[Z]) / (p.fh[Y] - p.gl[Y]), 0], // наклон лба
}
export const KEYS = Object.keys(RATIOS)
const ON = KEYS.filter(k => RATIOS[k][1])
/** Чем подгоняем: ползунок → [наибольшая правка, жёсткость]. Чем жёстче, тем неохотнее его трогаем */
const KNOBS = {
  'eye-trans:out': [1, 1], 'v-side': [1, 1], 'v-jaw': [1, 1], 'v-mid': [.8, 1.2], 'head-scale-vert': [.7, 1.4], 'forehead-scale-vert': [.8, 1.2], 'nose-width3': [.9, 1], 'nose-scale-horiz': [.7, 1.4], 'mouth-scale-horiz': [1, 1], 'v-mouth': [.5, 1.6],
  'v-long': [1, 1], 'mouth-trans:up': [.8, 1.2], 'mouth-upperlip-middle:up': [.8, 1], 'v-upper': [1, 1], 'mouth-lowerlip-height': [.8, 1], 'v-lower': [1, 1], 'chin-height': [.8, 1], 'eye-height2': [.7, 1.2],
}
const REST = { sex: 0, age: .5, race: [1, 0, 0], muscle: .4, weight: .5, m: {} }
/** Замер ведётся только по своим точкам, поэтому подгонка стоит доли миллисекунды на шаг */
export class Caliper {
  constructor(head) {
    this.head = head; const slot = new Map(NAMES.map((k, i) => [AT[k], i])), A = head.a, pick = a => Float32Array.from(NAMES.flatMap(k => [0, 1, 2].map(c => a[AT[k] * 3 + c])))
    this.rest = pick(A.pos); this.far = {}
    for (const k in head.b.morphs) { const q = A['mi:' + k], e = A['md:' + k], l = []; for (let i = 0; i < q.length; i++) if (slot.has(q[i])) l.push([slot.get(q[i]) * 3, e[i * 3], e[i * 3 + 1], e[i * 3 + 2]]); if (l.length) this.far[k] = l }
  }
  points(d) {
    const P = this.rest.slice(), w = this.head.weights(d); for (const k in w) if (this.far[k]) { const s = this.head.b.morphs[k] * w[k]; for (const [j, x, y, z] of this.far[k]) P[j] += x * s, P[j + 1] += y * s, P[j + 2] += z * s }
    warp(P, this.rest, d.m); return Object.fromEntries(NAMES.map((k, i) => [k, P.subarray(i * 3, i * 3 + 3)]))
  }
  measure(d) { const p = this.points(d), o = {}; for (const k of KEYS) o[k] = RATIOS[k][0](p); return o }
  /** Насколько порода и народ отклоняют пропорции от обычного человека */
  kin(d, { m = {}, child = 0 } = {}) { const a = this.measure({ ...REST, age: .5 - child * .75, race: d.race, m }), b = this.measure(REST), o = {}; for (const k of ON) o[k] = Math.max(.65, Math.min(/upper|lower/.test(k) ? 1.3 : 1.5, a[k] / b[k])); return o }
  /** Лицо по описанию: свои пропорции с поправкой на народ, сверху — мимика */
  pose(d) {
    if (!d.goal && !d.act) return d
    let m = { ...d.m }; if (d.goal) { const k = d.kin ? this.kin(d, d.kin) : {}, goal = {}; for (const q in d.goal) goal[q] = d.goal[q] * (k[q] || 1); m = this.solve(d, goal, d.posed ? d.act : {}) }
    for (const k in d.act) m[k] = (m[k] || 0) + d.act[k]
    return { ...d, m, goal: undefined, act: undefined, acted: d.act }
  }
  /** goal — доли; act — ползунки мимики, если цель снята с улыбающегося лица. Возвращает ползунки d.m с правками */
  solve(d, goal, act = {}) {
    const keys = ON.filter(k => goal[k]), names = Object.keys(KNOBS).filter(k => k.startsWith('v-') || this.head.sl[k]), m0 = d.m || {}, m = { ...m0 }, n = names.length, eps = .1, soft = .0012
    const at = o => { const q = { ...o }; for (const k in act) q[k] = (q[k] || 0) + act[k]; const r = this.measure({ ...d, m: q }); return keys.map(k => Math.log(Math.max(.004, r[k]) / goal[k]) * RATIOS[k][1]) }
    for (let step = 0; step < 5; step++) {
      const r = at(m), J = names.map(k => at({ ...m, [k]: (m[k] || 0) + eps }).map((v, i) => (v - r[i]) / eps)), M = names.map((k, a) => { const row = names.map((_, b) => J[a].reduce((s, v, i) => s + v * J[b][i], 0)), z = soft * KNOBS[k][1] ** 2; row[a] += z; row.push(-J[a].reduce((s, v, i) => s + v * r[i], 0) - z * ((m[k] || 0) - (m0[k] || 0))); return row })
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (b !== a) { const q = M[b][a] / M[a][a]; if (q) for (let c = a; c <= n; c++) M[b][c] -= M[a][c] * q }
      names.forEach((k, a) => { const lim = KNOBS[k][0], own = k.startsWith('v-') ? 1 : 1.05; m[k] = Math.max(-own, Math.min(own, Math.max((m0[k] || 0) - lim, Math.min((m0[k] || 0) + lim, (m[k] || 0) + M[a][n] / M[a][a])))) })
    }
    return m
  }
}
