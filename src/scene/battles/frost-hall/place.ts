/**
 * Ратуша Восточной Гавани («Иней Морозной Девы», акт 1): два этажа, чердак под крутой крышей и тюрьма в скале.
 * Клетка плана книги — 10 футов, здесь 5: дом 34 × 20 клеток, угол (0, 0). Один дом на три случая: день и два ограбления.
 */
import sheets from '../../../tools/quests/official/frost.sheets.json'
import { roofEdge, type BattlePlan, type Fighter, type Item, type Pts, type RoomRow, type WallRow } from '../plan'
import { ATTIC_ITEMS, CELLAR_ITEMS, GROUND_ITEMS, UPPER_ITEMS } from './furniture'

export const CELLAR = 'cellar'
export const GROUND = 'ground'
export const UPPER = 'upper'
export const ATTIC = 'attic'

const HOUSE = '0,0 34,0 34,20 0,20'
const NORTH_ROOF = '0,0 34,0 34,4 0,4'
const SOUTH_ROOF = '0,16 34,16 34,20 0,20'
/** площадка парадной лестницы и её марши: общая для двух этажей */
const PLATFORM = '6,8 8,8 8,4 10,4 10,16 8,16 8,12 6,12'

const outer = (on: string, pts: Pts, holes: WallRow['holes']): WallRow => ({ on, tex: 'I:walls/stone&wood1d', w: 30, closed: true, pts, holes })
const inner = (on: string, pts: Pts, holes?: WallRow['holes']): WallRow => ({ on, tex: 'I:walls/wallint2a', pts, holes })
const rock = (pts: Pts, holes?: WallRow['holes']): WallRow => ({ on: CELLAR, tex: 'I:walls/stones1b', w: 34, pts, holes })
const rail = (on: string, pts: Pts): WallRow => ({ on, tex: null, tint: '#4a3222', w: 9, ft: 3, see: true, pts })
/** линия на полу: ступень. Видно всем, никому не мешает */
const line = (on: string, pts: Pts, tint: string): WallRow => ({ on, tex: null, tint, w: 4, ft: 0, see: true, pass: true, pts })
/** ступени по n линий поперёк марша от края a до края b; across — марш идёт вдоль x */
const steps = (on: string, a: number, b: number, from: number, to: number, n: number, across = false, tint = '#2b1a10'): WallRow[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const k = (from + ((to - from) * i) / n).toFixed(2)
    return line(on, across ? `${k},${a} ${k},${b}` : `${a},${k} ${b},${k}`, tint)
  })

/** парадная лестница: на обоих этажах одна и та же */
const grand = (on: string): WallRow[] => [
  ...steps(on, 8, 12, 6, 8, 5, true),
  ...steps(on, 8, 10, 8, 6, 5),
  ...steps(on, 8, 10, 12, 14, 5),
  rail(on, '10,4 8,4 8,8 6,8'),
  rail(on, '6,12 8,12 8,16 10,16'),
]
const STONE_STEP = '#3d434b'

