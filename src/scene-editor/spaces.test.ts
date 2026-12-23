import { describe, expect, it } from 'vitest'
import type { BattleMap } from '../maps/types'
import { mapScape } from '../maps/sounds/mapScape'
import { emptyScene, type SceneInterior } from '../scene/types'
import { nameRoom, unnameRoom } from './spaces'

const poly = [
  { x: 0, y: 0 },
  { x: 400, y: 0 },
  { x: 400, y: 400 },
  { x: 0, y: 400 },
]
const map = (interiors: SceneInterior[] = []) =>
  ({
    grid: { kind: 'square', cell_px: 50, feet_per_cell: 5, cols: 20, rows: 20, offset_x: 0, offset_y: 0 },
    objects: [],
    walls: [],
    ambient: { level: 'bright', color: null },
    scene: { ...emptyScene(), interiors },
  }) as unknown as BattleMap
const names = (m: BattleMap) => (m.scene?.interiors ?? []).map((r) => r.name ?? null)

describe('помещение, обставленное таверной', () => {
  it('получает название и начинает звучать; убрали обстановку — замолкает', () => {
    const m = nameRoom(map(), poly, 'Таверна', null)
    expect(names(m)).toEqual(['Таверна'])
    expect(mapScape(m).taverns).toHaveLength(1)
    const back = unnameRoom(m, poly, 'Таверна', null)
    expect(names(back)).toEqual([])
    expect(mapScape(back).taverns).toHaveLength(0)
  })

  it('крышу, пол и своё название мастера не трогает', () => {
    const room: SceneInterior = { id: 'i', points: poly, light: 0.5, roof: true, floor: 'f' }
    const m = nameRoom(map([room]), poly, 'Таверна', null)
    expect(m.scene!.interiors).toEqual([{ ...room, name: 'Таверна' }])
    expect(unnameRoom(m, poly, 'Таверна', null).scene!.interiors).toEqual([{ ...room, name: null }])
    expect(names(nameRoom(map([{ ...room, name: 'Склад' }]), poly, 'Таверна', null))).toEqual(['Склад'])
  })
})
