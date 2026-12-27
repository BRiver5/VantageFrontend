/** Обстановка Шпиля по этажам. Поворот: 0° – верх рисунка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import type { Item, Look } from '../plan'
import { polar } from './walls'

const flat = (name: string): Look => ({ name, flat: true, z: 1 })
const small = (name: string): Look => ({ name, z: 4 })
const waist = (name: string): Look => ({ name, ft: 3, move: true })

/** вещь спинкой к наружной стене: место в полярных координатах */
const out = (ref: string, r: number, a: number, look: Look): Item => [ref, ...polar(r, a), a + 90, look]
/** вещь у перегородки под углом a, отступив на d; side 1 – по часовой стрелке от неё, -1 – против */
const by = (ref: string, r: number, a: number, side: 1 | -1, d: number, look: Look): Item => {
  const [x, y] = polar(r, a)
  const [nx, ny] = polar(d, a + 90 * side)
  return [ref, x + nx, y + ny, side === 1 ? a + 180 : a, look]
}

/** комната на двоих: кровати, камин, уборная, сундуки, гобелен. quiet – перегородка без двери рядом */
const quarters = (from: number, to: number, r: number, spread: number, quiet: 'from' | 'to', color: string): Item[] => {
  const mid = (from + to) / 2
  const [q, qs, d, ds] = quiet === 'from' ? ([from, 1, to, -1] as const) : ([to, -1, from, 1] as const)
  return [
    out(`D:bed_1${color}`, r - 0.95, mid - spread, { ...waist('Кровать рыцаря'), ft: 2, scale: 0.78 }),
    out(`D:bed_1${color}`, r - 0.95, mid + spread, { ...waist('Кровать рыцаря'), ft: 2, scale: 0.78 }),
    by('D:fireplace_2c', r - 2.1, q, qs, 0.42, { name: 'Камин', ft: 3, scale: 0.9, light: 5, steady: true }),
    by('D:toilet_3c', r - 0.65, q, qs, 0.45, { name: 'Уборная', ft: 2, scale: 0.8 }),
    by('D:chest_2c', r - 0.65, d, ds, 0.4, { name: 'Запертый сундук: на 1к100 зм и плащ с перьями', ft: 2 }),
    by('D:chest_2c', r - 1.6, d, ds, 0.4, { name: 'Запертый сундук: на 1к100 зм и плащ с перьями', ft: 2 }),
  ]
}

const bush = (kind: string, x: number, y: number, scale = 1): Item => [`N:bush_${kind}`, x, y, x * 40, { name: 'Куст', ft: 3, scale }]
const boulder = (n: number, x: number, y: number, size: number, rot: number): Item => [
  `N:rock_stone_${n}`,
  x,
  y,
  rot,
  { name: 'Валун', size: [size * 0.8, size], ft: 3, move: true },
]
const crate = (kind: string, x: number, y: number, rot: number): Item => [`D:crate_${kind}`, x, y, rot, { ...waist('Припасы'), scale: 0.9 }]
const hay = (x: number, y: number, rot: number): Item => ['S:hay_stack_01', x, y, rot, { ...waist('Тюк соломы'), scale: 0.95 }]

const STALLS = Array.from({ length: 12 }, (_, i) => i * 30 + 15)
export const IN_STABLES: Item[] = [
  hay(...polar(2.9, 48), 138),
  hay(...polar(2.95, 80), 170),
  hay(...polar(2.7, 66), 156),
  hay(...polar(2.95, 228), 318),
  crate('1a', ...polar(2.9, 270), 8),
  crate('2a', ...polar(3.05, 292), 25),
  crate('1b', ...polar(2.85, 312), 50),
  ['D:barrel_3b', ...polar(3.2, 122), 0, { ...waist('Бочка воды'), scale: 0.9 }],
  ['D:barrel_3a', ...polar(3.15, 141), 0, { ...waist('Бочка овса'), scale: 0.9 }],
  ['B:Sack_Pile_01', ...polar(3, 340), 20, { name: 'Мешки с кормом', ft: 2 }],
  ...STALLS.flatMap((a): Item[] => [
    ['S:hay_stack_02', ...polar(5.1, a + 9.5), a, { name: 'Солома', ft: 1, scale: 1.1 }],
    ['D:clothing_rubble_7a', ...polar(4.8, a - 10), a + 60, { ...small('Упряжь, стек и седло'), scale: 1.3 }],
  ]),
  boulder(38, 10.7, 0.6, 1.4, 20),
  boulder(33, -8.9, 2.6, 0.9, 80),
  bush('6b', 9.6, -4.6, 0.9),
  bush('8a', -8.7, -4.3, 0.8),
  bush('7a', 9.1, 4.2, 0.8),
]

