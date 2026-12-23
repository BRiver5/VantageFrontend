import { describe, expect, it } from 'vitest'

import { emptyRect } from './masks'
import { canyonCuts, flanks } from './canyon'
import { cutCanyon, masksFromHeights, sculptDab, type Dab } from './sculpt'
import { measureText, pathLength, polygonArea } from './overlays'
import { alignUnderlay } from './underlay'
import { traceRiver } from './hydrology'
import type { HomebrewMapUnderlay } from '../../../api'

const flat = (w: number, h: number, v: number) => new Float32Array(w * h).fill(v)
const dab = (p: Partial<Dab>): Dab => ({ x: 20, y: 20, r: 8, mode: 'raise', strength: 1, level: 0, seed: 1, ...p })

describe('кисть рельефа', () => {
  it('поднимает в центре сильнее, чем у края, и не трогает дальше радиуса', () => {
    const z = flat(40, 40, 100)
    const r = emptyRect()
    sculptDab(z, 40, 40, dab({}), r)
    expect(z[20 * 40 + 20]).toBeGreaterThan(z[20 * 40 + 26])
    expect(z[20 * 40 + 26]).toBeGreaterThanOrEqual(100)
    expect(z[20 * 40 + 35]).toBe(100)
    expect(r.x0).toBeLessThanOrEqual(12)
    expect(r.x1).toBeGreaterThanOrEqual(28)
  })

  it('со дна моря вырастает суша, и маска суши это видит', () => {
    const z = flat(40, 40, -20)
    const r = emptyRect()
    const touched = new Uint8Array(1600)
    for (let i = 0; i < 5; i++) sculptDab(z, 40, 40, dab({}), r, touched)
    expect(z[20 * 40 + 20]).toBeGreaterThan(40)
    const A = new Uint8ClampedArray(1600 * 4)
    masksFromHeights(z, A, 40, r, touched)
    expect(A[(20 * 40 + 20) * 4]).toBe(255)
    expect(A[0]).toBe(0)
  })

  it('высота не застревает на нуле', () => {
    const z = flat(20, 20, 3)
    for (let i = 0; i < 3; i++) sculptDab(z, 20, 20, dab({ x: 10, y: 10, r: 6, mode: 'lower', strength: 0.05 }), emptyRect())
    for (const v of z) expect(v <= -1 || v >= 1).toBe(true)
  })

  it('выравнивает к высоте начала мазка, сглаживает пик', () => {
    const z = flat(40, 40, 500)
    z[20 * 40 + 20] = 3000
    for (let i = 0; i < 10; i++) sculptDab(z, 40, 40, dab({ mode: 'flatten', level: 500 }), emptyRect())
    expect(z[20 * 40 + 20]).toBeLessThan(1200)
    const s = flat(40, 40, 500)
    s[20 * 40 + 20] = 3000
    sculptDab(s, 40, 40, dab({ mode: 'smooth' }), emptyRect())
    expect(s[20 * 40 + 20]).toBeLessThan(2500)
  })

  it('размыв не меняет сушу на море', () => {
    const w = 64
    const z = new Float32Array(w * w)
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) z[y * w + x] = 40 + 1500 * Math.exp(-((x - 32) ** 2 + (y - 32) ** 2) / 200)
    sculptDab(z, w, w, dab({ x: 32, y: 32, r: 20, mode: 'erode' }), emptyRect())
    for (const v of z) expect(v).toBeGreaterThanOrEqual(1)
  })

  it('вулкан: конус с кратером, высота не растёт от повторов', () => {
    const z = flat(40, 40, 100)
    sculptDab(z, 40, 40, dab({ mode: 'volcano', r: 15, level: 100 }), emptyRect())
    const top = z[20 * 40 + 20]
    const rim = z[20 * 40 + 22]
    expect(rim).toBeGreaterThan(top)
    expect(rim).toBeGreaterThan(3000)
    expect(z[20 * 40 + 34]).toBeLessThan(rim / 4)
    const again = Float32Array.from(z)
    sculptDab(again, 40, 40, dab({ mode: 'volcano', r: 15, level: 100 }), emptyRect())
    expect(again[20 * 40 + 22]).toBeCloseTo(rim, 0)
  })

  it('хребет поднимается до предела, долина врезается вниз', () => {
    const z = flat(40, 40, 200)
    for (let i = 0; i < 20; i++) sculptDab(z, 40, 40, dab({ mode: 'ridge', level: 200 }), emptyRect())
    const peak = z[20 * 40 + 20]
    expect(peak).toBeGreaterThan(800)
    expect(peak).toBeLessThan(200 + 2900 * 1.45 + 1)
    const v = flat(40, 40, 1500)
    sculptDab(v, 40, 40, dab({ mode: 'ridge', level: 1500, invert: true }), emptyRect())
    expect(v[20 * 40 + 20]).toBeLessThan(1500)
    expect(v[0]).toBe(1500)
  })

  it('террасы ведут склон к ступеням', () => {
    const z = flat(40, 40, 330)
    for (let i = 0; i < 20; i++) sculptDab(z, 40, 40, dab({ mode: 'terrace' }), emptyRect())
    expect(z[20 * 40 + 20]).toBeCloseTo(200, -1)
  })

  it('ущелье врезается посередине глубже, чем у концов, и не уходит под воду', () => {
    const z = flat(60, 20, 1000)
    const dirty = emptyRect()
    cutCanyon(
      z,
      60,
      20,
      [
        [5, 10],
        [55, 10],
      ],
      4,
      700,
      dirty,
    )
    expect(z[10 * 60 + 30]).toBeLessThan(400)
    expect(z[10 * 60 + 6]).toBeGreaterThan(z[10 * 60 + 30])
    expect(z[0]).toBe(1000)
    const low = flat(60, 20, 100)
    cutCanyon(
      low,
      60,
      20,
      [
        [5, 10],
        [55, 10],
      ],
      4,
      700,
      emptyRect(),
    )
    expect(Math.min(...low)).toBeGreaterThanOrEqual(2)
    expect(dirty.x1).toBeGreaterThan(dirty.x0)
  })

  it('дно ущелья на низкой земле не становится морем', () => {
    const z = flat(60, 20, 300)
    const A = new Uint8ClampedArray(60 * 20 * 4).fill(255)
    const line: [number, number][] = [
      [5, 10],
      [55, 10],
    ]
    cutCanyon(z, 60, 20, line, 4, 700, emptyRect())
    masksFromHeights(z, A, 60, { x0: 0, y0: 0, x1: 60, y1: 20 })
    for (let i = 0; i < 60 * 20; i++) expect(A[i * 4]).toBe(255)
  })

  it('у ущелья есть овраги, к концам оно сходит на нет, и форма не меняется от перерисовки', () => {
    const path: [number, number][] = [
      [0, 0],
      [300, 40],
    ]
    const cuts = canyonCuts(path, 13, 7)
    expect(cuts.length).toBeGreaterThan(4)
    expect(cuts[0][0].r).toBeLessThan(1)
    expect(cuts[0][cuts[0].length - 1].r).toBeLessThan(1)
    expect(canyonCuts(path, 13, 7)).toEqual(cuts)
    // лужа на дне — не море; море сбоку — море
    const mid = Math.floor(cuts[0].length / 2)
    expect(flanks(cuts[0], 13, (_x, y) => (Math.abs(y - 20) < 12 ? 0 : 1))[mid]).toEqual([0, 0])
    expect(flanks(cuts[0], 13, () => 0)[mid]).toEqual([1, 1])
  })

  it('порог: «только выше» не трогает низины', () => {
    const z = flat(40, 40, 300)
    for (let x = 20; x < 40; x++) for (let y = 0; y < 40; y++) z[y * 40 + x] = 1500
    sculptDab(z, 40, 40, dab({ mode: 'lower', limit: { kind: 'above', height: 1000 } }), emptyRect())
    expect(z[20 * 40 + 18]).toBe(300)
    expect(z[20 * 40 + 21]).toBeLessThan(1500)
  })
})

