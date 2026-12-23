import { describe, expect, it } from 'vitest'
import type { BattleMap, MapObject } from '../types'
import { emptyScene, type MapScene } from '../../scene/types'
import { familiesOf, mapScape, scapeLevels, tavernVolume } from './mapScape'

const obj = (name: string, x = 0, y = 0, extra: Partial<MapObject> = {}) => ({ id: `${name}${x}:${y}`, name, x, y, w: 50, h: 50, ...extra }) as MapObject
const map = (objects: MapObject[] = [], extra: Partial<BattleMap> = {}, scene: Partial<MapScene> = {}) =>
  ({
    id: 'm',
    grid: { kind: 'square', cell_px: 50, feet_per_cell: 5, cols: 40, rows: 40, offset_x: 0, offset_y: 0 },
    objects,
    walls: [],
    ambient: { level: 'bright', color: null },
    scene: { ...emptyScene(), ...scene },
    ...extra,
  }) as BattleMap
const weather = (kind: string, intensity: number) => ({ weather: { kind, intensity, wind: 0, wind_deg: 90 } }) as Partial<BattleMap>
const heard = (m: BattleMap, at = { x: 0, y: 0 }, busy: string[] = [], view?: number) =>
  [...scapeLevels(mapScape(m), { at, view }, m, familiesOf(busy)).values()].map((l) => l.source.title)

describe('звуки карты', () => {
  it('дождь, снег и сухая погода', () => {
    expect(heard(map([], weather('rain', 0.3)))).toEqual(['Тихий дождь'])
    expect(heard(map([], weather('rain', 0.9)))).toEqual(['Ливень'])
    expect(heard(map([], weather('snow', 0.8)))).toEqual(['Вой ветра 2'])
    expect(heard(map([], weather('fog', 0.8)))).toEqual([])
    expect(heard(map())).toEqual([])
  })

  it('камин слышен рядом и молчит вдали; погашенный и похожие слова — молчат', () => {
    const m = map([obj('Камин каменный')])
    expect(heard(m, { x: 60, y: 0 })).toEqual(['Огонь в очаге'])
    expect(heard(m, { x: 900, y: 0 })).toEqual([])
    expect(heard(map([obj('Камин', 0, 0, { light: { enabled: false } as MapObject['light'] })]))).toEqual([])
    expect(heard(map([obj('Печенье'), obj('Горный хрусталь'), obj('Деревянный стул')]))).toEqual([])
  })

  it('много огней — один голос, самый громкий', () => {
    expect(heard(map([obj('Факел', 10), obj('Факел', 20), obj('Костёр', 30), obj('Костёр', 40)]))).toEqual(['Костёр'])
  })

  it('то, что уже играет в атмосфере, карта не повторяет', () => {
    const m = map([obj('Костёр')], weather('snow', 0.8))
    expect(heard(m, { x: 0, y: 0 }, ['Вой ветра'])).toEqual(['Костёр'])
    expect(heard(m, { x: 0, y: 0 }, ['Метель 1', 'Огонь в очаге'])).toEqual([])
  })

  it('роща шумит, одно дерево — нет; ночью — сверчки', () => {
    const trees = [0, 1, 2, 3].map((i) => obj('', i * 50, 0, { biome_key: 'objects/trees_14d' }))
    expect(heard(map(trees))).toEqual(['Лес днём'])
    expect(heard(map(trees.slice(0, 1)))).toEqual([])
    expect(heard(map(trees, { ambient: { level: 'dark', color: null } }))).toEqual(['Сверчки ночью'])
  })

  it('река, а на уступе — водопад', () => {
    const water = {
      style: 'river' as const,
      strokes: [
        {
          id: 'w',
          points: [
            { x: 0, y: 500 },
            { x: 1900, y: 500 },
          ],
          radius: 60,
        },
      ],
    }
    const relief = { strokes: [{ id: 'r', points: [{ x: 1500, y: 500 }], radius: 400, height_ft: 20, mode: 'set' as const }] }
    expect(heard(map([], {}, { water }), { x: 300, y: 500 })).toEqual(['Ручей 1'])
    expect(heard(map([], {}, { water, relief }), { x: 1100, y: 500 })).toEqual(['Ручей 1', 'Водопад 1'])
  })

  it('стена глушит звук игроку, но не мастеру, который смотрит сверху', () => {
    const walls = [{ id: 'w', a: { x: 50, y: -100 }, b: { x: 50, y: 100 }, kind: 'wall', blocks: { sound: true } }] as unknown as BattleMap['walls']
    const m = map([obj('Камин')], { walls })
    const at = { x: 100, y: 0 }
    const volume = (view?: number) => scapeLevels(mapScape(m), { at, view }, m, new Set()).get('fire')!.volume
    expect(volume()).toBeLessThan(volume(400) / 2)
  })

  it('таверна: гул и музыка внутри, дождь под крышей тише', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 400, y: 400 },
      { x: 0, y: 400 },
    ]
    const m = map([], weather('rain', 0.9), { interiors: [{ id: 'i', points, light: 0.5, roof: true, name: 'Таверна' }] })
    const scape = mapScape(m)
    expect(heard(m, { x: 100, y: 100 })).toEqual(['Ливень', 'Гул таверны'])
    expect(tavernVolume(scape, { at: { x: 100, y: 100 } })).toBe(1)
    expect(tavernVolume(scape, { at: { x: 900, y: 100 } })).toBe(0)
    const rain = (x: number) => scapeLevels(scape, { at: { x, y: 100 } }, m, new Set()).get('rain')!.volume
    expect(rain(100)).toBeLessThan(rain(900) / 2)
  })
})
