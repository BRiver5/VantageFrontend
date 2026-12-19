import { describe, expect, it } from 'vitest'

import { gizmoPatch, normAngle, type GizmoDrag } from './labelTransform'
import { DEFAULT_LAYERS, filterVec, layerOfTool } from './layers'
import type { Vec } from './painterTools'

const drag = (handle: GizmoDrag['handle'], start: [number, number], angle = 0): GizmoDrag => ({
  handle,
  c: [100, 100],
  start,
  orig: { size: 1, angle, curve: 0 },
  width: 200,
})

describe('рамка подписи', () => {
  it('угол: вдвое дальше от центра — вдвое крупнее, в пределах', () => {
    expect(gizmoPatch(drag('se', [150, 120]), [200, 140], false).size).toBe(2)
    expect(gizmoPatch(drag('se', [150, 120]), [101, 100], false).size).toBe(0.4)
    expect(gizmoPatch(drag('se', [110, 100]), [900, 100], false).size).toBe(4)
    expect(gizmoPatch(drag('nw', [50, 100]), [27, 100], true).size).toBe(1.5)
  })

  it('кружок поворачивает вокруг центра; Shift — по 15°; около нуля притягивается', () => {
    // схватили сверху, увели вправо — четверть оборота по часовой
    expect(gizmoPatch(drag('rotate', [100, 50]), [150, 100], false).angle).toBe(90)
    expect(gizmoPatch(drag('rotate', [100, 50]), [130, 60], true).angle).toBe(30)
    expect(gizmoPatch(drag('rotate', [100, 50]), [101.5, 50], false).angle).toBe(0)
    expect(gizmoPatch(drag('rotate', [100, 50], 170), [110, 50], false).angle).toBeLessThan(-170)
    expect(normAngle(270)).toBe(-90)
  })

  it('ромб: вверх — горб, вниз — чаша, не больше ±1', () => {
    expect(gizmoPatch(drag('curve', [100, 110]), [100, 80], false).curve).toBeGreaterThan(0)
    expect(gizmoPatch(drag('curve', [100, 110]), [100, 130], false).curve).toBeLessThan(0)
    expect(gizmoPatch(drag('curve', [100, 110]), [100, -900], false).curve).toBe(1)
    expect(gizmoPatch(drag('curve', [100, 110]), [100, 111], false).curve).toBe(0)
  })
})

describe('слои', () => {
  const vec: Vec = {
    pins: [{ id: 'p', x: 0.1, y: 0.1, label: '', icon: 'city', page_id: null }],
    labels: [
      { id: 'k', x: 0.5, y: 0.5, text: 'Королевство', style: 'realm', size: 1, angle: 0 },
      { id: 's', x: 0.5, y: 0.5, text: 'Море', style: 'sea', size: 1, angle: 0 },
    ],
    lines: [
      {
        id: 'r',
        kind: 'river',
        width: 1,
        points: [
          [0, 0],
          [1, 1],
        ],
      },
      {
        id: 'd',
        kind: 'road',
        width: 1,
        points: [
          [0, 0],
          [1, 1],
        ],
      },
    ],
    sketch: [],
    fords: [],
    realms: [],
  }
  it('скрытый слой не рисуется, запертый — рисуется, но не выбирается', () => {
    expect(filterVec(vec, DEFAULT_LAYERS)).toBe(vec)
    const ls = { ...DEFAULT_LAYERS, nature: { hidden: true, locked: false }, roads: { hidden: false, locked: true } }
    const shown = filterVec(vec, ls)
    expect(shown.labels.map((l) => l.id)).toEqual(['k'])
    expect(shown.lines.map((l) => l.id)).toEqual(['r', 'd'])
    expect(filterVec(vec, ls, true).lines.map((l) => l.id)).toEqual(['r'])
  })
  it('инструмент знает свой слой', () => {
    expect(layerOfTool('land')).toBe('terrain')
    expect(layerOfTool('spring')).toBe('rivers')
    expect(layerOfTool('pin')).toBe('places')
    expect(layerOfTool('select')).toBeNull()
  })
})
