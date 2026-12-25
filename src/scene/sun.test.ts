import { describe, expect, it } from 'vitest'
import { DEFAULT_WORLD } from './types'
import { darknessAt, mapAtTime, sunAt, worldAt } from './sun'

describe('darknessAt', () => {
  it('как на сервере: день, ночь, середина сумерек', () => {
    expect(darknessAt(12 * 60)).toBe(0)
    expect(darknessAt(0)).toBe(1)
    expect(darknessAt(360)).toBe(0.5)
    expect(darknessAt(1080)).toBe(0.5)
    expect(darknessAt(0, 360, 1080, 60, 0.7)).toBe(0.7)
  })
})

describe('sunAt', () => {
  it('полдень: тень вверх и короткая, свет почти белый', () => {
    const s = sunAt(720)
    expect(s.shadow_angle).toBeCloseTo(270)
    expect(s.shadow_length).toBeLessThan(0.5)
    expect(s.night).toBe(0)
    expect(s.light_intensity).toBe(1)
  })

  it('утром тень влево, вечером вправо и длиннее, чем в полдень', () => {
    const am = sunAt(8 * 60)
    const pm = sunAt(16 * 60)
    expect(am.shadow_angle).toBeGreaterThan(180)
    expect(am.shadow_angle).toBeLessThan(270)
    expect(pm.shadow_angle).toBeGreaterThan(270)
    expect(pm.shadow_length).toBeGreaterThan(sunAt(720).shadow_length)
  })

  it('на закате тени тают, ночью свет тусклый и холодный', () => {
    expect(sunAt(1080).shadow_length).toBeCloseTo(0)
    const n = sunAt(0)
    expect(n.night).toBe(1)
    expect(n.light_intensity).toBeLessThan(0.5)
    const [r, , b] = [1, 3, 5].map((i) => parseInt(n.light_color.slice(i, i + 2), 16))
    expect(b).toBeGreaterThan(r)
  })
})

describe('worldAt / mapAtTime', () => {
  it('тени сцены выключены — солнце их не включает', () => {
    expect(worldAt({ ...DEFAULT_WORLD, shadow_length: 0 }, 900).shadow_length).toBe(0)
  })

  it('предпросмотр двигает темноту, только если она связана со временем', () => {
    const map = { scene: null, ambient: { level: 'bright' as const, color: null, darkness: 0 } }
    expect(mapAtTime(map, { minute: 0, link_darkness: true }, true).ambient.darkness).toBe(1)
    expect(mapAtTime(map, { minute: 0, link_darkness: false }, true).ambient.darkness).toBe(0)
    expect(mapAtTime(map, { minute: 0, link_darkness: true }, false).ambient.darkness).toBe(0)
  })
})

describe('onlyWorldChanged', () => {
  // первый импорт SceneRenderer тянет весь движок сцены: в полном прогоне это дольше обычных 5 секунд
  it('время суток меняет только мир — землю не пересобирать', async () => {
    const { onlyWorldChanged } = await import('./SceneRenderer')
    const { emptyScene } = await import('./types')
    const a = emptyScene()
    expect(onlyWorldChanged(a, { ...a, world: worldAt(a.world, 600) })).toBe(true)
    expect(onlyWorldChanged(a, { ...a, paths: [] })).toBe(false)
    expect(onlyWorldChanged(a, { ...a, world: worldAt(a.world, 600), paths: [] })).toBe(false)
  }, 30_000)
})

describe('wallShadow', () => {
  it('отрезок, протянутый по вектору тени, — оболочка от стены до конца тени', async () => {
    const { wallShadow } = await import('./SceneRenderer')
    const [q] = wallShadow([{ x: 0, y: 0 }, { x: 100, y: 0 }], 10, { x: 0, y: -50 })
    const ys = q.map((p) => p.y)
    const xs = q.map((p) => p.x)
    expect(Math.min(...ys)).toBeCloseTo(-55)
    expect(Math.max(...ys)).toBeCloseTo(5)
    expect(Math.min(...xs)).toBeCloseTo(-5)
    expect(Math.max(...xs)).toBeCloseTo(105)
  })
})
