/** Обстановка гробницы: куча под провалом, клетки, подношения, движущиеся камни. 0° – верх рисунка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import type { Item, Look } from '../plan'

const flat = (name: string): Look => ({ name, flat: true, z: 1 })
const small = (name: string): Look => ({ name, z: 4 })
/** трупная бледность */
const PALE = '#b9b6a4'

const stone = (n: number, x: number, y: number, w: number, h: number, rot: number, look: Look = {}): Item => [
  `N:rock_stone_${n}`,
  x,
  y,
  rot,
  { name: 'Движущийся камень', size: [w, h], ft: 4, move: true, ...look },
]
/** выше человека: за ним не видно */
const TALL: Look = { ft: 9, sight: true }
const pebbles = (x: number, y: number, rot: number, scale = 1.4): Item => ['B:Debris_Stone_Block_Pile_04', x, y, rot, { ...flat('Камни'), scale }]
const root = (kind: string, x: number, y: number, rot: number, scale = 1): Item => [`D:roots_${kind}`, x, y, rot, { ...flat('Корни'), z: 2, scale }]
const lantern = (name: string, x: number, y: number, light: number): Item => ['M:lantern_6c', x, y, 0, { name, z: 5, scale: 1.3, light, steady: true }]
const candle = (x: number, y: number): Item => ['D:candle_3a', x, y, 0, { name: 'Свеча Верующих', z: 5, light: 10, steady: true, scale: 0.8 }]
const plank = (kind: string, x: number, y: number, rot: number, look: Look = {}): Item => [
  `I:rubble_wood_${kind}`,
  x,
  y,
  rot,
  { name: 'Сломанная балка', z: 3, tint: '#a08870', ...look },
]

const CAVE: Item[] = [
  // куча земли под провалом и телега, в которой играли дети
  stone(38, 9, 43.6, 1.7, 1.9, 30, { name: 'Куча земли', ft: 3, move: false, tint: '#8a6a4c' }),
  stone(37, 10.9, 45, 1.9, 1.6, 100, { name: 'Куча земли', ft: 3, move: false, tint: '#8a6a4c' }),
  stone(31, 10.3, 43, 1.2, 1.2, 0, { name: 'Куча земли', ft: 2, move: false, tint: '#97765a' }),
  stone(33, 9, 45.3, 1, 1.2, 70, { name: 'Ком земли', ft: 1, move: false, tint: '#97765a' }),
  ['D:cart_2b', 11.6, 42.6, 125, { name: 'Старая телега: упала вместе с детьми', ft: 3, scale: 0.8, tint: '#c3ab8f' }],
  pebbles(7.6, 42.4, 20),
  pebbles(12.4, 46.6, 200),
  plank('10a', 8, 46.5, 70, { name: 'Обломок мостовой' }),
  // вещи Верующих у каменной двери
  ['D:clothing_rubble_16b', 18.7, 43.1, 20, { name: 'Поношенный плащ', flat: true, z: 2, scale: 1.2 }],
  ['D:clothing_rubble_13b', 19.1, 47.1, 100, { name: 'Поношенный плащ', flat: true, z: 2, scale: 1.2 }],
  ['D:coin_bag_2a', 18.3, 42.3, 0, { ...small('Бурдюк, наполовину полный'), scale: 1.3 }],
  root('10a', 2.2, 37.8, 90),
  root('5a', 3.2, 53.4, 20),
  root('5a', 15.6, 37.4, 200),
  root('10a', 17.6, 51.8, 300),
  root('3a', 5, 33.1, 0),
  root('9a', 13.4, 54.9, 0),
  // у деревянной двери в карьер
  ['D:crate_1a', 17.8, 3.2, 10, { name: 'Ящик: огниво и шесть сухих факелов', ft: 2, scale: 0.8 }],
  ['D:sandbags_1aa', 18.5, 4.6, 80, { name: 'Куча сырого песка с факелами', z: 2, ft: 1, tint: '#b89b6c' }],
  ['D:torch_1a', 18.4, 4.5, 30, { ...small('Сырой факел'), tint: '#8f8272' }],
]