const HERB = ['a', 'b'] as const
/** ящик с цветами; rot 90 – вдоль стены */
const planter = (x: number, y: number, rot: number, i: number): Item[] => [
  ['D:flower_pot_3a', x, y, rot, { ...waist('Ящик с цветами'), size: [2, 0.7] }],
  [`D:flowers_9${HERB[i % 2]}`, x, y, rot, { ...small('Цветы'), size: [1.85, 0.75] }],
]
const POTS: [ref: string, x: number, y: number][] = [
  ['4a', 4.5, 0.1],
  ['4b', 5.8, 0],
  ['3a', 4, -2.4],
  ['3b', 4.1, 2.9],
  ['4a', 3.7, 5.2],
  ['4b', 4.6, -4.1],
]
const HANGING: [x: number, y: number][] = [
  [3.2, -1.9],
  [5, -1.4],
  [4.9, 1.6],
  [3.4, 4],
]
const RACK: Look = { name: 'Стойка: длинные мечи', ft: 3, move: true, scale: 0.8 }
const ARMOR: Look = { name: 'Чешуйчатый доспех и шлем на подставке', ft: 5, move: true, scale: 0.85 }
export const IN_FIRST: Item[] = [
  // уступ с тропой
  ['B:Pillar_Wall_Wood_01', -13.6, -2, 0, { name: 'Деревянный столб', ft: 7, size: [0.4, 0.4] }],
  ['B:Bell_Swing_2', -13.2, -2, 0, { name: 'Бронзовый колокол', z: 5, scale: 0.9 }],
  boulder(38, -17.6, 3.4, 1.6, 30),
  boulder(35, -15.6, 6.4, 1.4, 100),
  boulder(33, -14, -6.6, 1.1, 20),
  bush('7b', -16.5, -5.9, 1.2),
  bush('8b', -18.9, -4.4, 1.3),
  bush('9a', -17.9, 7.7, 1.3),
  bush('6a', -14.7, 3.4, 0.9),

  // передняя: орёл-таран
  ['D:statue_48a', -3.6, 0, 90, { name: 'Деревянный орёл со стальной головой на цепях', z: 6, size: [2.3, 1.5], tint: '#b5895a' }],
  ['B:Chain_Broken_08', -3.2, -0.85, 20, { ...small('Цепь орла'), z: 7 }],
  ['B:Chain_Broken_08', -3.2, 0.85, 340, { ...small('Цепь орла'), z: 7 }],
  ['B:Lever_02', -2.45, -1.5, 90, { name: 'Рычаг: пускает орла', z: 3, scale: 1.2 }],

  // оружейная
  ['D:weapon_rack', -2.55, 3.5, 90, RACK],
  ['D:weapon_rack', -2.55, 5.2, 90, RACK],
  ['B:Armor_Stand_Knight_01', -6.2, 2.6, 270, ARMOR],
  ['B:Armor_Stand_Knight_01', -5.7, 3.6, 255, ARMOR],
  ['B:Armor_Stand_Knight_01', -4.3, 5.1, 215, ARMOR],
  ['B:Armor_Stand_Knight_01', -3.6, 5.7, 205, ARMOR],
  ['B:Bow_02', -4.9, 2.4, 90, small('Длинные луки')],
  ['B:Weapons_Shield_Round_01', -4.5, 3.4, 30, { ...small('Щиты'), z: 3 }],

  // комната послушников: двухъярусные кровати
  ...(
    [
      [-1.5, 4],
      [-1.5, 5.9],
      [1.4, 4],
      [1.4, 5.9],
    ] as const
  ).flatMap(([x, y]): Item[] => [
    ['D:bed_6c', x, y, 0, { ...waist('Двухъярусная кровать'), scale: 0.8 }],
    ['M:bed_frame_2c', x, y, 0, { name: 'Верхний ярус', z: 4, size: [1, 1.7] }],
  ]),
  ['D:chest_2a', 0, 6.6, 180, { name: 'Сундук с робами', ft: 2 }],

  // кухня
  ['B:Oven_Round_02', -3.2, -5.7, 330, { name: 'Кирпичная печь', ft: 5, move: true, scale: 0.72, light: 10, steady: true }],
  ['M:cauldron_2b', -1.6, -4.1, 0, { name: 'Дымящийся котёл', ft: 3, move: true, scale: 1.45, light: 5, steady: true }],
  ['B:Table_Mid_01', 0.2, -5.7, 0, waist('Стол с овощами')],
  ['B:Sack_Fruit_02', 0.2, -6.2, 0, small('Овощи')],
  ['I:knife_3a', 0.3, -5.2, 40, small('Кухонный нож')],
  ['D:shelf_3a', -4.4, -2.35, 180, { name: 'Полка: дюжина буханок', ft: 5, scale: 0.9 }],
  ['I:bread_1a', -5.2, -2.4, 10, small('Хлеб')],
  ['I:bread_1a', -4.4, -2.4, 80, small('Хлеб')],
  ['I:bread_1a', -3.6, -2.4, 30, small('Хлеб')],
  ['D:shelf_1a', 1.6, -5.9, 90, { name: 'Полка с посудой', ft: 5, scale: 0.8 }],
  ['B:Sack_Tied_Upright_01', -5.4, -3.6, 0, { name: 'Мешок муки', ft: 2 }],
  ['B:Sack_Tied_Upright_02', -5, -4.4, 30, { name: 'Мешок крупы', ft: 2 }],
  ['B:Sack_Pile_01', -5.9, -3, 60, { name: 'Мешки', ft: 2 }],

  // солярий
  ...planter(2.75, -2.9, 90, 0),
  ...planter(2.75, -0.7, 90, 1),
  ...planter(2.75, 3, 90, 0),
  ...planter(2.75, 5, 90, 1),
  ...planter(6.15, -2.2, 72, 1),
  ...planter(6.15, 2.2, 108, 0),
  ...planter(4.9, -2.9, 30, 0),
  ...planter(5, 3.3, 150, 1),
  ...POTS.map(([ref, x, y]): Item => [`D:plant_${ref}`, x, y, x * 50, { name: 'Куст в горшке', ft: 3 }]),
  ...HANGING.map(([x, y]): Item => ['D:plant_9a', x, y, y * 70, { name: 'Вьюн в подвесной корзине', z: 6, scale: 1.2, tint: '#c9a0c4' }]),
  ['D:barrel_3b', 2.8, -6, 0, waist('Бочка свежей воды')],
  ['D:barrel_3b', 3.6, -5.7, 40, waist('Бочка свежей воды')],
  ['D:barrel_3b', 3.4, 6, 20, waist('Бочка свежей воды')],
]

