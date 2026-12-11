import { describe, expect, it } from 'vitest'
import { reliefField } from './relief'
import { reliefContours } from './reliefContours'
import type { ReliefStroke } from './types'

const disk = (x: number, y: number, r: number, h: number, mode: ReliefStroke['mode'] = 'add'): ReliefStroke => ({
  id: 's',
  points: [{ x, y }],
  radius: r,
  height_ft: h,
  mode,
})

describe('контуры рельефа', () => {
  it('ровное поле — ничего', () => {
    const c = reliefContours(reliefField([], 400, 400, 4))
    expect(c.segs.length).toBe(0)
    expect(c.labels).toEqual([])
  })

  it('холм: замкнутый контур вокруг и метка у верхнего края', () => {
    const c = reliefContours(reliefField([disk(200, 200, 80, 10)], 400, 400, 4))
    expect(c.segs.length).toBeGreaterThan(40)
    // все точки контура — около окружности радиуса 80 (сдвиг края шумом до ~9 px, размытие — пара px)
    for (let i = 0; i < c.segs.length; i += 2) expect(Math.abs(Math.hypot(c.segs[i] - 200, c.segs[i + 1] - 200) - 80)).toBeLessThan(16)
    expect(c.labels).toHaveLength(1)
    expect(c.labels[0].h).toBe(10)
    expect(Math.abs(c.labels[0].x - 200)).toBeLessThan(20)
    expect(Math.abs(c.labels[0].y - 120)).toBeLessThan(16)
  })

  it('ярус на холме и яма — метки 10, 20 и −5', () => {
    const c = reliefContours(reliefField([disk(150, 150, 100, 10), disk(150, 150, 40, 10), disk(320, 320, 50, -5)], 400, 400, 4))
    expect(c.labels.map((l) => l.h).sort((a, b) => a - b)).toEqual([-5, 10, 20])
  })
})