const WALLS: WallRow[] = [
  roofEdge(ATTIC, NORTH_ROOF),
  roofEdge(ATTIC, SOUTH_ROOF),

  // тюрьма
  rock('20,8 22,8 22,16'),
  rock('22,16 32,16', [[31, 16, 1.5, 'iron']]),
  rock('32,16 32,18 18,18', []),
  rock('24,16 24,10 32,10 32,16'),
  rock('20,8 20,16 18,16'),
  rock('18,12 18,16 14,16', [[16, 16, 1.5, 'iron']]),
  rock('10,12 14,12 14,16 10,16'),
  rock('14,12 18,12'),
  rock('10,8 14,8 14,12'),
  rock('10,6 10,16', [
    [10, 10, 1.5, 'iron'],
    [10, 14, 1.5, 'iron'],
  ]),
  rock('10,18 18,18', [
    [12, 18, 1.5, 'iron'],
    [16, 18, 1.5, 'iron'],
  ]),
  rock('8,18 10,18 10,22 18,22 18,18'),
  rock('14,18 14,22'),
  rock('8,6 8,20', [
    [8, 10, 1.5, 'iron'],
    [8, 14, 1.5, 'iron'],
    [8, 17.2, 1.5, 'iron'],
  ]),
  rock('8,8 4,8 4,20 8,20'),
  rock('4,12 8,12'),
  rock('4,16 8,16'),
  rock('8,6 4,6 4,0 14,0 14,6 10,6'),
  rock('8,6 10,6', [[9, 6, 1.5, 'iron']]),
  ...steps(CELLAR, 20, 22, 8.2, 12, 8, false, STONE_STEP),

  // первый этаж
  ...grand(GROUND),
  ...steps(GROUND, 32, 34, 14, 17.9, 9),
  rail(GROUND, '32,14 32,18 34,18'),
  ...steps(GROUND, 20, 22, 8.2, 12, 8, false, STONE_STEP),
  rail(GROUND, '20,8 22,8 22,12'),
  inner(GROUND, '10,0 10,20', [
    [10, 1.2, 1.4, 'wood'],
    [10, 18.8, 1.5, 'wood'],
  ]),
  inner(GROUND, '20,0 20,20', [
    [20, 3, 1.5, 'wood'],
    [20, 15, 1.5, 'wood'],
  ]),
  inner(GROUND, '10,6 20,6', [[18.5, 6, 1.5, 'wood']]),
  inner(GROUND, '10,10 20,10'),
  inner(GROUND, '16,6 16,10', [[16, 7.3, 1.5, 'wood']]),
  inner(GROUND, '22,0 22,6 34,6', [
    [25, 6, 1.5, 'wood'],
    [31, 6, 1.5, 'wood'],
  ]),
  inner(GROUND, '28,0 28,6'),
  outer(GROUND, HOUSE, [
    [0, 10, 3, 'double'],
    [21, 0, 1.5, 'wood'],
    [15, 0, 1, 'glass'],
    [25, 0, 1, 'glass'],
    [31, 0, 1, 'glass'],
    [15, 20, 1, 'glass'],
  ]),

  // второй этаж
  ...grand(UPPER),
  ...steps(UPPER, 32, 34, 14, 17.9, 9),
  rail(UPPER, '34,14 32,14 32,18 20,18'),
  ...steps(UPPER, 4, 6, 26, 30, 9, true),
  rail(UPPER, '26,4 30,4'),
  inner(UPPER, '10,0 10,20', [
    [10, 5, 1.5, 'wood'],
    [10, 15, 1.5, 'wood'],
  ]),
  inner(UPPER, '20,0 20,20', [
    [20, 5, 1.5, 'wood'],
    [20, 15, 1, 'glass'],
    [20, 19, 1.5, 'wood'],
  ]),
  inner(UPPER, '10,4 20,4', [[13, 4, 1.5, 'wood']]),
  inner(UPPER, '10,6 34,6', [
    [17, 6, 1.5, 'wood'],
    [23, 6, 1, 'glass'],
  ]),
  inner(UPPER, '10,12 20,12'),
  inner(UPPER, '30,0 30,6', [[30, 1.3, 1.5, 'wood']]),
  outer(UPPER, HOUSE, [
    [5, 0, 1, 'glass'],
    [15, 0, 1, 'glass'],
    [25, 0, 1, 'glass'],
    [0, 5, 1, 'glass'],
    [0, 15, 1, 'glass'],
    [5, 20, 1, 'glass'],
    [15, 20, 1, 'glass'],
    [34, 10, 1, 'glass'],
    [26, 20, 3, 'double'],
  ]),

  // чердак
  ...steps(ATTIC, 4, 6, 26, 30, 9, true),
  rail(ATTIC, '26,6 30,6'),
  inner(ATTIC, '0,8 26,8', [
    [5, 8, 1.5, 'wood'],
    [13, 8, 1.5, 'wood'],
    [21, 8, 1.5, 'wood'],
  ]),
  inner(ATTIC, '0,12 26,12', [
    [5, 12, 1.5, 'wood'],
    [13, 12, 1.5, 'wood'],
    [21, 12, 1.5, 'wood'],
  ]),
  ...[8, 18].flatMap((x) => [inner(ATTIC, `${x},4 ${x},8`), inner(ATTIC, `${x},12 ${x},16`)]),
  inner(ATTIC, '26,4 26,16', [[26, 10, 1.5, 'wood']]),
  outer(ATTIC, '0,4 34,4 34,16 0,16', [
    ...[3, 13, 23].flatMap((x): NonNullable<WallRow['holes']> => [
      [x, 4, 1, 'glass'],
      [x, 16, 1, 'glass'],
    ]),
    [0, 10, 1, 'glass'],
    [34, 6.9, 1, 'glass'],
    [34, 10, 1, 'glass'],
    [34, 14, 1, 'glass'],
  ]),
]

