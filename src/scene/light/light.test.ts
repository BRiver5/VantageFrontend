import { describe, expect, it } from 'vitest'
import type { BattleMap, MapLight, MapObject, MapToken, MapWall } from '../../maps/types'
import { ambientRank, eyeSights, inSight, levelAt, litSources, segmentsAt } from './engine'
import { ambientColor, lightColor, parseHex, worldLight } from './lightmap'
import { eyeHeight, lineBlocked, objectPolygon, occludersOf } from './occluders'
import { computeVisibility, visibilityPolygon } from './visibility'

const wall = (over: Partial<MapWall> = {}): MapWall => ({
  id: 'w',
  a: { x: 50, y: -100 },
  b: { x: 50, y: 100 },
  kind: 'wall',
  height_ft: 10,
  base_ft: 0,
  blocks: { move: true, sight: true, light: true, sound: true },
  ...over,
})

const obj = (over: Partial<MapObject> = {}) =>
  ({ id: 'o', x: 0, y: 0, w: 10, h: 20, rotation: 0, z: 0, height_ft: 0, base_ft: 0, blocks_move: false, blocks_sight: false, blocks_light: false, hidden: false, ...over }) as MapObject

const light = (over: Partial<MapLight> = {}): MapLight => ({ id: 'l', x: 0, y: 0, elevation_ft: 0, bright_ft: 10, dim_ft: 10, angle: 360, rotation: 0, flicker: false, enabled: true, ...over })

const token = (id: string, x: number, y: number, over: Partial<MapToken> = {}): MapToken => ({ id, label: id, x, y, elevation_ft: 0, size: 1, rotation: 0, vision_mode: 'normal', senses: {}, flying: false, hidden: false, ...over })

const map = (over: Partial<BattleMap> = {}) =>
  ({
    grid: { kind: 'square', cell_px: 50, feet_per_cell: 5, cols: 20, rows: 20, offset_x: 0, offset_y: 0 },
    walls: [],
    objects: [],
    lights: [],
    tokens: [],
    ambient: { level: 'dark' },
    fog: { mode: 'auto', explored: [] },
    ...over,
  }) as unknown as BattleMap

describe('occluders', () => {
  it('контур объекта учитывает размер и поворот', () => {
    const flat = objectPolygon({ x: 0, y: 0, w: 10, h: 20, rotation: 0, scale: 2 })
    expect(Math.min(...flat.map((p) => p.x))).toBe(-10)
    expect(Math.max(...flat.map((p) => p.y))).toBe(20)
    const turned = objectPolygon({ x: 0, y: 0, w: 10, h: 20, rotation: 90 })
    expect(Math.round(Math.max(...turned.map((p) => p.x)))).toBe(10)
    expect(Math.round(Math.max(...turned.map((p) => p.y)))).toBe(5)
  })

  it('открытая дверь и окно не загораживают, объект без флагов — тоже', () => {
    const m = map({ walls: [wall({ kind: 'door', door: { open: true, locked: false } }), wall({ kind: 'window' })], objects: [obj()] })
    const occ = occludersOf(m)
    expect(occ.filter((o) => o.sight)).toHaveLength(0)
    expect(occ.filter((o) => o.move)).toHaveLength(1)
  })

  it('объект, закрывающий обзор, — четыре стены с его высотой', () => {
    const occ = occludersOf(map({ objects: [obj({ blocks_sight: true, height_ft: 3 })] }))
    expect(occ).toHaveLength(4)
    expect(occ[0]).toMatchObject({ sight: true, light: false, base: 0, top: 3 })
  })

  it('кэш по ссылкам на стены и объекты', () => {
    const m = map({ walls: [wall()] })
    expect(occludersOf(m)).toBe(occludersOf({ ...m }))
    expect(occludersOf(m)).not.toBe(occludersOf({ ...m, walls: [...m.walls] }))
  })

  it('низкая стена не мешает смотреть поверх', () => {
    const occ = occludersOf(map({ walls: [wall({ height_ft: 3 })] }))
    expect(lineBlocked({ x: 0, y: 0 }, { x: 100, y: 0 }, occ, 'sight', 5, 5)).toBe(false)
    expect(lineBlocked({ x: 0, y: 0 }, { x: 100, y: 0 }, occ, 'sight', 2, 2)).toBe(true)
    expect(segmentsAt(occ, 'sight', 5)).toHaveLength(0)
    expect(segmentsAt(occ, 'sight', 2)).toHaveLength(1)
    expect(segmentsAt(occ, 'sight', 2)).toBe(segmentsAt(occ, 'sight', 2))
  })

  it('глаза: рост 5 футов, крупные выше, плюс высота', () => {
    expect(eyeHeight({ elevation_ft: 0, size: 1 })).toBe(5)
    expect(eyeHeight({ elevation_ft: 10, size: 2 })).toBe(20)
    expect(eyeHeight({ elevation_ft: 0, size: 0.5 })).toBe(5)
  })
})

