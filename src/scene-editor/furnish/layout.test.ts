import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../../scene/interiors'
import { edgesOf, facing, freeSpans, furnishTavern, simplify, type Kit, type KitItem } from './layout'
import { seededRandom as rng } from '../../lib/random'

const C = 70
const item = (id: string, w: number, h: number): KitItem => ({ id, w: w * C, h: h * C, title: id })
const kit: Kit = {
  bar: [item('oak counter wood bar middle', 1.09, 0.5)],
  barCorner: [item('oak counter wood bar corner exterior', 1.09, 1.09)],
  shelf: [item('oak shelf', 1.29, 0.42)],
  cabinet: [item('oak cabinet', 0.91, 0.51)],
  stool: [item('oak stool', 0.4, 0.4)],
  chair: [item('oak chair', 0.48, 0.43), item('pine chair', 0.48, 0.43)],
  brokenChair: [item('oak broken furniture chair', 0.5, 0.5)],
  table: [item('oak table rough', 1.45, 0.7), item('pine table rough', 1.45, 0.7)],
  tableRound: [item('oak table circle', 1, 1)],
  barrel: [item('oak barrel upright', 0.6, 0.6), item('oak barrel side', 0.9, 0.6)],
  crate: [item('oak crate', 0.7, 0.7)],
  rug: [item('rug rectangular', 2.4, 1.6)],
  food: [item('bread', 0.3, 0.2)],
  plate: [item('plate wood', 0.25, 0.25)],
  drink: [item('cup mug wood', 0.15, 0.15)],
  bottle: [item('bottle upright', 0.12, 0.12)],
  candle: [item('candle', 0.12, 0.12)],
  candelabra: [item('gold candelabra', 0.3, 0.3)],
  fireplace: [item('limestone fireplace brick', 1.3, 0.53)],
  instrument: [item('musical organ', 1.34, 0.75)],
  banner: [item('banner shop hanging', 2.14, 0.75)],
  wallLight: [item('torch bracket', 0.3, 0.2)],
  debris: [item('broken pottery', 0.3, 0.3)],
  armchair: [item('armchair', 0.8, 0.7)],
  sack: [item('sack', 0.5, 0.4)],
  chest: [item('oak chest', 0.9, 0.6)],
  basket: [item('basket reed', 0.4, 0.4)],
  plant: [item('potted plant', 0.5, 0.5)],
  wallDecor: [item('painting', 0.9, 0.15), item('shield', 0.6, 0.2)],
  board: [item('bulletin board', 1.2, 0.2)],
  game: [item('cards', 0.2, 0.15)],
  bench: [item('oak bench rough', 2, 0.45)],
}

// таверна 14×10 клеток, дверь посередине нижней стены, окно на левой
const W = 14 * C
const H = 10 * C
const poly = [
  { x: 0, y: 0 },
  { x: W, y: 0 },
  { x: W, y: H },
  { x: 0, y: H },
]
const door = { a: { x: W / 2 - 50, y: H }, b: { x: W / 2 + 50, y: H }, kind: 'door' as const }
const win = { a: { x: 0, y: H / 2 - 40 }, b: { x: 0, y: H / 2 + 40 }, kind: 'window' as const }
const room = { poly, openings: [door, win] }

describe('геометрия помещения', () => {
  it('ступенчатый контур заливки упрощается до четырёх стен с нормалями внутрь', () => {
    const stairs = []
    for (let x = 0; x <= W; x += 3) stairs.push({ x, y: (x / 3) % 2 })
    for (let y = 0; y <= H; y += 3) stairs.push({ x: W + ((y / 3) % 2), y })
    stairs.push({ x: 0, y: H })
    const s = simplify(stairs, C * 0.35)
    expect(s.length).toBe(4)
    for (const e of edgesOf(poly, C)) expect(pointInPolygon({ x: (e.a.x + e.b.x) / 2 + e.n.x * 10, y: (e.a.y + e.b.y) / 2 + e.n.y * 10 }, poly)).toBe(true)
  })
  it('свободные куски стены — без дверей', () => {
    const bottom = edgesOf(poly, C).find((e) => e.a.y === H && e.b.y === H)!
    const spans = freeSpans(bottom, [door], 20, 30)
    expect(spans.length).toBe(2)
  })
  it('спиной к стене: нормаль вниз — без поворота', () => {
    expect(facing({ x: 0, y: 1 })).toBeCloseTo(0)
    expect(facing({ x: -1, y: 0 })).toBeCloseTo(90)
  })
})