const F = {
  hall: 'I:patterns/normal/tiled_1b',
  office: 'I:patterns/normal/tiled_1c',
  planks: 'I:patterns/normal/wood_1a',
  dark: 'I:patterns/normal/wood_1c',
  worn: 'I:patterns/normal/wood_1b',
  parquet: 'I:patterns/normal/wood_5a',
  cell: 'I:patterns/normal/stone_tiles_1b',
  roof: 'D:patterns/normal/roof_blue',
  snow: 'S:terrain/ch_snow_base',
  street: 'I:patterns/normal/cobbles_1c',
}

const open = (name: string, on: string, pts: Pts, floor: string): RoomRow => [name, on, pts, floor, 1, false]
/** полоса мостовой в три клетки с неровным краем: снег сгребли */
const road = (from: number, to: number, mid: number, down = false): Pts => {
  const n = Math.round((to - from) * 2)
  const side = (d: number, seed: number) =>
    Array.from({ length: n + 1 }, (_, i): [number, number] => [
      from + i / 2,
      mid + d * (1.45 + 0.16 * Math.sin(i * 0.9 + seed) + 0.12 * Math.sin(i * 2.3 + seed * 2)),
    ])
  return [...side(-1, mid), ...side(1, mid + 2).reverse()].map(([a, b]) => (down ? `${b.toFixed(2)},${a}` : `${a},${b.toFixed(2)}`)).join(' ')
}
/** улица под снегом: от дверей к озеру и к площади снег растоптан до мостовой */
const street = (on: string): RoomRow[] => [
  open('Снег', on, '-6,-6 40,-6 40,26 -6,26', F.snow),
  ...[road(-6, 40, -3), road(-6, 40, 23), road(-6, 26, -3, true), road(-6, 0, 21, true), road(-6, 0, 10)].map((pts) => open('Улица', on, pts, F.street)),
]
/** снег на скате лежит у стены полосой с рваным краем */
const eaves = (y: number, dir: number): Pts => {
  const edge = Array.from(
    { length: 137 },
    (_, i) => `${i / 4},${(y + dir * (1 + 0.25 * Math.sin(i * 0.33) + 0.16 * Math.sin(i * 0.83 + 1) + 0.14 * Math.sin(i * 1.9))).toFixed(2)}`,
  )
  return ['0,' + y, ...edge, '34,' + y].join(' ')
}

const cell = (pts: Pts): RoomRow => ['Камера', CELLAR, pts, F.cell, 0.3]
const let_ = (name: string, pts: Pts, floor = F.worn): RoomRow => [name, ATTIC, pts, floor, 0.5]

