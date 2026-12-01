import { describe, expect, it } from 'vitest'
import { fmtDays, fmtKm, fmtMiles, labelLevel, legendGroups, routeMiles, scaleBar, styleOf, tierOf } from './mapLayers'
import type { AtlasLayer } from '../api/atlas'

const layer = (id: string, extra: Partial<AtlasLayer> = {}): AtlasLayer => ({ id, name_ru: id, color: '#000', count: 1, ...extra })

describe('ступени и вид слоёв', () => {
  it('столицы и государства — сразу, сёла — вблизи; своё значение из map.json важнее', () => {
    expect(tierOf(layer('capitals'))).toBe(0)
    expect(tierOf(layer('nations'))).toBe(0)
    expect(tierOf(layer('villages'))).toBe(2)
    expect(tierOf(layer('unknown'))).toBe(1)
    expect(tierOf(layer('villages', { tier: 0.5 }))).toBe(0.5)
    expect(labelLevel(0)).toBe(0)
    expect(labelLevel(1.5)).toBe(2.5)
  })
  it('нарисованные на карте земли — подписью, поселения — булавкой', () => {
    expect(styleOf(layer('regions'))).toBe('label')
    expect(styleOf(layer('towns'))).toBe('pin')
    expect(styleOf(layer('towns', { style: 'label' }))).toBe('label')
  })
  it('легенда группирует слои, незнакомые — в «Места»', () => {
    const g = legendGroups([layer('towns'), layer('nations'), layer('ruins'), layer('temples')])
    expect(g.map((x) => [x.name, x.layers.map((l) => l.id)])).toEqual([
      ['Земли', ['nations']], ['Поселения', ['towns']], ['Твердыни и руины', ['ruins']], ['Места', ['temples']],
    ])
  })
})

describe('расстояния', () => {
  it('ноги маршрута в милях по масштабу карты', () => {
    const legs = routeMiles([{ x: 0, y: 0 }, { x: 300, y: 400 }, { x: 300, y: 0 }], 1609.344)
    expect(legs).toEqual([500, 400])
  })
  it('подписи', () => {
    expect(fmtMiles(1)).toBe('1 миля')
    expect(fmtMiles(3.25)).toBe('3,3 мили')
    expect(fmtMiles(240)).toBe('240 миль')
    expect(fmtKm(100)).toBe('161 км')
    expect(fmtDays(48)).toBe('2 дня пути')
    expect(fmtDays(36)).toBe('1,5 дня пути')
    expect(fmtDays(6)).toBe('2 ч пути')
  })
  it('линейка: круглое число миль', () => {
    const s = scaleBar(1609.344, 110) // 1 миля на экранный пиксель
    expect(s.miles).toBe(100)
    expect(s.px).toBeCloseTo(100)
    expect(scaleBar(1609.344 * 3, 110).miles).toBe(200)
  })
})