describe('таверна', () => {
  const out = furnishTavern(room, kit, { rnd: rng(7), cell: C })
  const of = (r: string) => out.filter((o) => o.role === r)

  it('одна стойка у одной стены, полки за ней, табуреты перед ней', () => {
    const bar = of('bar')
    expect(bar.length).toBeGreaterThanOrEqual(2)
    // все куски стойки — на одной линии (один поворот)
    expect(new Set(bar.map((b) => b.rotation)).size).toBe(1)
    expect(of('barCorner').length).toBe(2)
    expect(of('shelf').length + of('cabinet').length).toBeGreaterThan(0)
    expect(of('stool').length).toBeGreaterThan(0)
  })

  it('камин светит, у него ковёр; есть сцена с инструментом', () => {
    const f = of('fireplace')
    expect(f.length).toBe(1)
    expect(f[0].light?.flame).toBe(true)
    expect(of('instrument').length).toBe(1)
  })

  it('столы со стульями, на столах свечи со светом', () => {
    const tables = [...of('table'), ...of('tableRound')]
    expect(tables.length).toBeGreaterThanOrEqual(3)
    const chairs = [...of('chair'), ...of('brokenChair')]
    expect(chairs.length).toBeGreaterThanOrEqual(tables.length)
    for (const c of of('candle')) expect(c.light?.bright).toBe(5)
  })

  it('всё внутри помещения, у двери проход', () => {
    for (const o of out) if (!['wallLight', 'wallDecor', 'banner', 'board'].includes(o.role)) expect(pointInPolygon(o, poly)).toBe(true)
    const dm = { x: W / 2, y: H - C }
    for (const t of [...of('table'), ...of('tableRound'), ...of('bar')]) expect(Math.hypot(t.x - dm.x, t.y - dm.y)).toBeGreaterThan(C * 0.9)
  })

  it('тот же seed — та же раскладка, другой — другая', () => {
    const again = furnishTavern(room, kit, { rnd: rng(7), cell: C })
    expect(again).toEqual(out)
    const other = furnishTavern(room, kit, { rnd: rng(8), cell: C })
    expect(other).not.toEqual(out)
  })

  it('навесное (факелы, знамёна, картины) утоплено в стену наполовину: центр на линии стены', () => {
    const hung = out.filter((o) => ['wallLight', 'wallDecor', 'board'].includes(o.role))
    expect(hung.length).toBeGreaterThan(4)
    for (const o of hung) expect(Math.min(o.x, o.y, W - o.x, H - o.y)).toBeLessThanOrEqual(1)
  })

  it('комната наполнена: вдоль стен запасы, на полу мелочь, у мест кружки', () => {
    expect(out.length).toBeGreaterThan(90)
    expect(of('crate').length + of('sack').length + of('barrel').length + of('chest').length).toBeGreaterThan(6)
    expect(of('drink').length + of('plate').length).toBeGreaterThan(8)
  })

  it('Г-образная комната: камин, столы и украшения тоже встают', () => {
    const L = [
      { x: 0, y: 0 },
      { x: 18 * C, y: 0 },
      { x: 18 * C, y: 12 * C },
      { x: 9 * C, y: 12 * C },
      { x: 9 * C, y: 7 * C },
      { x: 0, y: 7 * C },
    ]
    const res = furnishTavern({ poly: L, openings: [{ a: { x: 4 * C, y: 7 * C }, b: { x: 5 * C, y: 7 * C }, kind: 'door' }] }, kit, { rnd: rng(3), cell: C })
    const n = (r: string) => res.filter((o) => o.role === r).length
    expect(n('fireplace')).toBe(1)
    expect(n('table') + n('tableRound')).toBeGreaterThanOrEqual(3)
    expect(n('wallDecor') + n('banner')).toBeGreaterThan(2)
    for (const o of res) expect(pointInPolygon(o, L) || ['wallLight', 'wallDecor', 'banner', 'board'].includes(o.role)).toBe(true)
  })

  it('тесная Г-образная комната (стойка во всю ширину зала): столы с едой всё равно встают', () => {
    // внутренний контур ~9.5×6 клеток, зал под стойкой глубиной ~4 клетки, дверь внизу рукава
    const S = [
      { x: 0, y: 0 },
      { x: 9.6 * C, y: 0 },
      { x: 9.6 * C, y: 4 * C },
      { x: 5.1 * C, y: 4 * C },
      { x: 5.1 * C, y: 6.2 * C },
      { x: 0, y: 6.2 * C },
    ]
    const door = { a: { x: 2 * C, y: 6.2 * C }, b: { x: 3.2 * C, y: 6.2 * C }, kind: 'door' as const }
    for (const seed of [1, 2, 3, 4]) {
      const res = furnishTavern({ poly: S, openings: [door] }, kit, { rnd: rng(seed), cell: C })
      const n = (r: string) => res.filter((o) => o.role === r).length
      expect(n('bar')).toBeGreaterThan(0)
      expect(n('table') + n('tableRound')).toBeGreaterThanOrEqual(2)
      expect(n('food')).toBeGreaterThanOrEqual(2)
    }
  })

  it('пустой набор — пусто, без ошибок', () => {
    expect(furnishTavern(room, {}, { rnd: rng(1), cell: C })).toEqual([])
  })
})
