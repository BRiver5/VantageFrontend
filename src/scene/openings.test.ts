import { describe, expect, it } from 'vitest'
import { addOpening, moveOpening, openingAt, solidBands, syncTwins } from './openings'
import { rebakeInteriors } from './interiors'
import { rebuildWalls } from './sceneWalls'
import type { MapScene, SceneWall } from './types'

const wall = (id: string, pts: [number, number][], closed = false, over: Partial<SceneWall> = {}): SceneWall => ({
  id,
  shape: closed ? 'rect' : 'line',
  points: pts.map(([x, y]) => ({ x, y })),
  closed,
  width: 10,
  decor: [],
  blocks: { move: true, sight: true, light: true, sound: true },
  height_ft: 10,
  doors: [],
  z: 0,
  ...over,
})
const scene = (walls: SceneWall[]): MapScene => ({ biome: 'summer', ground: { tile_px: 256 }, paths: [], walls_art: walls, world: {} as MapScene['world'] })

describe('двери и окна', () => {
  it('встаёт у щелчка, на прямом участке, и находится под курсором', () => {
    const sc = addOpening(
      scene([
        wall('a', [
          [0, 0],
          [200, 0],
          [200, 200],
        ]),
      ]),
      'a',
      { x: 190, y: 3 },
      'door',
      50,
      'd1',
    )!
    const d = sc.walls_art[0].doors[0]
    // не перегибается через угол: конец не дальше угла (200 из 400)
    expect(d.to_t).toBeCloseTo(0.5, 5)
    expect(d.from_t).toBeCloseTo(0.375, 5)
    expect(d).toMatchObject({ kind: 'door', style: 'wood', open: false })
    expect(openingAt(sc, { x: 175, y: 2 }, null, 4)?.slot.id).toBe('d1')
    expect(openingAt(sc, { x: 50, y: 2 }, null, 4)).toBeNull()
  })
  it('не налезает на другой проём', () => {
    const one = addOpening(
      scene([
        wall('a', [
          [0, 0],
          [300, 0],
        ]),
      ]),
      'a',
      { x: 100, y: 0 },
      'door',
      50,
      'd1',
    )!
    expect(addOpening(one, 'a', { x: 120, y: 0 }, 'window', 50, 'd2')).toBeNull()
    expect(addOpening(one, 'a', { x: 220, y: 0 }, 'window', 50, 'd2')).not.toBeNull()
  })
  it('тянется вдоль стены и переходит на сходящуюся стену', () => {
    let sc = addOpening(
      scene([
        wall('a', [
          [0, 0],
          [200, 0],
        ]),
        wall('b', [
          [200, 0],
          [200, 200],
        ]),
      ]),
      'a',
      { x: 100, y: 0 },
      'door',
      40,
      'd1',
    )!
    let r = moveOpening(sc, 'a', 'd1', { x: 60, y: 5 }, null, 30)
    expect(r.wallId).toBe('a')
    expect(r.scene.walls_art[0].doors[0].from_t).toBeCloseTo(0.2, 5)
    sc = r.scene
    r = moveOpening(sc, 'a', 'd1', { x: 205, y: 120 }, null, 30)
    expect(r.wallId).toBe('b')
    expect(r.scene.walls_art[0].doors).toHaveLength(0)
    expect(r.scene.walls_art[1].doors[0].id).toBe('d1')
  })
  it('у наложенной стены — близнец-пролом, дверь одна', () => {
    const sc = addOpening(
      scene([
        wall('a', [
          [0, 0],
          [200, 0],
        ]),
        wall('b', [
          [200, 0],
          [0, 0],
        ]),
      ]),
      'a',
      { x: 100, y: 0 },
      'door',
      40,
      'd1',
    )!
    const walls = syncTwins(sc.walls_art)
    expect(walls[1].doors).toEqual([expect.objectContaining({ id: 'twin~d1~b', kind: 'gap' })])
    expect(syncTwins(walls)).toBe(walls)
    const game = rebuildWalls([], { ...sc, walls_art: walls })
    expect(game.filter((w) => w.kind === 'door')).toHaveLength(1)
  })
  it('открытость двери — из проёма', () => {
    const sc = addOpening(
      scene([
        wall('a', [
          [0, 0],
          [200, 0],
        ]),
      ]),
      'a',
      { x: 100, y: 0 },
      'door',
      40,
      'd1',
    )!
    const open = { ...sc, walls_art: [{ ...sc.walls_art[0], doors: [{ ...sc.walls_art[0].doors[0], open: true }] }] }
    expect(rebuildWalls([], open).find((w) => w.kind === 'door')!.door!.open).toBe(true)
  })
})

describe('тень над проёмами', () => {
  const d = (kind: 'door' | 'window' | 'gap', over = {}) => ({ id: 'x', kind, from_t: 0.4, to_t: 0.6, ...over })
  it('над дверью — перемычка, у окна — под и над ним, пролом — насквозь', () => {
    expect(solidBands(d('door'), 10)).toEqual([[7, 10]])
    expect(solidBands(d('door'), 6)).toEqual([])
    expect(solidBands(d('window'), 10)).toEqual([
      [0, 3],
      [6, 10],
    ])
    expect(solidBands(d('gap', { id: 'cut~on~b~1' }), 10)).toEqual([])
  })
})

describe('перезапекание помещений', () => {
  const room = (dx: number) =>
    wall(
      'r',
      [
        [100 + dx, 100],
        [300 + dx, 100],
        [300 + dx, 300],
        [100 + dx, 300],
      ],
      true,
    )
  it('стену перенесли целиком — помещение едет за ней', () => {
    const before = scene([room(0)])
    const it = {
      id: 'i',
      points: [
        { x: 110, y: 110 },
        { x: 290, y: 110 },
        { x: 290, y: 290 },
        { x: 110, y: 290 },
      ],
      light: 0.1,
    }
    const prev = { ...before, interiors: [it] }
    const next = { ...prev, walls_art: [room(200)] }
    const out = rebakeInteriors(prev, next, [], 800, 600)
    const xs = out.interiors![0].points.map((p) => p.x)
    expect(Math.min(...xs)).toBeGreaterThan(290)
    expect(Math.max(...xs)).toBeLessThan(510)
  })
  it('стиль двери — без перезапекания', () => {
    const prev = {
      ...scene([room(0)]),
      interiors: [
        {
          id: 'i',
          points: [
            { x: 110, y: 110 },
            { x: 290, y: 110 },
            { x: 290, y: 290 },
          ],
          light: 0.1,
        },
      ],
    }
    const next = { ...prev, walls_art: [{ ...room(0) }] }
    expect(rebakeInteriors(prev, next, [], 800, 600)).toBe(next)
  })
})
