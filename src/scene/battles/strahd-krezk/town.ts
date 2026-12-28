/** Сборка: одна деревня на два случая. Случай задаёт темноту и бойцов. */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import type { BattlePlan, Fighter } from '../plan'
import { box } from '../strahd-village/kit'
import { ITEMS } from './furniture'
import { CELLAR, COLS, LADDERS, OPEN, ROOMS, ROWS, STREET, WALL, WALLS } from './place'

type XY = [number, number]
export const local = (label: string, x: number, y: number, sheet = 'Обыватель', more: Fighter[4] = {}): Fighter => [
  label,
  x,
  y,
  'neutral',
  { sheet, on: STREET, ...more },
]
export const party = (...at: XY[]): Fighter[] => ['Воин', 'Плут', 'Жрица', 'Волшебник'].map((n, i): Fighter => [n, ...at[i], 'party', { on: STREET }])
export const ANNA = local('Анна Крезкова', 27.6, 43.2, 'Дворянин')
/** S2: четверо на стене у ворот и двое лучников в башнях; дальше по одному на 300 футов */
export const WATCH: Fighter[] = [
  ...(
    [
      [20.6, 49.35],
      [23.6, 49.35],
      [41, 49.35],
      [43, 49.35],
    ] as XY[]
  ).map(([x, y], i) => local(`Стражник ${i + 1}`, x, y, 'Страж', { on: WALL })),
  local('Лучник 1', 29, 50.8, 'Разведчик Баровии', { on: WALL }),
  local('Лучница 2', 35, 50.8, 'Разведчик Баровии', { on: WALL }),
  local('Дозорный на западе', 4.65, 26, 'Страж', { on: WALL }),
  local('Дозорный на севере', 20, 4.65, 'Страж', { on: WALL }),
  local('Дозорный на востоке', 48.35, 39.6, 'Страж', { on: WALL }),
]

/** площадка у стены: половина под подъём, половина под спуск */
const ladder = ([x, y]: XY, i: number): NonNullable<BattlePlan['stairs']> => {
  const [up, down] =
    i < 2 ? [box(x + 0.05, y - 0.5, 0.9, 1), box(x + 1.05, y + 0.05, 0.9, 0.9)] : [box(x + 1, y + 0.05, 1, 0.9), box(x + 0.5, y + 1.05, 0.9, 0.9)]
  return [
    ['На стену', up, STREET, WALL],
    ['Вниз, в деревню', down, WALL, STREET],
  ]
}

export const krezk = (c: Pick<BattlePlan, 'title' | 'darkness' | 'fighters'>): BattlePlan => ({
  title: c.title,
  scene: { campaign: 'strahd', act: 5 },
  cols: COLS,
  rows: ROWS,
  offset: [0, 0],
  levels: [
    { id: CELLAR, name: 'Погреб', bottom_ft: -10, top_ft: 0 },
    { id: STREET, name: 'Деревня', bottom_ft: 0, top_ft: 20 },
    { id: WALL, name: 'Стена', bottom_ft: 20, top_ft: 40 },
  ],
  darkness: c.darkness,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 140,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: ITEMS,
  fighters: c.fighters,
  sheets,
  open: OPEN,
  stairs: [
    ...LADDERS.flatMap(ladder),
    ['В винный погреб', box(27.35, 45.45, 0.9, 0.9), STREET, CELLAR],
    ['В дом', box(27.35, 45.45, 0.9, 0.9), CELLAR, STREET],
  ],
  exits: [
    { on: STREET, at: '1.2,62.5', label: 'К туману', dir: 270 },
    { on: STREET, at: '58.6,63', label: 'К Валлаки', dir: 90 },
    { on: STREET, at: '58.4,3.3', label: 'К аббатству', dir: 90 },
    { on: STREET, at: '13.9,8.9', label: 'Под беседкой', dir: 180, secret: true },
    { on: STREET, at: '15.9,44.1', label: 'Гробы пусты', dir: 0, secret: true },
  ],
})