describe('линейка', () => {
  it('длина, периметр и площадь квадрата', () => {
    const sq: [number, number][] = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ]
    expect(pathLength(sq)).toBe(30)
    expect(pathLength(sq, true)).toBe(40)
    expect(polygonArea(sq)).toBe(100)
    const t = measureText({ pts: sq, closed: true }, 2)
    expect(t.length).toBe('80 км')
    expect(t.area).toBe('400 км²')
    expect(measureText({ pts: sq.slice(0, 2), closed: false }, null).length).toBe('10 пикс.')
  })
})

describe('подложка по двум точкам', () => {
  it('сдвиг, поворот и масштаб переводят точки подложки в точки карты', () => {
    const u: HomebrewMapUnderlay = { url: '/x.png', x: 0, y: 0, scale: 1, angle: 0, opacity: 0.5, visible: true }
    // точки подложки (0,0)→(100,50) и (10,0)→(100,70): поворот на 90°, масштаб ×2
    const r = alignUnderlay(u, 1000, 500, [0, 0], [100, 50], [10, 0], [100, 70])
    expect(r.scale).toBeCloseTo(2)
    expect(r.angle).toBeCloseTo(90)
    expect(r.x * 1000).toBeCloseTo(100)
    expect(r.y * 500).toBeCloseTo(50)
  })
})

describe('исток', () => {
  it('река стекает по склону к морю', () => {
    const w = 40
    const h = 20
    const z = new Float32Array(w * h)
    // море слева, склон поднимается вправо
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) z[y * w + x] = x < 5 ? -100 : (x - 4) * 50
    const r = traceRiver(z, w, h, 35, 10)
    expect('points' in r).toBe(true)
    if (!('points' in r)) return
    // вниз по склону: каждая точка не выше предыдущей; конец — у моря или у края карты
    const zs = r.points.map(([x, y]) => z[Math.min(h - 1, Math.floor(y * h)) * w + Math.min(w - 1, Math.floor(x * w))])
    for (let i = 1; i < zs.length; i++) expect(zs[i]).toBeLessThanOrEqual(zs[i - 1])
    const [lx, ly] = r.points[r.points.length - 1]
    expect(lx * w < 6 || ly * h < 1 || ly * h > h - 1).toBe(true)
    expect(traceRiver(z, w, h, 2, 10)).toEqual({ error: 'Исток должен быть на суше' })
  })
})
