import { describe, expect, it } from 'vitest'
import type { BattleMap, MapObject } from '../maps/types'
import { emptyScene } from '../scene/types'
import { newPath, newWall, PATH_DEFAULTS, WALL_DEFAULTS } from './sceneOps'
import { allHidden, allIds, canHide, countKinds, duplicateMany, onlyKind, setHiddenMany, setLevelMany } from './selection'

const obj = (id: string, extra: Partial<MapObject> = {}): MapObject => ({ id, name: id, x: 0, y: 0, w: 10, h: 10, rotation: 0, z: 0, height_ft: 0, base_ft: 0, climbable: false, cover: 'none', blocks_move: false, blocks_sight: false, blocks_light: false, walkable_top: false, container: false, ...extra })

const wall = newWall(WALL_DEFAULTS, 'line', [{ x: 0, y: 0 }, { x: 100, y: 0 }], false, null)
const path = newPath(PATH_DEFAULTS, [{ x: 0, y: 50 }, { x: 100, y: 50 }], null)

const map = (extra: Partial<BattleMap> = {}): BattleMap =>
  ({
    id: 'm',
    grid: { kind: 'square', cell_px: 70, feet_per_cell: 5, cols: 20, rows: 20, offset_x: 0, offset_y: 0 },
    layers: [],
    objects: [obj('a', { group: 'g1' }), obj('b', { group: 'g1' }), obj('c', { locked: true })],
    walls: [{ id: 'gw', kind: 'wall', a: { x: 0, y: 0 }, b: { x: 1, y: 0 } }, { id: 'gen', kind: 'wall', a: { x: 0, y: 0 }, b: { x: 1, y: 0 }, source_id: wall.id }],
    lights: [{ id: 'l1', x: 5, y: 5 }],
    tokens: [{ id: 't1', x: 1, y: 1, hidden: false }],
    items: [{ id: 'i1', x: 2, y: 2 }, { id: 'i2', x: 0, y: 0, carried_by: 't1' }],
    zones: [],
    scene: { ...emptyScene(), walls_art: [wall], paths: [path] },
    ...extra,
  }) as unknown as BattleMap

describe('выделение', () => {
  it('виды выбранного по порядку и фильтр одного вида', () => {
    const m = map()
    expect(countKinds(m, ['a', 'b', wall.id, 'gw', 'l1', path.id])).toEqual([
      { id: 'objects', label: 'Объекты', n: 2 },
      { id: 'walls', label: 'Стены', n: 2 },
      { id: 'paths', label: 'Пути', n: 1 },
      { id: 'lights', label: 'Свет', n: 1 },
    ])
    expect(onlyKind(m, ['a', wall.id, 'l1', 'gw'], 'walls')).toEqual([wall.id, 'gw'])
  })

  it('выбрать всё: без закреплённого, собранных стен и того, что в руках', () => {
    const ids = allIds(map())
    expect(ids).toEqual(expect.arrayContaining(['a', 'b', 'gw', wall.id, path.id, 'l1', 't1', 'i1']))
    expect(ids).not.toContain('c')
    expect(ids).not.toContain('gen')
    expect(ids).not.toContain('i2')
  })

  it('копии: со сдвигом, своя группа, id копий', () => {
    const m = map()
    const { map: out, ids } = duplicateMany(m, ['a', 'b', path.id], 70)
    expect(ids).toHaveLength(3)
    const copies = out.objects.filter((o) => ids.includes(o.id))
    expect(copies.map((o) => o.x)).toEqual([70, 70])
    expect(copies[0].group).toBeTruthy()
    expect(copies[0].group).not.toBe('g1')
    expect(copies[0].group).toBe(copies[1].group)
    const p = out.scene!.paths.find((x) => ids.includes(x.id))!
    expect(p.points[0]).toMatchObject({ x: 70, y: 120 })
  })

  it('этаж и скрытие для многих', () => {
    const m = setLevelMany(map(), ['a', wall.id, 'l1'], 'up')
    expect(m.objects.find((o) => o.id === 'a')?.level_id).toBe('up')
    expect(m.scene!.walls_art[0].level_id).toBe('up')
    expect(m.lights[0].level_id).toBe('up')
    expect(m.objects.find((o) => o.id === 'b')?.level_id).toBeUndefined()

    expect(canHide(m, [wall.id])).toBe(false)
    expect(canHide(m, ['t1'])).toBe(true)
    const h = setHiddenMany(m, ['a', 't1', wall.id], true)
    expect(allHidden(h, ['a', 't1', wall.id])).toBe(true)
    expect(allHidden(h, ['a', 'b'])).toBe(false)
  })
})