const ROOMS: RoomRow[] = [
  ['Допросная', CELLAR, '4,0 14,0 14,6 4,6', F.cell, 0.15],
  ['Тюрьма', CELLAR, '8,6 10,6 10,16 20,16 20,8 22,8 22,16 32,16 32,18 8,18', F.cell, 0.2],
  ['Тюремный пост', CELLAR, '24,10 32,10 32,16 24,16', F.cell, 0.25],
  ...['4,8 8,8 8,12 4,12', '4,12 8,12 8,16 4,16', '4,16 8,16 8,20 4,20', '10,8 14,8 14,12 10,12', '10,12 14,12 14,16 10,16'].map(cell),
  ...['14,12 18,12 18,16 14,16', '10,18 14,18 14,22 10,22', '14,18 18,18 18,22 14,22'].map(cell),

  ...street(GROUND),
  ['Приёмная', GROUND, '0,0 10,0 10,20 0,20', F.hall, 0.35],
  ['Парадная лестница', GROUND, PLATFORM, F.planks, 0.4],
  ['Кабинет спикера', GROUND, '10,0 20,0 20,6 10,6', F.office, 0.3],
  ['Уборная', GROUND, '10,6 16,6 16,10 10,10', F.office, 0.2],
  ['Гардероб', GROUND, '16,6 20,6 20,10 16,10', F.office, 0.2],
  ['Кабинет администрации', GROUND, '10,10 20,10 20,20 10,20', F.office, 0.3],
  ['Зал с фигурой демона', GROUND, '20,0 22,0 22,6 34,6 34,20 20,20', F.hall, 0.3],
  ['Кладовка со стульями', GROUND, '22,0 28,0 28,6 22,6', F.office, 0.25],
  ['Архив', GROUND, '28,0 34,0 34,6 28,6', F.office, 0.25],
  ['Лестница на балкон', GROUND, '32,14 34,14 34,18 32,18', F.planks, 0.35],
  ['Лестница в подземелье', GROUND, '20,8 22,8 22,12 20,12', F.cell, 0.12],

  ...street(UPPER),
  // залы открыты вниз: тот же пол, но темнее
  ['Приёмная внизу', UPPER, '0,0 10,0 10,20 0,20', F.hall, 0.3],
  ['Парадная лестница', UPPER, PLATFORM, F.planks, 0.35],
  ['Зал с фигурой внизу', UPPER, '20,6 34,6 34,18 20,18', F.hall, 0.3],
  ['Лестница на балкон', UPPER, '32,14 34,14 34,18 32,18', F.planks, 0.3],
  ['Балкон с краном', UPPER, '20,18 34,18 34,20 20,20', F.planks, 0.35],
  ['Выдача разрешений на лов', UPPER, '10,0 20,0 20,4 10,4', F.planks, 0.3],
  ['Коридор', UPPER, '10,4 20,4 20,6 10,6', F.dark, 0.25],
  ['Суд мелких тяжб', UPPER, '10,6 20,6 20,12 10,12', F.parquet, 0.25],
  ['Комната собраний', UPPER, '10,12 20,12 20,20 10,20', F.planks, 0.3],
  ['Комната отдыха', UPPER, '20,0 30,0 30,6 20,6', F.planks, 0.3],
  ['Кладовка', UPPER, '30,0 34,0 34,6 30,6', F.dark, 0.2],

  ...street(ATTIC),
  open('Крыша, северный скат', ATTIC, NORTH_ROOF, F.roof),
  open('Крыша, южный скат', ATTIC, SOUTH_ROOF, F.roof),
  open('Снег на крыше', ATTIC, eaves(4, -1), F.snow),
  open('Снег на крыше', ATTIC, eaves(16, 1), F.snow),
  let_('Коридор', '0,8 26,8 26,12 0,12', F.dark),
  let_('Городская библиотека', '26,4 34,4 34,16 26,16', F.planks),
  let_('Комната внаём: склад', '0,4 8,4 8,8 0,8'),
  let_('Комната внаём', '8,4 18,4 18,8 8,8'),
  let_('Комната внаём', '18,4 26,4 26,8 18,8'),
  let_('Комната внаём', '0,12 8,12 8,16 0,16'),
  let_('Комната внаём: кабинет писателя', '8,12 18,12 18,16 8,16'),
  let_('Комната внаём', '18,12 26,12 26,16 18,16'),
]

