import { describe, expect, it } from 'vitest'
import { openingPass, openingPatches } from './openingLight'
import type { DoorSlot, MapScene, SceneWall } from '../types'

const room = {
  id: 'r',
  points: [
    { x: 0, y: 0 },
    { x: 200, y: 0 },
    { x: 200, y: 200 },
    { x: 0, y: 200 },
  ],
  light: 0.1,
}
const wall = (doors: DoorSlot[]): SceneWall => ({
  id: 'w',
  shape: 'rect',
  points: [
    { x: 0, y: 0 },
    { x: 200, y: 0 },
    { x: 200, y: 200 },
    { x: 0, y: 200 },
  ],
  closed: true,
  width: 10,
  decor: [],
  blocks: { move: true, sight: true, light: true, sound: true },
  height_ft: 10,
  doors,
  z: 0,
})
const scene = (doors: DoorSlot[]) => ({ walls_art: [wall(doors)] }) as unknown as MapScene
// верхняя стена: 0..200 из 800 по периметру
const slot = (kind: DoorSlot['kind'], over: Partial<DoorSlot> = {}): DoorSlot => ({ id: 'd', kind, from_t: 80 / 800, to_t: 120 / 800, ...over })

describe('свет через проёмы', () => {
  it('закрытая дверь не пропускает, открытая и стекло — да', () => {
    expect(openingPass(slot('door'))).toBe(0)
    expect(openingPass(slot('door', { open: true }))).toBeGreaterThan(0.9)
    expect(openingPass(slot('window'))).toBeGreaterThan(0)
    expect(openingPass(slot('window', { style: 'shutters' }))).toBe(0)
  })
  // солнце светит внутрь (вниз, y растёт): 10 px на фут, длина теней 1 → 5 × 2 = 10 px на фут высоты
  const beam = (d: DoorSlot, angle = 90, len = 1) => openingPatches(scene([d]), [room], angle, 1, len, 10)
  it('дверь — луч от порога до проекции верха, окно — от подоконника', () => {
    const [, door] = beam(slot('door', { open: true }))
    const [, win] = beam(slot('window', { open: true }))
    expect(door.near.y).toBeLessThan(10)
    expect(door.far.y - door.near.y).toBeCloseTo(7 * 10, 0)
    expect(win.near.y).toBeCloseTo(5 + 3 * 10, 0)
    expect(win.far.y).toBeCloseTo(5 + 6 * 10, 0)
  })
  it('низкое солнце (вечер) — луч длиннее', () => {
    const [, noon] = beam(slot('door', { open: true }), 90, 0.4)
    const [, evening] = beam(slot('door', { open: true }), 90, 1.8)
    expect(evening.far.y - evening.near.y).toBeGreaterThan((noon.far.y - noon.near.y) * 4)
  })
  it('солнце с другой стороны — только рассеянный свет у проёма', () => {
    const away = beam(slot('door', { open: true }), 270)
    expect(away).toHaveLength(1)
    expect(away[0].fade).toBe(1)
    expect(away[0].far.y - away[0].near.y).toBeLessThan(40 * 0.6)
  })
  it('косой луч сдвигается вдоль стены', () => {
    const [, straight] = beam(slot('door', { open: true }), 90)
    const [, slanted] = beam(slot('door', { open: true }), 45)
    expect(slanted.far.x - slanted.near.x).toBeGreaterThan(straight.far.x - straight.near.x + 10)
  })
  it('без крыши — нет пятна', () => {
    expect(openingPatches(scene([slot('door', { open: true })]), [{ ...room, roof: false }], 90, 1, 1, 10)).toHaveLength(0)
  })
})