const HALLS: Item[] = [
  // барельефы у дверей-камней
  ...(
    [
      [32.5, 44.3, 0],
      [35.5, 44.3, 0],
      [31.5, 45.7, 180],
      [34.5, 45.7, 180],
    ] as const
  ).map(([x, y, rot]): Item => ['D:statue_27a', x, y, rot, { name: 'Барельеф дварфа в кольчуге: дверь рядом сдвигается', z: 3, size: [1.05, 0.85] }]),
  // отхожее место
  ['M:bench_stone_1c', 26.7, 57.9, 90, { name: 'Каменная скамья с дырой', ft: 2, size: [1.6, 0.9] }],
  ['D:ShadowFullCircleLarge100', 26.7, 57.9, 0, { name: 'Яма', flat: true, z: 4, size: [0.7, 0.7] }],

  // прихожая: стержни с цепями у западной двери, камень с надписью, Брелен под булыжниками
  ...[41, 41.9, 42.8].map((y): Item => ['B:Lever_02', 56.6, y, 270, { name: 'Железный стержень: держит клетки', z: 3, tint: '#9a9a9a', scale: 1.3 }]),
  ...[41.4, 42.3, 43.2].map((y): Item => ['B:Chain_Broken_09', 57.2, y, 20, { ...small('Цепь клетки, смазана маслом'), scale: 1.2 }]),
  ['M:stone_block_1c', 61.6, 45, 0, { name: 'Камень с надписью: «Не сердите Копателей!»', size: [1.8, 1.8], ft: 8, move: true, sight: true }],
  ...(
    [
      [22, 59.1, 44.1, 0.8, 10],
      [24, 60, 44.3, 0.7, 60],
      [25, 58.8, 45.7, 0.8, 120],
      [27, 59.8, 46.2, 0.9, 200],
      [21, 58.2, 44.9, 0.7, 300],
      [16, 60.4, 45.3, 0.6, 20],
    ] as const
  ).map(([n, x, y, s, rot]) => stone(n, x, y, s, s, rot, { name: 'Булыжник на Брелене', ft: 1, move: false })),
  pebbles(63.2, 42.2, 0),
  lantern('Фонарь Грунда', 57.1, 48.9, 20),
  ['I:stool_1a', 57.6, 47.4, 0, { name: 'Табурет', z: 3, scale: 0.9 }],

  // склеп
  ['D:body_3a', 52.5, 24.2, 30, { name: 'Объеденный путник', flat: true, z: 2, scale: 0.8, tint: PALE }],
  ['D:body_14b', 53.9, 25.4, 250, { name: 'Объеденный путник', flat: true, z: 2, scale: 0.75, tint: PALE }],
  ['D:body_8b', 52.3, 26, 120, { name: 'Объеденный путник', flat: true, z: 2, scale: 0.75, tint: PALE }],
  ['B:Skeleton_01', 53.3, 23.9, 60, { name: 'Голые кости', flat: true, z: 2 }],
  ['B:Blood_07', 53, 25, 0, { ...flat('Засохшая кровь'), scale: 1.3, tint: '#7c4a42' }],
  ['B:Blood_03', 51.6, 25.2, 90, { ...flat('Засохшая кровь'), tint: '#7c4a42' }],

  // парящий камень
  ['N:rock_stone_24', 65, 19, 20, { name: 'Парящий чёрный камень, три фута над полом', z: 5, size: [0.6, 0.6], tint: '#4b4a54' }],

  // статуя дварфа и подношения
  ['I:statue_base_1a', 71, 45, 0, { name: 'Подставка: «Дварф Айронстар (?), 1459»', ft: 1, size: [2.1, 2.1], tint: '#5f6068' }],
  ['I:hero_statue_1a', 71, 45, 0, { name: 'Окаменевший дварф', z: 4, size: [2.1, 2], ft: 5, move: true }],
  ['D:coin_1a', 69.9, 46.4, 0, { ...small('Монеты: 440 мм, 253 см, 97 зм'), scale: 1.3 }],
  ['D:coin_1a', 71.4, 46.6, 80, { ...small('Монеты'), scale: 1.3 }],
  ['D:gems_1a', 72.3, 46.2, 0, { ...small('Шесть агатов и два лунных камня'), scale: 1.2 }],
  ['B:Dagger_Knife', 70.7, 46.6, 60, { ...small('Кинжал +1 «Реззур», в засохшей крови'), scale: 1.6 }],
  candle(69.3, 44.2),
  candle(72.7, 44.2),

  // старик у двери
  lantern('Фонарь на крюке', 83.3, 44.5, 20),
  ['I:stool_1a', 82.8, 45.1, 0, { name: 'Табурет', z: 2, scale: 0.9 }],
  ['I:rubble_wood_2a', 82.1, 45.6, 40, { ...flat('Стружки'), scale: 0.9 }],
  ['I:rubble_wood_1a', 81.6, 45, 100, { ...flat('Стружки'), scale: 0.8 }],
]

