import { describe, expect, it } from 'vitest'
import type { BattleMap, MapObject } from './types'
import { allLights, lightKind } from './objectLight'

describe('lightKind', () => {
  it('факелы, свечи, жаровни — пламя', () => {
    for (const t of ['Настенный факел', 'wall_torch', 'Свечи на столе', 'Brazier', 'Канделябр', 'torches']) expect(lightKind(t)).toBe('flame')
  })
  it('лампы и фонари — ровный свет', () => {
    for (const t of ['Масляная лампа', 'Lantern', 'Уличный фонарь', 'Chandelier', 'Бра']) expect(lightKind(t)).toBe('steady')
  })
  it('прочее и потухшее не светит', () => {
    for (const t of ['Стол', 'Браслет', 'Брат', 'Потухший факел', 'unlit torch', 'Деревянный стул', 'Lampshade']) expect(lightKind(t)).toBeNull()
  })
})

describe('allLights', () => {
  const o = (over: Partial<MapObject>) => ({ id: 'o', name: 'Факел', x: 10, y: 20, base_ft: 0, level_id: 'l1', ...over }) as MapObject
  const light = { enabled: true, bright_ft: 5, dim_ft: 15, flicker: true }
  it('свет объекта — источник в его центре и на его этаже', () => {
    const ls = allLights({ lights: [], objects: [o({ light })] } as unknown as BattleMap)
    expect(ls).toHaveLength(1)
    expect(ls[0]).toMatchObject({ id: 'obj:o', x: 10, y: 20, bright_ft: 5, dim_ft: 15, level_id: 'l1', elevation_ft: 5 })
  })
  it('скрытый объект и объект без света не светят; без таких — тот же массив', () => {
    const m = { lights: [], objects: [o({ light, hidden: true }), o({ id: 'x' })] } as unknown as BattleMap
    expect(allLights(m)).toBe(m.lights)
  })
})
