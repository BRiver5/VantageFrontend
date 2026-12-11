import { describe, expect, it } from 'vitest'
import type { BattleMap, MapObject } from '../maps/types'
import type { BiomeAsset, BiomeSet } from '../scene/biome'
import { emptyScene } from '../scene/types'
import { deletePoint, dragPoint, expandGroups, hitPoint, hitSpline, insertPoint, moveSelection, newPath, newWall, PATH_DEFAULTS, removeSplines, roomAt, scatter, shapePoints, swapBiome, toggleGroup, WALL_DEFAULTS } from './sceneOps'

const asset = (id: string, extra: Partial<BiomeAsset> = {}): BiomeAsset => ({ id, kind: 'decor', category: 'Растения / Деревья', title: { ru: id }, footprint: { w_cells: 2, h_cells: 2 }, urls: { original: `https://x/${id}.webp` }, ...extra })

const baseMap = (extra: Partial<BattleMap> = {}): BattleMap =>
  ({ id: 'm', room_id: 'r', name: 'М', description: '', revision: 1, revealed: false, grid: { kind: 'square', cell_px: 70, feet_per_cell: 5, cols: 20, rows: 20, offset_x: 0, offset_y: 0, area_rule: 'touch', diagonal: '5' }, layers: [], terrain: { elevation: {}, difficult: [], water: [], climbable: [] }, objects: [], walls: [], lights: [], ambient: { level: 'bright' }, tokens: [], items: [], zones: [], fog: { mode: 'off', honest: false, shared_party_vision: false }, scene: emptyScene(), ...extra }) as unknown as BattleMap

const obj = (id: string, extra: Partial<MapObject> = {}): MapObject => ({ id, name: id, x: 0, y: 0, w: 10, h: 10, rotation: 0, z: 0, height_ft: 0, base_ft: 0, climbable: false, cover: 'none', blocks_move: false, blocks_sight: false, blocks_light: false, walkable_top: false, container: false, ...extra })