/** плиты Копателей у стен: три пары, как на плане */
const SLABS: [x: number, y: number, rot: number, bones: string][] = [
  [90.6, 35, 0, '09'],
  [98.9, 35, 0, '12'],
  [108.9, 40.9, 90, '09'],
  [108.9, 48.9, 90, '12'],
  [90.7, 55, 180, '12'],
  [98.8, 55, 180, '09'],
]
const slabs = (): Item[] =>
  SLABS.flatMap(([x, y, rot, bones]): Item[] => [
    ['M:bench_stone_1c', x, y, rot, { name: 'Каменная плита', ft: 2, size: [2.6, 1.05] }],
    [`B:Skeleton_${bones}`, x, y, rot + 90, { name: 'Копатель: кости в ржавых доспехах', flat: true, z: 4, size: bones === '09' ? [0.7, 2.1] : [1, 1.4] }],
  ])

const STONES: Item[] = [
  ...slabs(),
  lantern('Фонарь Ларакха', 97.6, 45.4, 15),
  // малая арка: два столба и перекладина
  stone(24, 88.6, 40.7, 1.3, 1.3, 0, TALL),
  stone(30, 91.2, 40.7, 1.3, 1.1, 0, TALL),
  stone(41, 89.9, 40.7, 0.95, 3.9, 90, { name: 'Перекладина арки', z: 5, ft: 10, move: false }),
  stone(29, 89.4, 38.9, 0.8, 1.2, 0),
  stone(35, 96, 42, 1.5, 2.9, 10, TALL),
  stone(26, 94.4, 40.6, 1, 1.1, 60),
  stone(42, 101.4, 38.5, 0.9, 1.5, 0),
  stone(40, 101.5, 43.5, 1.7, 2.6, 80, TALL),
  stone(37, 93.3, 46.7, 2.6, 3, 40, TALL),
  stone(38, 95.5, 48.9, 2.6, 3, 30, TALL),
  stone(34, 91, 50.6, 1, 1.5, 0),
  stone(41, 102.8, 52.7, 1.5, 3.1, 95, TALL),
  stone(19, 106.9, 45.2, 0.7, 0.6, 0, { ft: 1, move: false }),
  // дварфы вытачивали здесь колонны
  ['B:Collumn_Stone_02', 104.6, 49.3, 0, { name: 'Незаконченная колонна', ft: 8, size: [1.3, 1.3], move: true }],
  ['B:Collumn_Stone_02', 87.2, 52.3, 20, { name: 'Незаконченная колонна', ft: 3, size: [1.2, 1.2], move: true }],
  pebbles(87, 37, 0),
  pebbles(104.6, 36.8, 90),
  pebbles(97, 52.6, 200),

  // ложный завал за потайной дверью
  plank('10a', 107.8, 60.4, 20),
  plank('15a', 108.4, 61.5, 100, { scale: 0.9 }),
  plank('13a', 108.2, 62.7, 60),
  stone(28, 108.8, 60.8, 0.7, 0.8, 0, { name: 'Камень ложного завала', ft: 1, move: false }),
  stone(20, 107.7, 61.9, 0.6, 0.7, 40, { name: 'Камень ложного завала', ft: 1, move: false }),
  ['D:clothing_rubble_16a', 108.3, 63.8, 80, { name: 'Пыльное полотнище', flat: true, z: 2, scale: 1.4, tint: '#a59a86' }],
]

export const ITEMS: Item[] = [...CAVE, ...HALLS, ...STONES]
