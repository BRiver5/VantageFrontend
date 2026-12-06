import { describe, expect, it } from 'vitest'
import type { MapObject } from '../../maps/types'
import { castersOf, objectHeightFt, shadowLength, stamps } from './objectShadows'

const grid = { kind: 'square', cell_px: 50, feet_per_cell: 5, offset_x: 0, offset_y: 0 } as never
const obj = (id: string, x: number, y: number, over: Partial<MapObject> = {}): MapObject =>
  ({ id, name: id, x, y, w: 100, h: 100, rotation: 0, z: 0, height_ft: 0, base_ft: 0, image_url: '/t.png', blocks_light: false, ...over }) as MapObject
const light = (x: number, y: number, R0 = 500, elevation_ft = 0) => ({ at: { x, y }, R0, l: { id: 'l', elevation_ft } as never })

describe('тени объектов от источников', () => {
  it('огонь выше объекта — тень конечна по подобию треугольников', () => {
    // огонь 8 футов, камень 2 фута, 100 px: тень 100·2/6
    expect(shadowLength(100, 8, 2, 1000)).toBeCloseTo(33.33, 1)
  })

  it('объект выше огня — тень до края света', () => {
    expect(shadowLength(100, 4, 20, 500)).toBe(400)
  })

  it('высота без данных — по размеру картинки', () => {
    expect(objectHeightFt({ height_ft: 0, base_ft: 0, w: 100, h: 100, scale: 1 }, 10)).toBe(10)
    expect(objectHeightFt({ height_ft: 3, base_ft: 0, w: 100, h: 100, scale: 1 }, 10)).toBe(3)
  })

  it('тень от огня прочь, огонь внутри кроны и вне круга — без тени', () => {
    const m = { grid, objects: [obj('a', 300, 0), obj('in', 10, 0), obj('far', 2000, 0), obj('none', 0, 300, { shadow: 'none' })] }
    const c = castersOf(m, light(0, 0))
    expect(c.map((x) => x.o.id)).toEqual(['a'])
    expect(c[0].u).toEqual({ x: 1, y: 0 })
  })

  it('оттиски расходятся и светлеют к концу', () => {
    const st = stamps({ d: 200, r: 50, len: 300 })
    expect(st[0].scale).toBeLessThan(st[st.length - 1].scale)
    expect(st[0].alpha).toBeGreaterThan(st[st.length - 1].alpha)
    expect(st[0].s).toBeGreaterThan(0)
  })
})