describe('sceneOps', () => {
  it('режимы стены', () => {
    expect(shapePoints('rect', [{ x: 0, y: 0 }, { x: 10, y: 10 }])).toMatchObject({ closed: true, points: { length: 4 } })
    expect(shapePoints('circle', [{ x: 0, y: 0 }, { x: 10, y: 0 }]).points[0]).toMatchObject({ x: 10, y: 0 })
    const free = shapePoints('free', [{ x: 0, y: 0 }, { x: 50, y: 40 }, { x: 100, y: 0 }])
    expect(free.points[1].h_out).toBeTruthy()
  })

  it('попадание по сплайну и точке', () => {
    const w = newWall(WALL_DEFAULTS, 'line', [{ x: 0, y: 0 }, { x: 100, y: 0 }], false, null)
    const m = baseMap({ scene: { ...emptyScene(), walls_art: [w] } })
    expect(hitSpline(m.scene, { x: 50, y: 10 }, 4)).toMatchObject({ kind: 'wall', id: w.id })
    expect(hitSpline(m.scene, { x: 50, y: 40 }, 4)).toBeNull()
    expect(hitPoint(w.points, { x: 99, y: 1 }, 6)).toEqual({ i: 1, part: 'pt' })
  })

  it('точки: вставка, удаление, касательная зеркально', () => {
    const pts = [{ x: 0, y: 0 }, { x: 100, y: 0 }]
    const ins = insertPoint(pts, false, { x: 40, y: 3 })
    expect(ins.index).toBe(1)
    expect(ins.points[1]).toMatchObject({ x: 40, y: 0 })
    expect(deletePoint(ins.points, 1)).toHaveLength(2)
    const curved = [{ x: 0, y: 0, h_in: { x: -10, y: 0 }, h_out: { x: 10, y: 0 } }]
    const moved = dragPoint(curved, { i: 0, part: 'out' }, { x: 0, y: 20 })
    expect(moved[0].h_out).toEqual({ x: 0, y: 20 })
    expect(moved[0].h_in?.y).toBeCloseTo(-10)
  })

  it('смена биома меняет картинку по ключу и землю', () => {
    const set: BiomeSet = { id: 'winter', title: 'W', family: 'biomes', label: 'Winter', season: 'winter', world: { light_color: '#dfe9ff' }, ground: 'patterns/normal/ch_grass_base', assets: { 'objects/tree_1': asset('w1'), 'patterns/normal/ch_grass_base': asset('g') } }
    const m = baseMap({ objects: [obj('a', { biome_key: 'objects/tree_1', asset_id: 's1', image_url: 'x' }), obj('b', { biome_key: 'objects/none' })] })
    const out = swapBiome({ ...m, scene: { ...emptyScene(), ground: { base: 'terrain/gone', tile_px: 512 } } }, set)
    expect(out.objects[0]).toMatchObject({ asset_id: 'w1', image_url: 'https://x/w1.webp' })
    expect(out.objects[1].asset_id).toBeUndefined()
    expect(out.scene).toMatchObject({ biome: 'winter', season: 'winter', ground: { base: 'patterns/normal/ch_grass_base' }, world: { light_color: '#dfe9ff' } })
  })

  it('группы и сдвиг выбора вместе со сплайнами', () => {
    const p = newPath(PATH_DEFAULTS, [{ x: 0, y: 0 }, { x: 10, y: 0 }], null)
    let m = baseMap({ objects: [obj('a'), obj('b'), obj('c')], scene: { ...emptyScene(), paths: [p] } })
    m = toggleGroup(m, ['a', 'b'])
    expect(expandGroups(m, ['a']).sort()).toEqual(['a', 'b'])
    m = moveSelection(m, ['a', p.id], 5, 7)
    expect(m.objects[0]).toMatchObject({ x: 5, y: 7 })
    expect(m.scene!.paths[0].points[1]).toMatchObject({ x: 15, y: 7 })
    expect(removeSplines(m, [p.id]).scene!.paths).toHaveLength(0)
    expect(toggleGroup(m, ['a', 'b']).objects[0].group).toBeNull()
  })

  it('россыпь', () => {
    let i = 0
    const seq = [0.1, 0.5, 0.2, 0.9, 0.3, 0.4]
    const out = scatter({ x: 100, y: 100 }, 300, 2, [['objects/tree_1', asset('t')]], 70, () => seq[i++ % seq.length])
    expect(out).toHaveLength(2)
    for (const o of out) expect(Math.hypot(o.x - 100, o.y - 100)).toBeLessThanOrEqual(301)
    // повторный мазок по тому же месту: уже стоят два — больше не ставит
    expect(scatter({ x: 100, y: 100 }, 300, 2, [['objects/tree_1', asset('t')]], 70, () => seq[i++ % seq.length], null, out)).toHaveLength(0)
    expect(out[0]).toMatchObject({ biome_key: 'objects/tree_1', sway: true, w: 140 })
  })

  it('помещение под точкой: только с флагом, вложенное — меньшее', () => {
    const sq = (a: number, b: number) => shapePoints('rect', [{ x: a, y: a }, { x: b, y: b }]).points
    const big = { ...newWall(WALL_DEFAULTS, 'rect', sq(0, 100), true, null), room: true }
    const small = { ...newWall(WALL_DEFAULTS, 'rect', sq(20, 40), true, null), room: true }
    const plain = newWall(WALL_DEFAULTS, 'rect', sq(60, 90), true, null)
    const s = { ...emptyScene(), walls_art: [big, small, plain] }
    expect(roomAt(s, { x: 30, y: 30 })?.id).toBe(small.id)
    expect(roomAt(s, { x: 10, y: 80 })?.id).toBe(big.id)
    expect(roomAt(s, { x: 70, y: 70 })?.id).toBe(big.id)
    expect(roomAt(s, { x: 150, y: 150 })).toBeNull()
    expect(newWall({ ...WALL_DEFAULTS, room: true }, 'line', sq(0, 10), false, null).room).toBe(false)
  })
})
