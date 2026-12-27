/** Сборка: один город на три случая. Случай задаёт темноту, бойцов и то, что стоит на улицах только в этот день. */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import type { BattlePlan, Fighter } from '../plan'
import { box } from '../strahd-village/kit'
import { ITEMS } from './furniture'
import { COLS, CRYPT, HATCH, OPEN, ROOMS, ROWS, STREET, WALL, walls, type Case } from './place'

export const local = (label: string, x: number, y: number, sheet = 'Обыватель', more: Fighter[4] = {}): Fighter => [
  label,
  x,
  y,
  'neutral',
  { sheet, on: STREET, ...more },
]
export const foe = (label: string, x: number, y: number, sheet: string, more: Fighter[4] = {}): Fighter => [
  label,
  x,
  y,
  'enemies',
  { sheet, on: STREET, ...more },
]
export const party = (...at: [number, number][]): Fighter[] =>
  ['Воин', 'Плут', 'Жрица', 'Волшебник'].map((n, i): Fighter => [n, ...at[i], 'party', { on: STREET }])
/** шестеро на настиле, по трое у каждых ворот */
export const PATROL: Fighter[] = (
  [
    [7.95, 22.4],
    [7.95, 12],
    [7.95, 38],
    [78.05, 22.4],
    [78.05, 12],
    [78.05, 38],
  ] as const
).map(([x, y], i): Fighter => [`Дозорный ${i + 1}`, x, y, 'neutral', { sheet: 'Страж', on: WALL }])
/** по двое у ворот, за решёткой */
export const GATE: Fighter[] = [
  local('Стражник 1', 77.7, 25.2, 'Страж'),
  local('Стражник 2', 77.7, 27, 'Страж'),
  local('Стражник 3', 8.3, 25.2, 'Страж'),
  local('Стражник 4', 8.3, 27, 'Страж'),
]

export const vallaki = (c: Case): BattlePlan => ({
  title: c.title,
  scene: { campaign: 'strahd', act: 4 },
  cols: COLS,
  rows: ROWS,
  offset: [0, 0],
  levels: [
    { id: CRYPT, name: 'Склеп', bottom_ft: -5, top_ft: 0 },
    { id: STREET, name: 'Улицы', bottom_ft: 0, top_ft: 12 },
    { id: WALL, name: 'Настил', bottom_ft: 12, top_ft: 30 },
  ],
  darkness: c.darkness,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: walls(c),
  rooms: [...ROOMS, ...(c.rooms ?? [])],
  paths: [],
  trees: '',
  bushes: '',
  items: { ...ITEMS, [STREET]: [...ITEMS[STREET], ...c.items] },
  fighters: c.fighters,
  sheets,
  open: OPEN,
  stairs: [
    ['На настил', box(7.5, 17.1, 1, 1), STREET, WALL],
    ['На улицу', box(7.5, 19.9, 1, 1), WALL, STREET],
    ['На настил', box(77.5, 17.1, 1, 1), STREET, WALL],
    ['На улицу', box(77.5, 19.9, 1, 1), WALL, STREET],
    ['В склеп', HATCH, STREET, CRYPT, true],
    ['В церковь', HATCH, CRYPT, STREET],
  ],
  exits: [
    { on: STREET, at: '1.4,26.4', label: 'На запад', dir: 270 },
    { on: STREET, at: '84.6,26.6', label: 'К Баровии', dir: 90 },
    { on: STREET, at: '39.4,1.2', label: 'К озеру', dir: 0 },
    { on: STREET, at: '62.3,1.2', label: 'К Вахтерхаусу', dir: 0 },
    { on: STREET, at: '34.1,48.8', label: 'К частоколу', dir: 180 },
    { on: STREET, at: '50.3,49', label: 'Кварталы', dir: 180 },
    { on: STREET, at: '61.6,19.6', label: '«Синяя Вода»', dir: 270 },
    { on: STREET, at: '33.6,37.8', label: 'Особняк барона', dir: 270 },
    { on: STREET, at: '60.9,40.6', label: 'Гробовщик', dir: 90 },
  ],
})