describe('visibility', () => {
  const segs = [{ a: { x: 50, y: -100 }, b: { x: 50, y: 100 } }]

  it('стена обрезает многоугольник', () => {
    const pts = computeVisibility({ x: 0, y: 0 }, 200, segs)
    // за стеной (в полосе её длины) — ничего; мимо её концов лучи идут дальше
    expect(Math.max(...pts.filter((p) => Math.abs(p.y) < 90).map((p) => p.x))).toBeLessThanOrEqual(50.001)
    expect(Math.min(...pts.map((p) => p.x))).toBeCloseTo(-200, 0)
  })

  it('конус: начинается в источнике и не выходит за сектор', () => {
    const pts = computeVisibility({ x: 0, y: 0 }, 100, [], { rotation: 0, angle: 90 })
    expect(pts[0]).toEqual({ x: 0, y: 0 })
    for (const p of pts.slice(1)) expect(Math.abs((Math.atan2(p.y, p.x) * 180) / Math.PI)).toBeLessThanOrEqual(45.01)
  })

  it('кэш: тот же список отрезков и место — тот же многоугольник', () => {
    expect(visibilityPolygon({ x: 1, y: 1 }, 100, segs)).toBe(visibilityPolygon({ x: 1, y: 1 }, 100, segs))
  })
})