const HEADS: [ref: string, a: number, name: string][] = [
  ['B:Mounted_MonsterHead_01', 10, 'Голова грифона'],
  ['D:mounted_head_2b', 350, 'Голова виверны'],
  ['D:mounted_head_8a', 57, 'Голова мантикоры'],
  ['B:Mounted_MonsterHead_01', 303, 'Голова совомедведя'],
]
const FEAST: number[] = [-26, -9, 9, 26]
export const IN_SECOND: Item[] = [
  ...quarters(225, 270, 7.6, 10, 'from', 'c'),
  ...quarters(180, 225, 7.6, 10, 'to', 'a'),
  ...quarters(135, 180, 7.6, 10, 'from', 'c'),
  ...quarters(90, 135, 7.6, 10, 'to', 'a'),

  // большой зал: изогнутый стол между двумя очагами
  ...[-19, 0, 19].map((a): Item => ['B:Table_Rectangle_02', ...polar(4.75, a), a, { ...waist('Изогнутый стол, накрыт к пиру'), size: [1.15, 1.85] }]),
  ...FEAST.map((a): Item => ['D:chair_6c', ...polar(5.95, a), a + 90, { name: 'Кресло рыцаря', z: 2 }]),
  ...FEAST.map((a): Item => ['D:chair_6c', ...polar(3.6, a), a - 90, { name: 'Кресло гостя', z: 2 }]),
  ['D:roasted_pig_1a', ...polar(4.75, 0), 0, { ...small('Жареный поросёнок'), scale: 0.85 }],
  ['D:plate_3b', ...polar(4.75, 15), 0, small('Блюдо')],
  ['D:plate_3b', ...polar(4.75, -15), 0, small('Блюдо')],
  ['D:candle_3a', ...polar(4.75, 23), 0, { ...small('Свечи'), z: 5, light: 10, steady: true }],
  ['D:candle_3a', ...polar(4.75, -23), 0, { ...small('Свечи'), z: 5, light: 10, steady: true }],
  out('D:fireplace_4b', 6.85, 45, { name: 'Очаг', ft: 6, move: true, light: 10, steady: true }),
  out('D:fireplace_4b', 6.85, 315, { name: 'Очаг', ft: 6, move: true, light: 10, steady: true }),
  ...HEADS.map(([ref, a, name]) => out(ref, 7.1, a, { name, z: 5, scale: 0.9 })),
  ['B:Banner_Wall_05', 0.2, -5.6, 270, { name: 'Гобелен: рыцари против драконов', z: 4, scale: 1.7 }],
  ['B:Banner_Wall_05', 0.2, 5.6, 270, { name: 'Гобелен: поединок среди облаков', z: 4, scale: 1.7 }],
  out('B:Banner_Wall_01', 7.45, 82, { name: 'Гобелен', z: 4, scale: 1.5 }),
  out('B:Banner_Wall_01', 7.45, 278, { name: 'Гобелен', z: 4, scale: 1.5 }),
]