/** четверо у входа с улицы */
export const PARTY: Fighter[] = [
  ['Воин', 2.5, 9.5, 'party'],
  ['Плут', 2.5, 10.5, 'party'],
  ['Жрица', 1.5, 8.5, 'party'],
  ['Волшебник', 1.5, 11.5, 'party'],
]
/** стража играет в карты в подземелье */
export const GUARDS: Fighter[] = [
  ['Стражник 1', 26.5, 13.5, 'neutral', { on: CELLAR, sheet: 'Воитель племени' }],
  ['Стражник 2', 28.5, 11.5, 'neutral', { on: CELLAR, sheet: 'Воитель племени' }],
  ['Стражник 3', 29.5, 13.5, 'neutral', { on: CELLAR, sheet: 'Воитель племени' }],
  ['Стражник 4', 27.5, 14.7, 'neutral', { on: CELLAR, sheet: 'Воитель племени' }],
]

export interface Case {
  title: string
  darkness: number
  /** что добавить к общей обстановке */
  cellar?: Item[]
  ground?: Item[]
  fighters: Fighter[]
}

export const hall = (c: Case): BattlePlan => ({
  title: c.title,
  scene: { campaign: 'frost', act: 1 },
  cols: 46,
  rows: 32,
  offset: [6, 6],
  levels: [
    { id: CELLAR, name: 'Тюрьма', bottom_ft: -15, top_ft: 0 },
    { id: GROUND, name: 'Первый', bottom_ft: 0, top_ft: 15 },
    { id: UPPER, name: 'Второй', bottom_ft: 15, top_ft: 30 },
    { id: ATTIC, name: 'Чердак', bottom_ft: 30, top_ft: 45 },
  ],
  darkness: c.darkness,
  ground: ['W:terrain/ch_stone_detail', '#5d6675'],
  seed: 1479,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: {
    [CELLAR]: [...CELLAR_ITEMS, ...(c.cellar ?? [])],
    [GROUND]: [...GROUND_ITEMS, ...(c.ground ?? [])],
    [UPPER]: UPPER_ITEMS,
    [ATTIC]: ATTIC_ITEMS,
  },
  fighters: c.fighters,
  sheets,
  stairs: [
    ['Наверх, к северной двери', '8,6 10,6 10,7 8,7', GROUND, UPPER],
    ['Вниз, в приёмную', '8,7.1 10,7.1 10,8 8,8', UPPER, GROUND],
    ['Наверх, к южной двери', '8,13 10,13 10,14 8,14', GROUND, UPPER],
    ['Вниз, в приёмную', '8,12 10,12 10,12.9 8,12.9', UPPER, GROUND],
    ['Наверх, на балкон', '32,17 34,17 34,18 32,18', GROUND, UPPER],
    ['Вниз, к фигуре', '32,15.8 34,15.8 34,16.9 32,16.9', UPPER, GROUND],
    ['Вниз, в тюрьму', '20,8 22,8 22,9 20,9', GROUND, CELLAR],
    ['Наверх, к фигуре', '20,8 22,8 22,9 20,9', CELLAR, GROUND],
    ['Наверх, в библиотеку', '29,4 30,4 30,6 29,6', UPPER, ATTIC],
    ['Вниз, в комнату отдыха', '27.9,4 28.9,4 28.9,6 27.9,6', ATTIC, UPPER],
  ],
  exits: [
    { on: GROUND, at: '0.9,10', label: 'Площадь', dir: 270 },
    { on: GROUND, at: '21,0.9', label: 'К озеру', dir: 0 },
    { on: GROUND, at: '9.1,1.2', label: 'Потайная дверь', dir: 90, secret: true },
    { on: UPPER, at: '26,19.2', label: 'Вниз, 15 фт', dir: 180 },
  ],
  open: [
    { lower: GROUND, upper: UPPER, hole: '0,0 10,0 10,20 0,20', gallery: PLATFORM },
    { lower: GROUND, upper: UPPER, hole: '20,6 34,6 34,18 20,18', gallery: '20,18 32,18 32,14 34,14 34,20 20,20' },
  ],
})
