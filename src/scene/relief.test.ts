import { describe, expect, it } from 'vitest'
import { heightAt, reliefField, texelFor } from './relief'
import type { ReliefStroke } from './types'

const stroke = (pts: [number, number][], radius: number, height_ft: number, mode: ReliefStroke['mode'] = 'set'): ReliefStroke => ({
  id: 's',
  points: pts.map(([x, y]) => ({ x, y })),
  radius,
  height_ft,
  mode,
})

describe('поле высот', () => {
  it('мазок поднимает круг вдоль линии', () => {
    const f = reliefField([stroke([[100, 100], [300, 100]], 40, 10)], 400, 400, 4)
    expect(heightAt(f, { x: 200, y: 100 })).toBe(10)
    expect(heightAt(f, { x: 200, y: 135 })).toBe(10)
    expect(heightAt(f, { x: 200, y: 150 })).toBe(0)
    expect(heightAt(f, { x: 30, y: 100 })).toBe(0)
    expect(f.maxDrop).toBe(10)
  })

  it('set — равно, raise — не ниже, lower — не выше', () => {
    const base = stroke([[200, 200]], 100, 20)
    const at = (s: ReliefStroke) => heightAt(reliefField([base, s], 400, 400, 4), { x: 200, y: 200 })
    expect(at(stroke([[200, 200]], 20, 5))).toBe(5)
    expect(at(stroke([[200, 200]], 20, 5, 'raise'))).toBe(20)
    expect(at(stroke([[200, 200]], 20, 30, 'raise'))).toBe(30)
    expect(at(stroke([[200, 200]], 20, 5, 'lower'))).toBe(5)
    expect(at(stroke([[200, 200]], 20, 30, 'lower'))).toBe(20)
    expect(at(stroke([[200, 200]], 20, 10, 'add'))).toBe(30)
  })

  it('яма: перепад считается от самого низа', () => {
    const f = reliefField([stroke([[200, 200]], 50, -15), stroke([[50, 50]], 20, 10)], 400, 400, 4)
    expect(heightAt(f, { x: 200, y: 200 })).toBe(-15)
    expect(f.maxDrop).toBe(25)
  })

  it('сетка: не мельче 4 px и не больше 1024 ячеек', () => {
    expect(texelFor(800, 600)).toBe(4)
    expect(texelFor(8192, 1000)).toBe(8)
  })
})
