/**
 * Дом Вахтеров («Проклятие Страда», N4): приём у леди Фионы внизу, запертые комнаты наверху, скелеты и культ в подвале.
 * Днём сыновей леди дома нет. План – place.ts, обстановка – furniture.ts.
 */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import type { BattlePlan, Fighter } from '../plan'
import { box } from '../strahd-village/kit'
import { CELLAR_ITEMS, GROUND_ITEMS, UPPER_ITEMS } from './furniture'
import { CELLAR, CHAIRS, GROUND, ROOMS, UPPER, WALLS } from './place'

const who = (on: string, label: string, x: number, y: number, sheet = 'Обыватель Баровии', side: Fighter[3] = 'neutral', hidden = false): Fighter => [
  label,
  x,
  y,
  side,
  { on, sheet, ...(hidden && { hidden }) },
]
const CATS = [
  [1.5, 0.5],
  [3.5, 0.6],
  [2.5, 2],
  [4.3, 2.1],
  [-0.4, 2.7],
  [-1.4, 3.5],
  [-0.2, 4.3],
  [0.5, 1.9],
]
const BONES = [
  [7, 1.4],
  [8.3, 1.6],
  [8.1, 2.8],
  [8.4, 4.2],
  [7.7, 5.2],
  [9.4, 5.4],
  [6, 5.8],
  [8.5, 6.2],
]
const CULT = ['Юноша', 'Здоровяк', 'Невысокая', 'Девушка']
const BULKHEAD = box(10.05, 1.05, 0.9, 0.9)

const plan: BattlePlan = {
  title: 'Дом Вахтеров',
  scene: { campaign: 'strahd', act: 4 },
  cols: 27,
  rows: 14,
  offset: [9, 3],
  levels: [
    { id: CELLAR, name: 'Подвал', bottom_ft: -10, top_ft: 0 },
    { id: GROUND, name: 'Первый этаж', bottom_ft: 0, top_ft: 15 },
    { id: UPPER, name: 'Верхний этаж', bottom_ft: 15, top_ft: 30 },
  ],
  darkness: 0.35,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [CELLAR]: CELLAR_ITEMS, [GROUND]: GROUND_ITEMS, [UPPER]: UPPER_ITEMS },
  fighters: [
    ['Воин', 6, 9.2, 'party'],
    ['Плут', 7.1, 9.2, 'party'],
    ['Жрица', 6, 10.25, 'party'],
    ['Волшебник', 7.1, 10.25, 'party'],
    who(GROUND, 'Халик', 6.5, 6.5),
    who(GROUND, 'Дхавит', 8.4, 6.4),
    who(GROUND, 'Мадалена', 4.35, 1.3),
    who(GROUND, 'Амальтия', 5.5, 5.5),
    who(GROUND, 'Леди Фиона', 4.45, 3.5, 'Леди Фиона Вахтер'),
    who(GROUND, 'Эрнст', 0.75, 2.95, 'Шпион'),
    who(UPPER, 'Стелла', 4.45, 4.5, 'Стелла Вахтер'),
    ...CATS.map(([x, y], i) => who(UPPER, `Кошка ${i + 1}`, x, y, 'Кошка', 'neutral')),
    ...BONES.map(([x, y], i) => who(CELLAR, `Скелет ${i + 1}`, x, y, 'Скелет', 'enemies', true)),
    ...CULT.map((name, i) => who(CELLAR, name, CHAIRS[i + 1][0], CHAIRS[i + 1][1], 'Фанатик культа', 'enemies')),
    who(CELLAR, 'Маджесто', CHAIRS[0][0], CHAIRS[0][1], 'Бес', 'enemies', true),
  ],
  sheets,
  stairs: [
    ['Наверх, в холл', box(6.05, 2.05, 0.9, 0.9), GROUND, UPPER],
    ['Вниз, к вестибюлю', box(6.05, 3.05, 0.9, 0.9), UPPER, GROUND],
    ['Вниз, в подвал', box(5.05, 3.05, 0.9, 0.9), GROUND, CELLAR],
    ['Наверх, в чулан', box(5.05, 2.05, 0.9, 0.9), CELLAR, GROUND],
    ['Вниз, в подвал', BULKHEAD, GROUND, CELLAR],
    ['Наверх, в сад', BULKHEAD, CELLAR, GROUND],
  ],
  exits: [
    { on: GROUND, at: '-8.5,-2.2', label: 'В город', dir: 0 },
    { on: GROUND, at: '-8.5,10.2', label: 'Улица', dir: 180 },
  ],
}
export default plan
