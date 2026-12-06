import { describe, expect, it } from 'vitest'
import type { SceneWall } from './types'
import { applyPieces, cutPiece, isCut, pieceAt, plusAt, resolveCuts, restorePiece, wallCuts, withTwins } from './wallCuts'

const wall = (id: string, pts: [number, number][], closed = false): SceneWall => ({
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
})
const rect = (id: string, x0: number, y0: number, x1: number, y1: number) =>
  wall(
    id,
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ],
    true,
  )

const move = (w: SceneWall, dx: number, dy: number): SceneWall => ({ ...w, points: w.points.map((q) => ({ ...q, x: q.x + dx, y: q.y + dy })) })

describe('wallCuts', () => {
  it('крест двух линий: точка есть, но внешние куски не вырезаются', () => {
    const c = wallCuts([wall('a', [[0, 50], [100, 50]]), wall('b', [[50, 0], [50, 100]])])
    expect(c.points).toEqual([{ x: 50, y: 50 }])
    expect(c.pieces).toHaveLength(4)
    expect(pieceAt(c, { x: 20, y: 51 }, 2)).toBeNull()
  })

  it('без пересечений — ни точек, ни кусков', () => {
    expect(wallCuts([wall('a', [[0, 0], [100, 0]]), wall('b', [[0, 50], [100, 50]])])).toEqual({ points: [], pieces: [] })
  })

  it('общий край двух прямоугольников: убирается у обоих, внешний контур — нет', () => {
    const walls = [rect('big', 0, 0, 200, 200), rect('small', 200, 100, 300, 200)]
    const c = wallCuts(walls)
    expect(pieceAt(c, { x: 100, y: 1 }, 2)).toBeNull()
    const pc = pieceAt(c, { x: 201, y: 150 }, 2)!
    const both = withTwins(c, pc, false)
    expect(both.map((x) => x.wallId).sort()).toEqual(['big', 'small'])
    const cut = applyPieces(walls, both, false)
    expect(cut.every((w) => w.doors.length === 1 && isCut(w.doors[0]))).toBe(true)
    const c2 = wallCuts(cut)
    const plus = plusAt(c2, { x: 200, y: 150 }, 5)!
    const back = applyPieces(cut, withTwins(c2, plus, true), true)
    expect(back.every((w) => w.doors.length === 0)).toBe(true)
  })

  it('линия через комнату: вырезается только часть внутри', () => {
    const c = wallCuts([rect('room', 0, 0, 100, 100), wall('l', [[-50, 50], [150, 50]])])
    expect(pieceAt(c, { x: -25, y: 51 }, 2)).toBeNull()
    expect(pieceAt(c, { x: 50, y: 51 }, 2)?.wallId).toBe('l')
  })

  it('замкнутая стена: кусок через начало внутри другой — два проёма', () => {
    const a = rect('a', 0, 0, 100, 100)
    const c = wallCuts([a, rect('b', -50, -50, 50, 50)])
    const pc = pieceAt(c, { x: 25, y: 1 }, 2)!
    expect(pc.wallId).toBe('a')
    expect(pc.spans).toHaveLength(2)
    const cut = cutPiece(a, pc)
    expect(cut.doors).toHaveLength(2)
    expect(restorePiece(cut, pc).doors).toHaveLength(0)
  })
})

describe('resolveCuts: вырезка — правило, а не место', () => {
  const walls = [rect('big', 0, 0, 200, 200), rect('small', 200, 100, 300, 200)]
  const cutShared = () => {
    const c = wallCuts(walls)
    return applyPieces(walls, withTwins(c, pieceAt(c, { x: 201, y: 150 }, 2)!, false), false)
  }

  it('без правки геометрии ничего не меняет (те же объекты)', () => {
    const cut = cutShared()
    const r = resolveCuts(cut)
    expect(r[0]).toBe(cut[0])
    expect(r[1]).toBe(cut[1])
  })

  it('подвинули вдоль общего края — убран новый общий кусок', () => {
    const cut = cutShared()
    const r = resolveCuts([cut[0], move(cut[1], 0, -50)])
    const c = wallCuts(r)
    // общий край теперь y 50..150: он вырезан у обоих, остальное цело
    const shared = c.pieces.filter((p) => p.cutId)
    expect(shared.map((p) => p.wallId).sort()).toEqual(['big', 'small'])
    for (const p of shared) for (const q of p.polys) for (const v of q) expect(v.y).toBeGreaterThanOrEqual(49.9)
    expect(plusAt(c, { x: 200, y: 100 }, 5)).not.toBeNull()
  })

  it('увели в сторону — стены снова целые', () => {
    const cut = cutShared()
    const r = resolveCuts([cut[0], move(cut[1], 300, 0)])
    expect(r.every((w) => w.doors.length === 0)).toBe(true)
  })

  it('объект в объекте: вырезка внутри идёт за стеной при переносе', () => {
    const ws = [rect('big', 0, 0, 200, 200), rect('box', 150, 50, 250, 150)]
    const c = wallCuts(ws)
    // кусок box внутри big: x=150, y 50..150 — вырезаемый; часть box снаружи big — нет
    expect(pieceAt(c, { x: 230, y: 51 }, 2)).toBeNull()
    const pc = pieceAt(c, { x: 151, y: 100 }, 2)!
    expect(pc.wallId).toBe('box')
    const cut = applyPieces(ws, withTwins(c, pc, false), false)
    // сдвинули box глубже внутрь: правило «внутри big» снова вырезает его внутреннюю часть
    const r = resolveCuts([cut[0], move(cut[1], -30, 0)])
    const after = wallCuts(r).pieces.filter((p) => p.cutId)
    expect(after.length).toBeGreaterThan(0)
    expect(after.every((p) => p.wallId === 'box')).toBe(true)
  })
})
