import { describe, expect, it } from 'vitest'
import { areaHeight } from './areaVolume'

const at = (x: number, y: number) => ({ x: x * 10, y: y * 10 })
describe('высота области над клеткой', () => {
  it('конус растёт от вершины и спадает к краям при любом повороте', () => {
    const cone = { shape: 'cone', origin: at(0, 0), angle: 90, size: 120 }
    expect(areaHeight(cone, at(0, 10), 10)).toBeCloseTo(5)
    expect(areaHeight(cone, at(0, 4), 10)).toBeCloseTo(2)
    expect(areaHeight(cone, at(4, 10), 10)).toBeCloseTo(3)
  })
  it('сфера — купол, линия — плоская', () => {
    expect(areaHeight({ shape: 'sphere', origin: at(0, 0), angle: 0, size: 40 }, at(0, 0), 10)).toBe(4)
    expect(areaHeight({ shape: 'line', origin: at(0, 0), angle: 0, size: 100, width: 10 }, at(5, 0), 10)).toBe(1)
  })
})
