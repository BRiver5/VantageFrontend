import { describe, expect, it } from 'vitest'
import { chordOf, crossings, profile, stairSteps } from './crossings'
import { reliefField } from './relief'
import type { ReliefStroke } from './types'

const st = (x0: number, y0: number, x1: number, y1: number, r: number, h: number): ReliefStroke => ({ id: 's', points: [{ x: x0, y: y0 }, { x: x1, y: y1 }], radius: r, height_ft: h, mode: 'set' })
const opts = { cell: 70, ppf: 14, facePx: 7 }

describe('дорога через рельеф', () => {
  it('профиль: участки одной высоты', () => {
    const f = reliefField([st(400, 0, 400, 800, 100, 15)], 1000, 800, 4)
    const runs = profile([{ x: 0, y: 400 }, { x: 1000, y: 400 }], f, 20)
    expect(runs.map((r) => r.h)).toEqual([0, 15, 0])
    expect(runs[1].s0).toBeCloseTo(300, -1)
    expect(runs[1].s1).toBeCloseTo(500, -1)
  })

  it('дорога на холм и с холма — две лестницы', () => {
    const f = reliefField([st(400, 0, 400, 800, 100, 15)], 1000, 800, 4)
    const c = crossings([{ x: 0, y: 400 }, { x: 1000, y: 400 }], f, opts)
    expect(c.map((x) => x.kind)).toEqual(['stairs', 'stairs'])
  })

  it('два утёса над низиной — мост с настилом на нижнем берегу', () => {
    const f = reliefField([st(150, 0, 150, 800, 150, 20), st(850, 0, 850, 800, 150, 15)], 1000, 800, 4)
    const c = crossings([{ x: 0, y: 400 }, { x: 1000, y: 400 }], f, opts)
    expect(c).toHaveLength(1)
    expect(c[0]).toMatchObject({ kind: 'bridge', deck: 15, ground: 0 })
    expect(c[0].d0).toBeLessThan(300)
    expect(c[0].d1).toBeGreaterThan(700)
  })

  it('слишком широкая низина — не мост, а лестницы', () => {
    const f = reliefField([st(100, 0, 100, 800, 100, 20), st(1900, 0, 1900, 800, 100, 20)], 2000, 800, 4)
    const c = crossings([{ x: 0, y: 400 }, { x: 2000, y: 400 }], f, { ...opts, maxSpan: 700 })
    expect(c.map((x) => x.kind)).toEqual(['stairs', 'stairs'])
  })

  it('спуск к югу — лестница по уступу на высокой стороне', () => {
    const f = reliefField([st(0, 200, 1000, 200, 200, 20)], 1000, 1000, 4)
    const [s] = crossings([{ x: 500, y: 100 }, { x: 500, y: 900 }], f, opts)
    expect(s.kind).toBe('stairs')
    // край на y=400 (s = 300); уступ 20 фт: 20 × 7 × 0.25 = 35 px, у южного края × 1.25, плюс запас
    expect(300 - s.d0).toBeGreaterThan(45)
    expect(s.d1 - 300).toBeLessThan(40)
  })

  it('ровная дорога — ничего', () => {
    const f = reliefField([], 1000, 800, 4)
    expect(crossings([{ x: 0, y: 400 }, { x: 1000, y: 400 }], f, opts)).toEqual([])
  })

  it('мост — прямая хорда даже по петляющей дороге', () => {
    const poly = [{ x: 0, y: 0 }, { x: 50, y: 80 }, { x: 100, y: 0 }, { x: 150, y: 80 }, { x: 200, y: 0 }]
    const acc = poly.slice(1).reduce((a, q, i) => [...a, a[i] + Math.hypot(q.x - poly[i].x, q.y - poly[i].y)], [0])
    const c = chordOf(poly, 0, acc[acc.length - 1])
    expect(c.a).toEqual({ x: 0, y: 0 })
    expect(c.b.x).toBeCloseTo(200)
    expect(c.b.y).toBeCloseTo(0)
    expect(c.len).toBeCloseTo(200)
    expect(c.angle).toBeCloseTo(0)
  })

  it('ступени: целое число, сверху вниз, на всю длину', () => {
    const s = stairSteps({ x: 0, y: 0 }, { x: 0, y: 100 }, 30)
    expect(s).toHaveLength(3)
    expect(s[0].p.y).toBeLessThan(s[2].p.y)
    expect(s[0].depth * s.length).toBeCloseTo(100)
    expect(s[0].angle).toBeCloseTo(Math.PI / 2)
    expect(stairSteps({ x: 0, y: 0 }, { x: 0, y: 0 }, 30)).toEqual([])
  })
})
