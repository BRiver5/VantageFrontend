import { describe, expect, it } from 'vitest'
import { isPlant, leaflessTree, localWind } from './sway'

describe('деревья на ветру', () => {
  it('ветер в осях спрайта: поворот и отражение', () => {
    const w = localWind({ x: 1, y: 0 }, Math.PI / 2, false)
    expect(w.x).toBeCloseTo(0)
    expect(w.y).toBeCloseTo(-1)
    const f = localWind({ x: 1, y: 0 }, 0, true)
    expect(f.x).toBeCloseTo(-1)
    expect(f.y).toBeCloseTo(0)
  })

  it('качаются только растения', () => {
    for (const t of [
      'objects/tree_oak_03 Растения / Деревья',
      'Куст шиповника',
      'Дуб',
      'Ель',
      'Ёлка',
      'Папоротник',
      'Old oak',
      'objects/bush_02',
      'Сухое дерево',
      'objects/dead_tree_01',
    ])
      expect(isPlant(t), t).toBe(true)
    for (const t of [
      'Деревянная стойка',
      'Прилавок деревянный',
      'Дубовый стол',
      'Мебель / Столы',
      'Бочка',
      'Пень',
      'Бревно',
      'Oak table',
      'Wooden barrel',
      'objects/log_01',
      'Постель',
      'Кронштейн',
    ])
      expect(isPlant(t), t).toBe(false)
    expect(leaflessTree('Сухое дерево')).toBe(true)
  })
})
