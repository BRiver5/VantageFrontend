import { describe, expect, it } from 'vitest'
import type { BattleMap, MapLayer, MapZone } from './types'
import { isWeatherOn } from './weather'
import { buildWeatherMasks, isMasked } from './weatherMask'

describe('weather', () => {
  it('knows when weather is on', () => {
    expect(isWeatherOn(undefined)).toBe(false)
    expect(isWeatherOn({ kind: 'none', intensity: 1, wind: 0, wind_deg: 0 })).toBe(false)
    expect(isWeatherOn({ kind: 'rain', intensity: 0, wind: 0, wind_deg: 0 })).toBe(false)
    expect(isWeatherOn({ kind: 'snow', intensity: 0.3, wind: 0, wind_deg: 0 })).toBe(true)
  })
})

describe('weather masks', () => {
  const grid = { kind: 'square', cell_px: 50, feet_per_cell: 5, cols: 20, rows: 20, offset_x: 0, offset_y: 0 }
  const roof = (over: Partial<MapLayer> = {}): MapLayer => ({ id: 'r', x: 100, y: 100, w: 200, h: 100, rotation: 0, z: 1, kind: 'roof', opacity: 1, ...over })
  const zone = (shape: MapZone['shape'], over: Partial<MapZone> = {}): MapZone => ({ id: 'z', name: 'z', shape, visible_to_players: true, enabled: true, no_weather: true, ...over })
  const map = (layers: MapLayer[], zones: MapZone[] = [], extra: Partial<BattleMap> = {}): BattleMap => ({ id: 'm', grid, layers, zones, tokens: [], ...extra }) as unknown as BattleMap

  it('is empty without roofs and flagged zones', () => {
    const m = buildWeatherMasks(map([roof({ kind: 'overlay' })], [zone({ kind: 'circle', center: { x: 0, y: 0 }, radius_ft: 10 }, { no_weather: false })]))
    expect(m.empty).toBe(true)
    expect(isMasked(m, 150, 150)).toBe(false)
  })
  it('маска для шейдера: сетка поверх карты, 255 под крышей; без крыш — нет маски', async () => {
    const { maskGrid } = await import('./render/weatherGL')
    const rect = { x: 0, y: 0, w: 1000, h: 1000 }
    expect(maskGrid(map([]), rect, 10, 10)).toBeNull()
    const g = maskGrid(map([roof()]), rect, 10, 10)!
    expect(g[1 * 10 + 1]).toBe(255) // клетка (100..200, 100..200) — под крышей
    expect(g[5 * 10 + 5]).toBe(0)
  })
  it('hides weather under roofs, also rotated ones', () => {
    const m = buildWeatherMasks(map([roof()]))
    expect(isMasked(m, 150, 150)).toBe(true)
    expect(isMasked(m, 50, 150)).toBe(false)
    // повёрнутая на 90° крыша 200×100 с центром (200, 150): x от 150 до 250, y от 50 до 250
    const r = buildWeatherMasks(map([roof({ rotation: 90 })]))
    expect(isMasked(r, 200, 60)).toBe(true)
    expect(isMasked(r, 120, 150)).toBe(false)
  })
  it('hides weather in no_weather zones: circle, polygon, cells and hidden masks', () => {
    const m = buildWeatherMasks(
      map(
        [],
        [
          zone({ kind: 'circle', center: { x: 500, y: 500 }, radius_ft: 10 }),
          zone({
            kind: 'polygon',
            points: [
              { x: 0, y: 0 },
              { x: 100, y: 0 },
              { x: 0, y: 100 },
            ],
          }),
          zone({ kind: 'cells', cells: ['10,2'] }),
          zone({ kind: 'circle', center: { x: 900, y: 900 }, radius_ft: 10 }, { enabled: false }),
        ],
        { weather_masks: [{ kind: 'circle', center: { x: 700, y: 100 }, radius_ft: 5 }] },
      ),
    )
    expect(isMasked(m, 580, 500)).toBe(true) // 10 фт = 100 px
    expect(isMasked(m, 620, 500)).toBe(false)
    expect(isMasked(m, 20, 20)).toBe(true)
    expect(isMasked(m, 90, 90)).toBe(false)
    expect(isMasked(m, 525, 125)).toBe(true)
    expect(isMasked(m, 575, 125)).toBe(false)
    expect(isMasked(m, 900, 900)).toBe(false)
    expect(isMasked(m, 720, 100)).toBe(true)
  })
  it('moves an attached circle with its token', () => {
    const base = map([], [zone({ kind: 'circle', center: { x: 0, y: 0 }, radius_ft: 5, attached_to: 't1' })])
    const m = buildWeatherMasks({ ...base, tokens: [{ id: 't1', x: 300, y: 300 }] } as unknown as BattleMap)
    expect(isMasked(m, 310, 300)).toBe(true)
    expect(isMasked(m, 10, 0)).toBe(false)
  })
})