describe('engine', () => {
  it('уровень окружения — темнее из уровня карты и темноты', () => {
    expect(ambientRank('bright', 0)).toBe(2)
    expect(ambientRank('bright', 0.5)).toBe(1)
    expect(ambientRank('dim', 0.9)).toBe(0)
  })

  it('levelAt: ярко у источника, тускло дальше, темно за стеной и под тьмой', () => {
    // 10 футов = 100 px ярко, ещё 100 px тускло
    const m = map({ lights: [light()], walls: [wall({ a: { x: -150, y: -100 }, b: { x: -150, y: 100 } })] })
    const srcs = litSources(m, 0, new Map(), 0, true)
    expect(levelAt(m, srcs, { x: 50, y: 0 }, 0, 0)).toBe(2)
    expect(levelAt(m, srcs, { x: 150, y: 0 }, 0, 0)).toBe(1)
    expect(levelAt(m, srcs, { x: 250, y: 0 }, 0, 0)).toBe(0)
    expect(levelAt(m, srcs, { x: -180, y: 0 }, 0, 0)).toBe(0)
    const dark = map({ lights: [light(), light({ id: 'n', negative: true, x: 50, y: 0, bright_ft: 2, dim_ft: 0 })] })
    expect(levelAt(dark, litSources(dark, 0, new Map(), 0, true), { x: 50, y: 0 }, 0, 0)).toBe(0)
  })

  it('направленный свет светит только в своём секторе', () => {
    const m = map({ lights: [light({ angle: 60, rotation: 0 })] })
    const srcs = litSources(m, 0, new Map(), 0, true)
    expect(levelAt(m, srcs, { x: 50, y: 0 }, 0, 0)).toBe(2)
    expect(levelAt(m, srcs, { x: -50, y: 0 }, 0, 0)).toBe(0)
  })

  it('выключенный по темноте и прикреплённый к пропавшему жетону не горят', () => {
    const m = map({ lights: [light({ darkness_min: 0.5, darkness_max: 1 }), light({ id: 'a', attached_to: 'gone' })] })
    expect(litSources(m, 0, new Map(), 0, true)).toHaveLength(0)
  })

  it('обзор: с высоты видно поверх забора', () => {
    const fence = wall({ height_ft: 6 })
    const low = token('a', 0, 0)
    const high = token('b', 0, 0, { elevation_ft: 10 })
    const vw = { isDm: false, asPlayer: false, eyes: ['a', 'b'] } as never
    const [sa, sb] = eyeSights(map({ walls: [fence], tokens: [low, high] }), vw, (t) => t)!
    expect(inSight([sa], { x: 100, y: 0 })).toBe(false)
    expect(inSight([sb], { x: 100, y: 0 })).toBe(true)
  })

  it('этажи: глаза считаются от пола этажа, стены верхнего этажа и подвала не прозрачны', () => {
    const levels = [
      { id: 'cellar', name: 'Подвал', bottom_ft: -10, top_ft: 0 },
      { id: 'g', name: 'Первый', bottom_ft: 0, top_ft: 20 },
      { id: 'up', name: 'Второй', bottom_ft: 20, top_ft: 35 },
    ]
    const vw = { isDm: true, asPlayer: true, eyes: ['a'] } as never
    for (const elevation_ft of [-10, 0, 20]) {
      const s = eyeSights(map({ levels, walls: [wall({ height_ft: 20 })], tokens: [token('a', 0, 0, { elevation_ft })] }), vw, (t) => t)!
      expect(inSight(s, { x: 100, y: 0 })).toBe(false)
      expect(inSight(s, { x: 20, y: 0 })).toBe(true)
    }
  })

  it('свой жетон на другом этаже: здесь ничего не видно; своих нет совсем — без тумана', () => {
    const here = map({ tokens: [token('orc', 0, 0)] })
    expect(eyeSights(here, { isDm: false, eyes: ['a'] } as never, (t) => t)).toEqual([])
    expect(eyeSights(here, { isDm: false, eyes: [] } as never, (t) => t)).toBeNull()
  })

  it('мастер без режима игрока — без тумана', () => {
    expect(eyeSights(map({ tokens: [token('a', 0, 0)] }), { isDm: true, asPlayer: false, eyes: ['a'] } as never, (t) => t)).toBeNull()
  })
})

describe('lightmap colors', () => {
  it('без сцены день белый, ночь — цвет темноты', () => {
    expect(worldLight(null)).toEqual([255, 255, 255])
    expect(ambientColor(null, 0, 0)).toEqual([255, 255, 255])
    const night = ambientColor(null, 1, 1)
    expect(night[2]).toBeGreaterThan(night[0])
    expect(Math.max(...night)).toBeLessThan(40)
  })

  it('мировой свет сцены: цвет × яркость', () => {
    const w = { light_color: '#ff8000', light_intensity: 0.5, indirect: 0.5, sky_intensity: 1, wind_strength: 0, shadow_angle: 0, shadow_length: 0 }
    expect(worldLight(w)).toEqual([128, 64, 0])
  })

  it('цвет источника — от белого к его цвету', () => {
    expect(lightColor({ color: null })).toEqual([255, 255, 255])
    expect(lightColor({ color: '#ff0000', color_intensity: 1.25 })).toEqual([255, 0, 0])
    expect(parseHex('nope', [1, 2, 3])).toEqual([1, 2, 3])
  })

  it('огонь тёплый: янтарный, а не белый с налётом', () => {
    const [r, g, b] = lightColor({ color: '#ff9a48', animation: 'torch', flicker: true })
    expect(r).toBe(255)
    expect(g).toBeLessThan(190)
    expect(b).toBeLessThan(130)
    // без цвета огонь всё равно тёплый
    expect(lightColor({ color: null, flicker: true })[2]).toBeLessThan(140)
    // обычная лампа по-прежнему почти белая
    expect(lightColor({ color: '#ff9a48' })[2]).toBeGreaterThan(150)
  })
})
