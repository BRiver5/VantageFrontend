/**
 * Старая башня («Драконий Куш», акт 4): погреб с кругом телепортации, прихожая с круглым залом и лаборатория наверху.
 * Место одно на четыре сезона, меняются жильцы и кладка: index.ts (весна), summer.ts, autumn.ts, winter.ts.
 * Клетки плана: столб лестницы стоит серединой в (0.5, 0.5) на всех этажах, x вправо, y вниз.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import { roofEdge, type BattlePlan, type Fighter, type Item, type RoomRow, type WallRow } from '../plan'
import { PLACE_CELLAR, PLACE_GROUND, PLACE_UPPER, torches } from './furniture'
import { arc, CELLAR, GROUND, masonry, OUT, PORCH, ring, STAIR, UPPER, VAULT, walls, type Stone } from './walls'

export { CELLAR, GROUND, UPPER }

export interface Season {
  title: string
  darkness: number
  stone: Stone
  /** земля вокруг и улица перед дверью, снизу вверх */
  land: string[]
  street: string[]
  roof: string[]
  /** вечный огонь погашен преградой магии */
  dark?: boolean
  /** двор виден с обоих этажей */
  outside: Item[]
  cellar: Item[]
  ground: Item[]
  upper: Item[]
  fighters: Fighter[]
  exits?: BattlePlan['exits']
  stairs?: BattlePlan['stairs']
  rooms?: RoomRow[]
  walls?: WallRow[]
}

const F = {
  stone: 'I:patterns/normal/stone_tiles_1b',
  slab: 'I:patterns/normal/stone_tiles_1a',
  step: 'I:patterns/normal/stone_tiles_1c',
  planks: 'D:patterns/normal/planks_1d',
}
const MAP = '-11,-13 12,-13 12,8 -11,8'
/** улица идёт вдоль северного края, от неё дорожка к двери */
const STREET = '-11,-13 12,-13 12,-8.6 1.9,-8.6 1.6,-6.5 -0.6,-6.5 -0.9,-8.6 -11,-8.6'
/** соседние дома: за северо-восточным в комнате ждут NPC */
const HOUSES = ['6.4,-13 12,-13 12,-6 6.4,-6', '-11,3 -7.4,3 -7.4,8 -11,8']
const CIRCLE = arc(OUT, 0, 353)
const HEARTH = '-3.45,0.5 -2.8,0.5 -2.8,0 -2.1,0 -2.1,1.9 -2.8,1.9 -2.8,1.4 -3.45,1.4'

const rooms = (s: Season): RoomRow[] => {
  const light = s.dark ? 0.25 : 0.7
  return [
    ...[GROUND, UPPER].flatMap((on) => [
      ...s.land.map((f): RoomRow => ['Двор', on, MAP, f, 1, false]),
      ...s.street.map((f): RoomRow => ['Улица', on, STREET, f, 1, false]),
      ...HOUSES.flatMap((pts) => s.roof.map((f): RoomRow => ['Соседний дом', on, pts, f, 1, false])),
    ]),
    ['Прихожая', GROUND, '-2.4,-6.5 3.4,-6.5 3.4,-2.8 -2.4,-2.8', F.stone, light],
    ['Круглый зал', GROUND, CIRCLE, F.stone, light],
    ['Очаг', GROUND, HEARTH, F.slab, light],
    ['Лестница', GROUND, ring(0.8, STAIR, 228, 318), F.step, light],
    ['Лестница', GROUND, ring(0.8, STAIR, 52, 145), F.step, light],
    ...s.roof.map((f): RoomRow => ['Крыша прихожей', UPPER, PORCH, f, 1, false]),
    ...(s.rooms ?? []),
    ['Лаборатория', UPPER, CIRCLE, F.planks, light],
    ['Очаг', UPPER, HEARTH, F.slab, light],
    ['Лестница', UPPER, ring(0.8, STAIR, 52, 145), F.step, light],
    ['Погреб', CELLAR, VAULT, F.step, light - 0.1],
    ['Круг телепортации', CELLAR, '0,-5 2,-5 2,-3 1,-3 1,-2.5 0,-2.5', F.stone, light - 0.1],
    ...masonry(s.stone.fill),
  ]
}

export const tower = (s: Season): BattlePlan => ({
  title: s.title,
  scene: { campaign: 'heist', act: 4 },
  cols: 23,
  rows: 21,
  offset: [11, 13],
  levels: [
    { id: CELLAR, name: 'Погреб', bottom_ft: -15, top_ft: 0 },
    { id: GROUND, name: 'Первый', bottom_ft: 0, top_ft: 15 },
    { id: UPPER, name: 'Второй', bottom_ft: 15, top_ft: 30 },
  ],
  darkness: s.darkness,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: [
    roofEdge(UPPER, PORCH),
    ...walls(s.stone),
    ...[GROUND, UPPER].flatMap((on) => HOUSES.map((pts): WallRow => ({ on, tex: 'I:walls/bricks1c', w: 14, closed: true, pts }))),
    ...(s.walls ?? []),
  ],
  rooms: rooms(s),
  paths: [],
  trees: '',
  bushes: '',
  items: {
    [CELLAR]: [...PLACE_CELLAR(!s.dark), ...torches(CELLAR, !s.dark), ...s.cellar],
    [GROUND]: [...s.outside, ...PLACE_GROUND, ...torches(GROUND, !s.dark), ...s.ground],
    [UPPER]: [...s.outside, ...PLACE_UPPER, ...torches(UPPER, !s.dark), ...s.upper],
  },
  fighters: s.fighters,
  sheets,
  exits: [
    { on: GROUND, at: '-10.1,-10.8', label: 'Улица', dir: 270 },
    { on: GROUND, at: '5.4,-12.2', label: 'Улица', dir: 0 },
    { on: CELLAR, at: '1,-3.9', label: 'Портал', dir: 90, secret: true },
    ...(s.exits ?? []),
  ],
  // подъём начинается у входа и огибает столб с севера, спуск — с юга; переносит последняя ступень
  stairs: [
    ['Наверх, в лабораторию', ring(1, 1.85, 229, 250), GROUND, UPPER],
    ['Вниз, в погреб', ring(1, 1.85, 53, 74), GROUND, CELLAR],
    ['Вниз, в зал', ring(1, 1.85, 123, 144), UPPER, GROUND],
    ['Наверх, в зал', ring(1, 1.85, 123, 144), CELLAR, GROUND],
    ...(s.stairs ?? []),
  ],
})

/** герои подходят к двери с улицы */
export const PARTY: Fighter[] = [
  ['Воин', -0.5, -8.5, 'party'],
  ['Плут', 1.5, -8.5, 'party'],
  ['Жрица', -0.5, -9.5, 'party'],
  ['Волшебник', 1.5, -9.5, 'party'],
]
