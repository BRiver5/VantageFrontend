import { describe, expect, it } from 'vitest'
// @ts-expect-error — модуль без описания типов
import { mold, PINS, profileOf } from './mold.mjs'
// @ts-expect-error — модуль без описания типов
import { shares, toneMap, TH, TW, ZONES } from './tone.mjs'

/** Плоская сетка вместо головы: x −.8…1, y 5.8…8.5, глубина плавно падает к краям. Вершина 312 — под носом */
const N = 37
const head = () => {
  const pos: number[] = []
  const idx: number[] = []
  for (let j = 0; j < 55; j++) for (let i = 0; i < N; i++) pos.push((i - 18) * 0.05, 5.8 + j * 0.05, 1.6 - ((i - 18) * 0.05) ** 2)
  for (let j = 0; j < 54; j++)
    for (let i = 0; i < N - 1; i++) {
      const a = j * N + i
      idx.push(a, a + 1, a + N, a + 1, a + N + 1, a + N)
    }
  return { pos: Float32Array.from(pos), idx, vi: Array.from({ length: pos.length / 3 }, (_, i) => i) }
}
const eyes = [
  [0.31, 7.29, 1.1],
  [-0.31, 7.29, 1.1],
]
const far = (P: Float32Array, A: { pos: Float32Array }, k: number) => Math.max(...Array.from(P, (v, i) => (i % 3 === k ? Math.abs(v - A.pos[i]!) : 0)))

describe('mold — укладка головы по обводке', () => {
  it('без обводки ничего не двигает', () => {
    const A = head()
    expect([...mold(A.pos.slice(), A, {}, eyes)]).toEqual([...A.pos])
  })
  it('тянет губы туда, где они обведены, и не трогает лоб', () => {
    const A = head()
    const o = [A.pos[312 * 3]!, A.pos[312 * 3 + 1]!]
    const pins = PINS.map((p: number[]) => [(p[0]! - o[0]!) * 100, (p[1]! - o[1]!) * 100 - 2])
    const P = mold(A.pos.slice(), A, { pins }, eyes)
    const at = (x: number, y: number) => (Math.round((y - 5.8) / 0.05) * N + Math.round(x / 0.05) + 18) * 3
    expect(P[at(0, 6.6) + 1]! - A.pos[at(0, 6.6) + 1]!).toBeCloseTo(-0.02, 2)
    expect(P[at(0, 7.9) + 1]).toBe(A.pos[at(0, 7.9) + 1])
  })
  it('череп и профиль меняют только глубину', () => {
    const A = head()
    const P = mold(A.pos.slice(), A, { skull: { long: 10, slope: 5, ridge: 2, cheek: 2 }, profile: { sex: 'f' } }, eyes)
    expect(far(P, A, 0)).toBe(0)
    expect(far(P, A, 1)).toBe(0)
    expect(far(P, A, 2)).toBeGreaterThan(0.03)
  })
  it('профиль ставит подбородок и кончик носа туда, где они у человека', () => {
    // своя сетка: вершина 312 стоит ровно под носом, как у настоящей головы
    const n = 25
    const face = () => {
      const pos: number[] = []
      const idx: number[] = []
      for (let j = 0; j < 36; j++) for (let i = 0; i < n; i++) pos.push((i - 12) * 0.07, 6.827 + (j - 12) * 0.075, 1.6 - ((i - 12) * 0.07) ** 2)
      for (let j = 0; j < 35; j++) for (let i = 0; i < n - 1; i++) idx.push(j * n + i, j * n + i + 1, j * n + i + n, j * n + i + 1, j * n + i + n + 1, j * n + i + n)
      return { pos: Float32Array.from(pos), idx, vi: Array.from({ length: pos.length / 3 }, (_, i) => i) }
    }
    const z = (q: object, y: number) => {
      const A = face()
      const P = mold(A.pos.slice(), A, { profile: q }, eyes)
      return (P[(Math.round((y - 6.827) / 0.075 + 12) * n + 12) * 3 + 2]! - P[312 * 3 + 2]!) * 100
    }
    const chin = z({ sex: 'm', chin: 1 }, 6.3) - z({ sex: 'm', chin: -1 }, 6.3)
    expect(chin).toBeGreaterThan(1.5)
    expect(z({ sex: 'm', tip: 1 }, 6.95) - z({ sex: 'm', tip: -1 }, 6.95)).toBeGreaterThan(1.5)
  })
  it('отличия человека считаются от нормы его пола', () => {
    expect(profileOf({ sex: 'f' }).tip).toBeCloseTo(13.7)
    expect(profileOf({ sex: 'm', tip: 2 }).tip).toBeCloseTo(17.9)
  })
  it('глазные яблоки остаются на месте по ширине и высоте', () => {
    const A = head()
    const keep = [500, 501]
    const pins = PINS.map(() => [3, 3])
    const P = mold(A.pos.slice(), A, { pins }, eyes, [keep])
    for (const i of keep) expect([P[i * 3], P[i * 3 + 1]]).toEqual([A.pos[i * 3], A.pos[i * 3 + 1]])
  })
})

describe('tone — цвет кожи по местам лица', () => {
  it('доли мест в любой точке вместе дают единицу и одинаковы слева и справа', () => {
    for (const [x, y] of [
      [0, 7.9],
      [0.4, 7],
      [0.7, 6.4],
    ] as const) {
      const w = shares(x, y)
      expect(w.reduce((s: number, v: number) => s + v, 0)).toBeCloseTo(1, 6)
      expect(shares(-x, y)).toEqual(w)
    }
  })
  it('без своих цветов картинка ровная, а красный нос красит только нос', () => {
    expect([...toneMap({})].every((v) => Math.abs(v - 1) < 1e-6)).toBe(true)
    const D = toneMap({ nose: [1.4, 1, 1] })
    const at = (x: number, y: number) => D[(Math.floor(((8.6 - y) / 3.25) * TH) * TW + Math.floor((x / 2 + 0.5) * TW)) * 4]
    expect(at(0, ZONES.nose[1])).toBeGreaterThan(1.35)
    expect(at(0, 7.95)).toBeLessThan(1.05)
  })
})
