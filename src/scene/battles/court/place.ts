/**
 * Здание суда («Драконий Куш», акт 4): наверху зал и кабинеты, внизу в склоне камеры, душевая и карета Дозора.
 * Летом это суд Портового округа (summer.ts), осенью — Дворцового (autumn.ts), план у обоих один.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import type { BattlePlan, Fighter, RoomRow } from '../plan'
import { LOWER, MAIN } from './furniture'
import { CELLS, HALL, masonry, UPPER_STREET, walls } from './walls'

export { CELLS, HALL }

const F = {
  hall: 'D:patterns/normal/planks_1d',
  pale: 'D:patterns/normal/planks_1b',
  tiles: 'I:patterns/normal/stone_tiles_1b',
}
const MAP = '-4,-4 20,-4 20,23 -4,23'

const rooms = (street: string): RoomRow[] => [
  // нижняя улица видна сверху, она в тени
  ['Нижняя улица', null, MAP, street, 1, false],
  ['Нижняя улица', HALL, MAP, 'S:terrain/ch_dirtdark_detail', 1, false],
  ['Верхняя улица', HALL, UPPER_STREET, street, 1, false],
  ['Здание суда', HALL, '0.5,0.5 14.6,0.5 14.6,10.5 15.5,10.5 15.5,19.5 0.5,19.5', F.pale, 0.5],
  ['Зал ожидания', HALL, '0.5,15 9,15 9,11 11,11 11,19.1 3,19.1 3,17 0.5,17', F.tiles, 0.6],
  ['Зал суда', HALL, '1,1 8,1 8,14 1,14', F.hall, 0.6],
  ['Кабинет судьи', HALL, '9,1 14.6,1 14.6,6 9,6', F.hall, 0.6],
  ['Подвал суда', CELLS, '2.9,0.9 15,0.9 15,11 15.6,11 15.6,13 15,13 15,19.2 11.9,19.2 11.9,11.2 4.9,11.2 4.9,6.1 2.9,6.1', F.tiles, 0.3],
  ['Комната для знати', CELLS, '12,11.1 15,11.1 15,19.1 12,19.1', F.hall, 0.4],
  ['Лестница', CELLS, '10,8.2 14,8.2 14,10.1 10,10.1', F.pale, 0.4],
  ...masonry,
]

export interface Season {
  title: string
  street: string
  fighters: Fighter[]
}
export const court = (s: Season): BattlePlan => ({
  title: s.title,
  scene: { campaign: 'heist', act: 4 },
  cols: 24,
  rows: 27,
  offset: [4, 4],
  levels: [
    { id: CELLS, name: 'Камеры', bottom_ft: -12, top_ft: -2 },
    { id: HALL, name: 'Суд', bottom_ft: 0, top_ft: 12 },
  ],
  darkness: 0.1,
  seed: 1492,
  walls,
  rooms: rooms(s.street),
  paths: [],
  trees: '',
  bushes: '',
  items: { [HALL]: MAIN, [CELLS]: LOWER },
  fighters: s.fighters,
  sheets,
  stairs: [
    ['Вниз, к камерам', '11.3,7.15 11.95,7.15 11.95,8 11.3,8', HALL, CELLS],
    ['Вниз, к комнате для знати', '11.3,8.4 11.95,8.4 11.95,9.9 11.3,9.9', HALL, CELLS],
    ['Наверх, в зал суда', '10.1,7.15 10.75,7.15 10.75,8 10.1,8', CELLS, HALL],
    ['Наверх, в зал ожидания', '10.1,8.4 10.75,8.4 10.75,9.9 10.1,9.9', CELLS, HALL],
  ],
  exits: [
    { on: HALL, at: '-3.2,13.2', label: 'Улица', dir: 270 },
    { on: CELLS, at: '18.8,2.5', label: 'Нижняя улица', dir: 90 },
    { on: CELLS, at: '18.8,12.5', label: 'Нижняя улица', dir: 90 },
  ],
})

export const party = (at: string): Fighter[] =>
  at.split(' ').map((p, i) => {
    const [x, y] = p.split(',').map(Number)
    return [['Воин', 'Плут', 'Жрица', 'Волшебник'][i], x, y, 'party']
  })
export const folk = (label: string, x: number, y: number, on = HALL, sheet = 'Обыватель'): Fighter => [label, x, y, 'neutral', { on, sheet }]

const POSTS: [number, number, string][] = [
  // у парадных дверей, у архивов, в зале суда
  [-1.5, 15, HALL],
  [-1.5, 17, HALL],
  [10.5, 14.6, HALL],
  [10.4, 18.3, HALL],
  [2, 7.5, HALL],
  [6.3, 7.5, HALL],
  // у служебного входа, в комнате для знати, у камер
  [16.6, 11.8, CELLS],
  [16.6, 13.2, CELLS],
  [14.4, 13.5, CELLS],
  [13.3, 17.8, CELLS],
  [5.5, 2.5, CELLS],
  [11, 6, CELLS],
]
/** те, кто на службе каждый день */
export const staff: Fighter[] = [
  ...POSTS.map(([x, y, on], i) => folk(`Страж ${i + 1}`, x, y, on, 'Страж')),
  folk('Ветеран 1', 12.6, 3.4, CELLS, 'Ветеран'),
  folk('Ветеран 2', 9.5, 3.5, CELLS, 'Ветеран'),
  folk('Секретарь', 9.3, 17.05),
  folk('Писарь 1', 12.5, 11.6),
  folk('Писарь 2', 14.5, 12.4),
]
