import { describe, expect, it } from 'vitest'
import { blankMap } from '../maps/newMaps'
import { demoSceneMap } from './demo'
import { rebuildWalls } from './sceneWalls'

describe('rebuildWalls (как scene_walls.rebuild на сервере)', () => {
  it('демо: те же 54 стены, что строит сервер, дверь, окно и низкий забор', () => {
    const m = demoSceneMap(null, blankMap('Демо'))
    const walls = rebuildWalls([], m.scene)
    expect(walls).toHaveLength(54)
    expect(walls.filter((w) => w.kind === 'door')).toHaveLength(1)
    expect(walls.filter((w) => w.kind === 'window')).toHaveLength(1)
    expect(walls.filter((w) => w.height_ft === 3)).toHaveLength(1)
  })

  it('состояние двери переживает пересборку', () => {
    const m = demoSceneMap(null, blankMap('Демо'))
    const walls = rebuildWalls([], m.scene).map((w) => (w.kind === 'door' ? { ...w, door: { open: true, locked: false } } : w))
    expect(rebuildWalls(walls, m.scene).find((w) => w.kind === 'door')!.door!.open).toBe(true)
  })
})
