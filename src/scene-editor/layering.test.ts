import { describe, expect, it } from 'vitest'
import type { BattleMap, MapObject } from '../maps/types'
import { bringUp, sendDown, settleNewObjects } from './layering'

const obj = (id: string, x: number, y: number, z = 0, over: Partial<MapObject> = {}): MapObject =>
  ({ id, name: 'Ящик', x, y, w: 50, h: 50, rotation: 0, z, ...over }) as MapObject
const map = (objects: MapObject[]) => ({ objects, lights: [] }) as unknown as BattleMap
const zOf = (m: BattleMap, id: string) => m.objects.find((o) => o.id === id)!.z

describe('слои объектов', () => {
  it('новый объект поверх другого встаёт выше него', () => {
    const before = map([obj('rug', 100, 100, 3, { w: 200, h: 150 })])
    const after = settleNewObjects(before, map([...before.objects, obj('table', 110, 90)]))
    expect(zOf(after, 'table')).toBe(4)
  })
  it('рядом, без пересечения — слой не меняется', () => {
    const before = map([obj('a', 100, 100, 3)])
    const after = settleNewObjects(before, map([...before.objects, obj('b', 160, 100)]))
    expect(zOf(after, 'b')).toBe(0)
  })
  it('другой этаж не в счёт', () => {
    const before = map([obj('a', 100, 100, 3, { level_id: 'l1' })])
    const after = settleNewObjects(before, map([...before.objects, obj('b', 100, 100, 0, { level_id: 'l2' })]))
    expect(zOf(after, 'b')).toBe(0)
  })
  it('факел получает свет, стол — нет; снятый свет не возвращается', () => {
    const before = map([])
    const after = settleNewObjects(before, map([obj('t', 0, 0, 0, { name: 'Настенный факел' }), obj('s', 500, 500, 0, { name: 'Стол' })]))
    expect(after.objects[0].light).toMatchObject({ enabled: true, bright_ft: 5, dim_ft: 15, flicker: true })
    expect(after.objects[1].light).toBeUndefined()
    const off = map([obj('t', 0, 0, 0, { name: 'Факел', light: null })])
    expect(settleNewObjects(map([]), off).objects[0].light).toBeNull()
  })
  it('наверх и назад — относительно пересекающихся', () => {
    const m = map([obj('a', 100, 100, 2), obj('b', 110, 100, 5), obj('c', 400, 400, 9)])
    expect(zOf(bringUp(m, 'a'), 'a')).toBe(6)
    expect(zOf(sendDown(m, 'b'), 'b')).toBe(1)
    expect(zOf(bringUp(m, 'c'), 'c')).toBe(10)
  })
})