export const IN_THIRD: Item[] = [
  ...quarters(180, 270, 5.95, 9, 'from', 'c'),
  ...quarters(90, 180, 5.95, 9, 'to', 'a'),
  ...quarters(0, 90, 5.95, 9, 'from', 'c'),
  // покои Меросски
  out('D:bigbed_3c', 4.8, 324, { ...waist('Кровать Тёрла Меросски'), ft: 2, scale: 0.75 }),
  by('D:fireplace_2c', 3.7, 270, 1, 0.42, { name: 'Камин', ft: 3, scale: 0.9, light: 5, steady: true }),
  by('D:toilet_3c', 5.3, 270, 1, 0.45, { name: 'Уборная', ft: 2, scale: 0.8 }),
  by('D:desk_3a', 4.2, 0, -1, 0.5, { ...waist('Письменный стол'), scale: 0.75 }),
  ['D:chair_6a', 4.2, -1.35, 180, { name: 'Кресло', z: 2 }],
  ['B:Paper_01', 4.1, -0.5, 80, small('Письмо Аериси Калинос в футляре')],
  ['D:feather_2a', 4.6, -0.5, 0, small('Перо не от птицы')],
  by('D:chest_7b', 5.4, 0, -1, 0.45, { name: 'Сундук: 320 зм, зелье и два свитка', ft: 2 }),
  ['B:Banner_Wall_05', 2.9, -0.2, 180, { name: 'Гобелен', z: 4, scale: 1.1 }],
]

const FLOWERS: [ref: string, x: number, y: number][] = [
  ['4b', -3.6, -3.9],
  ['5b', 3.7, -3.4],
  ['4c', -4.3, 2.9],
  ['5b', 2.6, 4.6],
  ['4b', -2.4, 4.7],
]
const stain = (x: number, y: number, rot: number): Item => ['B:Blood_03', x, y, rot, { ...flat('Бурые пятна'), scale: 0.7, tint: '#7c4a42' }]
export const ON_SUMMIT: Item[] = [
  ['B:Telescope_Small_01', 4.1, 4, 135, { name: 'Подзорная труба на штативе: смотрит на ущелье', ft: 4, scale: 0.75 }],
  ...FLOWERS.map(([ref, x, y]): Item => [`D:flower_${ref}`, x, y, x * 60, { ...flat('Цветы'), z: 2 }]),
  stain(7.2, 0.05, 90),
  stain(0.05, -7.3, 0),
  stain(-5.4, 0.1, 40),
  // клеймо Ян-Си-Бина у западного зубца
  ['D:cookpot_2a', -4.6, -1.2, 0, { name: 'Жаровня с клеймом Ян-Си-Бина', ft: 2, light: 10, steady: true }],
]
