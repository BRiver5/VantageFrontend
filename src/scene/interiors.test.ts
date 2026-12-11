import { describe, expect, it } from 'vitest'
import { blockersOf, enclosedArea, interiorRank, pointInPolygon } from './interiors'
import type { MapScene, SceneWall } from './types'

const wall = (pts: [number, number][], closed: boolean, extra: Partial<SceneWall> = {}): SceneWall => ({
  id: 'w' + Math.random(),
  shape: 'line',
  points: pts.map(([x, y]) => ({ x, y })),
  closed,
  width: 20,
  decor: [],
  blocks: { move: true, sight: true, light: true, sound: true },
  height_ft: 10,
  doors: [],
  z: 0,
  ...extra,
})
const scene = (walls: SceneWall[]) => ({ walls_art: walls }) as unknown as MapScene

describe('заливка помещения', () => {
  it('прямоугольник из стены — контур под стенами, прямые края', () => {
    const sc = scene([wall([[100, 100], [500, 100], [500, 400], [100, 400]], true)])
    const poly = enclosedArea(blockersOf(sc, []), 800, 600, { x: 300, y: 250 })
    expect(poly).not.toBeNull()
    expect(poly!.length).toBeLessThanOrEqual(6)
    const xs = poly!.map((p) => p.x)
    const ys = poly!.map((p) => p.y)
    // внутренняя сторона стены 110..490 × 110..390, плюс ячейка в стену
    expect(Math.min(...xs)).toBeGreaterThan(95)
    expect(Math.min(...xs)).toBeLessThan(112)
    expect(Math.max(...xs)).toBeGreaterThan(488)
    expect(Math.max(...ys)).toBeLessThan(406)
    expect(pointInPolygon({ x: 300, y: 250 }, poly!)).toBe(true)
    expect(pointInPolygon({ x: 600, y: 250 }, poly!)).toBe(false)
  })

  it('комната из отдельных стен и с дверью — тоже замкнута', () => {
    const sc = scene([
      wall([[100, 100], [500, 100]], false),
      wall([[500, 100], [500, 400]], false, { doors: [{ id: 'd', from_t: 0.4, to_t: 0.6, kind: 'door' }] }),
      wall([[500, 400], [100, 400], [100, 100]], false),
    ])
    expect(enclosedArea(blockersOf(sc, []), 800, 600, { x: 300, y: 250 })).not.toBeNull()
  })

  it('пролом или незамкнутая стена — вытекает, помещения нет', () => {
    const open = scene([wall([[100, 100], [500, 100], [500, 400], [100, 400]], false)])
    expect(enclosedArea(blockersOf(open, []), 800, 600, { x: 300, y: 250 })).toBeNull()
    const gap = scene([wall([[100, 100], [500, 100], [500, 400], [100, 400]], true, { doors: [{ id: 'g', from_t: 0.1, to_t: 0.2, kind: 'gap' }] })])
    expect(enclosedArea(blockersOf(gap, []), 800, 600, { x: 300, y: 250 })).toBeNull()
  })

  it('ручные игровые стены держат заливку', () => {
    const w = (a: [number, number], b: [number, number]) => ({ id: 'x', a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] }, kind: 'wall' as const, height_ft: 10, base_ft: 0, blocks: { move: true, sight: true, light: true, sound: true } })
    const walls = [w([100, 100], [400, 100]), w([400, 100], [400, 300]), w([400, 300], [100, 300]), w([100, 300], [100, 100])]
    const poly = enclosedArea(blockersOf(null, walls), 800, 600, { x: 200, y: 200 })
    expect(poly).not.toBeNull()
  })

  it('свет внутри: окна решают, темно или тускло', () => {
    const pts = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]
    const sc = (light: number) => ({ interiors: [{ id: 'i', points: pts, light }] }) as unknown as MapScene
    expect(interiorRank(sc(0.1), { x: 50, y: 50 })).toBe(0)
    expect(interiorRank(sc(0.3), { x: 50, y: 50 })).toBe(1)
    expect(interiorRank(sc(0.1), { x: 150, y: 50 })).toBe(2)
  })
})
