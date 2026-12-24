import { describe, expect, it } from 'vitest'
import { outlineOf } from './reachOutline'

describe('контур досягаемости', () => {
  it('квадрат 2×2 — один контур из четырёх углов', () => {
    expect(outlineOf(['0,0', '1,0', '0,1', '1,1'])).toEqual([[[0, 0], [2, 0], [2, 2], [0, 2]]])
  })
  it('дыра внутри — второй контур', () => {
    const ring = ['0,0', '1,0', '2,0', '0,1', '2,1', '0,2', '1,2', '2,2']
    expect(outlineOf(ring).map((l) => l.length)).toEqual([4, 4])
  })
  it('клетки, что касаются углом, — отдельные контуры', () => {
    expect(outlineOf(['0,0', '1,1']).map((l) => l.length)).toEqual([4, 4])
  })
})
