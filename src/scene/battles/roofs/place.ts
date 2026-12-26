/**
 * Погоня по крышам («Драконий Куш», акт 4). Плана в книге нет: карта собрана по таблице осложнений на с. 83.
 * Бегут с запада на восток. Крыши — высота 0, улица на 30 футов ниже: старт в комнате всегда на нуле.
 * Место одно на три сезона: summer.ts, autumn.ts, winter.ts.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import type { BattlePlan, Fighter, Item, Pts, RoomRow } from '../plan'
import { BELOW, ON_ROOFS } from './furniture'
import { houseRooms, houseWalls, LADDERS, ROOFS, STREET } from './houses'

export { ROOFS, STREET }

export interface Season {
  title: string
  darkness: number
  /** мостовая снизу вверх и чем притушить её при взгляде с крыш */
  street: string[]
  far?: string
  roofs: string[][]
  /** что летит с улицы и на чём скользят */
  thrown: string
  slippery: string
  /** куда бегут */
  goal: string
  rooms?: RoomRow[]
  above?: Item[]
  fighters: Fighter[]
}

const MAP: Pts = '-1,-1 55,-1 55,21 -1,21'
/** разрывы между домами и улица: сквозь них видно мостовую */
const GAPS: Pts[] = [
  '-1,8.6 8,8.6 9,7.6 9,-1 11,-1 11,8.4 18.6,8.4 18.6,8.6 25,8.6 26,7.6 26,-1 28,-1 28,7.8 36.5,8.6 36.5,-1 38.5,-1 38.5,8.8 43.6,8.8 46,6.6 46,-1 48,-1 48,8.6 55,8.6 55,11 -1,11',
  '7,11 9,11 9,21 7,21',
  '17,11 19,11 19,21 17,21',
  '29,11.4 36,11.8 36,21 34,21 34,12',
  '45,11 47,11 47,21 45,21',
]
const NONE: Pts = '0,0 0,0 0,0'
const danger = (at: Pts, label: string, dir = 90) => ({ on: ROOFS, at, label, dir, secret: true })

export const chase = (s: Season): BattlePlan => ({
  title: s.title,
  scene: { campaign: 'heist', act: 4 },
  cols: 56,
  rows: 22,
  offset: [1, 1],
  levels: [
    { id: STREET, name: 'Улица', bottom_ft: -30, top_ft: 0 },
    { id: ROOFS, name: 'Крыши', bottom_ft: 0, top_ft: 25 },
  ],
  darkness: s.darkness,
  ground: ['I:patterns/normal/cobbles_1c', '#8d8880'],
  seed: 1492,
  walls: houseWalls,
  rooms: [
    ...[STREET, ROOFS].flatMap((on) => s.street.map((f): RoomRow => ['Улица', on, MAP, f, 1, false])),
    // с крыш мостовая темнее: она на 30 футов ниже
    ['Улица', ROOFS, MAP, s.far ?? 'S:terrain/ch_dirtdark_detail', 1, false],
    ...houseRooms(s.roofs),
    ...LADDERS.map(({ deck }): RoomRow => ['Мостик', ROOFS, deck, 'D:patterns/normal/planks_1d', 1, false]),
    ...(s.rooms ?? []),
  ],
  paths: [],
  trees: '',
  bushes: '',
  items: { [STREET]: BELOW, [ROOFS]: [...ON_ROOFS, ...(s.above ?? [])] },
  fighters: [
    ['Воин', 4.5, 3, 'party'],
    ['Плут', 4.5, 4.6, 'party'],
    ['Жрица', 3.3, 3, 'party'],
    ['Волшебник', 3.3, 4.6, 'party'],
    ...s.fighters,
    ['Прохожий', 13.5, 9.8, 'neutral', { on: STREET, sheet: 'Обыватель' }],
    ['Торговка', 5, 9.8, 'neutral', { on: STREET, sheet: 'Обыватель' }],
    ['Возчик', 30, 10.2, 'neutral', { on: STREET, sheet: 'Обыватель' }],
  ],
  sheets,
  stairs: LADDERS.flatMap(({ zone }): BattlePlan['stairs'] => [
    ['Наверх, на крыши', zone, STREET, ROOFS],
    ['Вниз, на улицу', zone, ROOFS, STREET],
  ]),
  exits: [
    { on: ROOFS, at: '54.2,5', label: s.goal, dir: 90 },
    { on: ROOFS, at: '54.2,18', label: s.goal, dir: 90 },
    { on: STREET, at: '54.2,9.8', label: s.goal, dir: 90 },
    { on: STREET, at: '-0.3,9.8', label: 'Улица', dir: 270 },
    danger('10,4.8', 'Разрыв 10 фт'),
    danger('12,3', 'Выше на 10 фт'),
    danger('19.4,2', 'Ниже на 10 фт'),
    danger('16.9,5.9', 'Гнилая крыша'),
    danger('32,6.3', 'Гнилая крыша'),
    danger('24.4,17.5', 'Гнилая крыша'),
    danger('49.1,15.5', 'Гнилая крыша'),
    danger('29.4,5.6', 'Черепица едет', 180),
    danger('43.4,3.6', 'Птицы'),
    danger('53,14.8', 'Руны от воров'),
    danger('21.6,16.4', s.slippery),
    danger('39.8,14.6', s.slippery),
    danger('23.2,9.8', s.thrown, 0),
    danger('30.2,12.6', 'Ниже на 10 фт'),
    danger('37.4,11.9', 'Выше на 10 фт'),
  ],
  open: GAPS.map((hole, i) => ({ lower: STREET, upper: ROOFS, hole, gallery: i ? NONE : MAP })),
})
