/** Обстановка Хранилища Драконов. 0° — предмет смотрит вниз, 90 — влево, 180 — вверх, 270 — вправо */
import type { Item, Look } from '../plan'

const flat = (name: string): Look => ({ name, flat: true, z: 1 })
const small = (name: string): Look => ({ name, z: 4 })
const block = (name: string, ft = 8): Look => ({ name, ft, move: true })
const GREY = '#b9b6b4'

const flight = (x: number, y: number, rot: number, w: number, h: number): Item => ['D:stairs1', x, y, rot, { ...flat('Ступени'), size: [w, h] }]
/** рельеф на стене: дварф с молотом или топором */
const relief = (kind: string, x: number, y: number, rot: number, name: string): Item => [
  `B:Statue_Wall_${kind}`,
  x,
  y,
  rot,
  { ...block(name), move: false, z: 3 },
]
const debris = (ref: string, x: number, y: number, rot: number, scale = 1.4): Item => [`B:Debris_${ref}`, x, y, rot, { ...flat('Обломки моста'), scale }]
const web = (x: number, y: number, rot: number): Item => ['D:web_02', x, y, rot, { ...flat('Паутина'), z: 5, scale: 0.9 }]
const cold = (x: number, y: number): Item => ['B:Light_Brazier_03', x, y, 0, { name: 'Погасшая жаровня', ft: 3, scale: 0.9 }]
/** винтовая лестница: ступени веером вокруг столба */
const spiral = (x: number, y: number): Item[] => [
  ...Array.from({ length: 16 }, (_, i): Item => {
    const a = (i * Math.PI) / 8
    return ['D:pillar_4c', x + 0.52 * Math.cos(a), y + 0.52 * Math.sin(a), i * 22.5 + 90, { ...flat('Винтовая лестница, 120 футов'), z: 2, size: [0.34, 0.8] }]
  }),
  ['D:broken_pillar_4a', x, y, 0, { ...flat('Столб лестницы'), z: 3, size: [0.34, 0.34] }],
]
export const SPIRAL: [number, number] = [35.4, 12.9]

const pillars = (points: [number, number][], ref: string, name: string, size: number): Item[] =>
  points.map(([x, y]) => [ref, x, y, 0, { name, ft: 20, move: true, sight: true, size: [size, size] }])

const FIRES: [number, number][] = [
  [15, 3.9],
  [25.3, 3.9],
  [15, 22],
  [25.3, 22],
  [13.2, 15],
  [27, 15],
  [27, 9.2],
]
export const BELOW: Item[] = [
  ...FIRES.map(([x, y]) => cold(x, y)),
  // вход: стражи у дверей и руны на полу
  ['D:statue_27a', 18.85, 32.4, 270, { ...block('Каменный страж'), scale: 0.95, tint: GREY }],
  ['D:statue_27a', 21.55, 32.4, 90, { ...block('Каменный страж'), scale: 0.95, tint: GREY }],
  ['D:altar_4ba', 20.2, 30.4, 0, { ...flat('Руны: «Три ключа. Предоставь»'), size: [2, 2] }],
  ['D:altar_4ba', 20.2, 23, 0, { ...flat('Печать на полу'), size: [3.2, 3.2] }],
  ['B:Lantern_Wall_02', 18.45, 30.9, 270, { name: 'Фонарь героев', z: 5, scale: 0.8, light: 20, steady: true }],

  // под средним мостом лежит то, что с него упало
  debris('Castle_Pile_05', 17.2, 11.4, 20, 1.6),
  debris('Castle_Pile_06', 18.6, 10.8, 200, 1.7),
  debris('Castle_Pile_03', 16.6, 12.8, 70, 1.6),
  debris('Castle_Pile_01', 19.8, 11.2, 130),
  debris('Stone_Block_Pile_01', 16.2, 10.4, 40),
  debris('Stone_Block_Pile_04', 17.6, 13.4, 260),
  // у северной и южной опор
  debris('Castle_Pile_04', 17.4, 5.9, 310),
  debris('Stone_Block_Pile_03', 20.4, 8.6, 30),
  debris('Stone_Block_Pile_04', 22.9, 5.8, 90),
  debris('Castle_Pile_06', 22.4, 17.3, 15),
  debris('Castle_Pile_01', 21.3, 17.5, 250),
  debris('Stone_Block_Pile_05', 18, 20.7, 140),
  ['B:Skeleton_14', 16.4, 16.2, 40, { ...flat('Скелет в доспехе'), scale: 0.8 }],
  // между ложными дверями стоят каменные дварфы, у стен лежат те, кто не нашёл ключей
  ['B:Statue_Hero', 20.2, 1.5, 0, { ...block('Статуя дварфа-стража', 12), scale: 0.8, tint: GREY }],
  ...[7, 13, 19].map((y): Item => ['D:altar_4ba', 24.3, y, 0, { ...flat('Резной круг'), size: [1.7, 1.7] }]),
  ['D:altar_4ba', 16.2, 19, 0, { ...flat('Резной круг'), size: [1.7, 1.7] }],
  ['B:Skeleton_14', 26.7, 21.2, 220, { ...flat('Скелет у ложной двери'), scale: 0.8 }],
  ['D:coin_bag_1a', 26, 21.8, 20, { ...small('Пустой кошель'), scale: 1.2 }],
  ['D:broken_pillar_4a', 10.6, 4.4, 0, { ...flat('Обломок колонны'), size: [0.9, 0.9] }],
  debris('Castle_Pile_03', 9.6, 3.6, 30),
  debris('Stone_Block_Pile_05', 10.4, 10.6, 160),
  web(14.6, 0.6, 0),
  web(25.8, 25.4, 180),

  // фреска: битва дварфов с гоблинами во всю северную стену
  ...[3, 4.3, 5.6, 6.9].map((x, i) => relief(['01', '03', '05', '04'][i], x, 0.62, 0, 'Очаровывающая фреска: битва дварфов с гоблинами')),
  ['B:Carpet_Runner_Flourish_01', 5, 3.4, 90, { ...flat('Истлевший ковёр'), size: [1.3, 4.4], tint: '#d2c4c4' }],
  web(2.5, 5.5, 270),
  // лестница на 70 футов: у южной стены на запад, потом на север
  flight(5.5, 13, 270, 1.9, 1),
  flight(4.5, 13, 270, 1.9, 1),
  ...[11.5, 10.5, 9.5, 8.5].map((y) => flight(3, y, 0, 1.9, 1)),
]

const MOSAIC: [ref: string, x: number, y: number, tint: string][] = [
  ['Stone_Block_Pile_04', 6.7, 11.7, '#7fb0c9'],
  ['Stone_Block_Pile_05', 7.3, 12.3, '#c9705f'],
  ['Stone_Block_Pile_03', 6.6, 13.9, '#d2b45c'],
  ['Stone_Block_Pile_04', 7.5, 13.6, '#8f86b8'],
  ['Stone_Block_Pile_05', 8.3, 13, '#7fb0c9'],
]
/** медные чаши с дарами на постаментах */
const BOWLS: [x: number, y: number, ref: string, gift: string][] = [
  [0.8, 19.3, 'D:gems_1a', 'пять турмалинов и 200 мм'],
  [0.8, 21.4, 'D:coin_1a', 'кольцо тепла, десять золотых колец и 650 см'],
  [0.8, 23.5, 'B:Chest_Open_Contents_Gol', '250 зм'],
  [2.4, 23.5, 'D:gems_3a', 'тридцать три голубых кварца'],
  [2.4, 19.3, 'D:statue_35a', 'серебряная статуэтка жреца Морадина'],
]
/** огни засады: жаровни на западном берегу и фонари у концов мостов */
export const AMBUSH: Item[] = [
  ...[1, 9, 17, 21.6].map((y): Item => ['B:Light_Brazier_04', 9.6, y, 0, { name: 'Жаровня: её зажгли враги', ft: 3, scale: 0.9, light: 30, steady: true }]),
  ...[12.4, 27.6].flatMap((x) =>
    [6.3, 12.3, 19.7].map((y): Item => [
      'B:Lantern_Wall_02',
      x,
      y,
      0,
      { name: 'Чужой фонарь у моста', z: 5, scale: 0.8, light: x < 20 ? 15 : 25, steady: true },
    ]),
  ),
]
export const UPSTAIRS: Item[] = [
  flight(4.5, 1.25, 90, 1.8, 1),
  flight(5.5, 1.25, 90, 1.8, 1),
  ...[2.7, 3.7, 4.7, 5.7, 6.7, 7.7, 8.7, 9.5].map((y) => flight(3, y, 0, 1.9, y > 9 ? 0.9 : 1)),

  // зал Морадина: столбы-молоты стоят на квадратных навершиях
  ...pillars(
    [
      [8.1, 4.2],
      [8.1, 10.2],
      [8.1, 16.2],
    ],
    'D:pillar_8b',
    'Колонна-молот',
    1.1,
  ),
  ...[3.6, 5.8, 8, 10.2, 15.6, 17.8].map((y, i) => relief(i % 2 ? '06' : '03', 6.36, y, 270, 'Мозаика: кузнец создаёт дварфов из чёрного металла и алмазов')),
  // рельеф закрывает тайную дверь
  ['B:Statue_Wall_01', 6.42, 21.25, 270, { ...block('Мозаика: наковальня'), z: 3, size: [1.5, 0.75] }],
  ...MOSAIC.map(([ref, x, y, tint]): Item => [`B:Debris_${ref}`, x, y, x * 90, { ...flat('Осколки мозаики'), scale: 1.2, tint }]),
  ['B:Statue_Hero', 8.1, -0.7, 0, { ...block('Статуя Морадина', 12), scale: 0.9 }],
  web(9.8, -1.1, 90),

  // тайная комната
  ...BOWLS.flatMap(([x, y, ref, gift]): Item[] => [
    ['B:Statue_Base', x, y, 0, { ...block('Постамент', 3), size: [0.95, 0.95] }],
    ['B:Bowl', x, y, 0, { ...small('Медная чаша'), z: 3, size: [0.75, 0.75], tint: '#8fbf9f' }],
    [ref, x, y, 0, { ...small(`В чаше: ${gift}`), size: ref.includes('Chest') ? [0.45, 0.25] : [0.4, 0.4] }],
  ]),
  web(4, 18.8, 90),
  web(0.5, 24, 270),

  // молот и наковальня
  ['D:altar_6ba', 33.3, 19.2, 0, { ...flat('Каменное возвышение: «Пусть падёт молот и наковальня запоёт»'), size: [2.4, 2.4] }],
  ['B:Anvil', 33.3, 19.2, 90, { ...block('Металлическая наковальня', 3), scale: 1.1 }],
  ...[31.4, 33.3, 35.2].map((x) => relief('05', x, 16.82, 0, 'Фреска: кузнец у наковальни')),
  ...[18, 20.4].map((y) => relief('05', 36.05, y, 90, 'Фреска: кузнец у наковальни')),
  ...[31.4, 35.2].map((x) => relief('05', x, 21.7, 180, 'Фреска: кузнец у наковальни')),
  ['B:Weapon_Hammer_01', 33.3, 21.6, 0, { ...small('Каменный молот: вынимается из фрески'), scale: 1.4, tint: GREY }],
  web(32.7, 18.6, 0),

  // секрет Думатойна
  ...(
    [
      [30.9, 11],
      [35.6, 11],
      [30.9, 15],
      [35.6, 15],
    ] as const
  ).map(([x, y]): Item => ['D:armor_1a', x, y, y < 12 ? 0 : 180, { ...block('Ржавые дварфские латы без шлема', 4), move: false, tint: '#b98a6a' }]),
  web(30.7, 10.9, 0),
  web(35.7, 15.1, 180),
  ['D:altar_4ba', 33, 13, 0, { ...flat('Знак Думатойна'), size: [2, 2] }],
  ...spiral(...SPIRAL),
  // плита сдвинется, когда герой расскажет свою тайну
  [
    'B:pillar_stone_15',
    ...SPIRAL,
    0,
    { ...flat('Плита с рунами: «Секрет, никогда прежде не рассказанный, станет частью тайн Думатойна»'), z: 5, size: [1.55, 1.7] },
  ],

  // Огненные Глаза
  ['D:altar_6ba', 35, 6.75, 0, { ...flat('Основание статуи'), size: [2, 2] }],
  ['B:Statue_Hero', 35.1, 6.75, 90, { ...block('Статуя Горма Галтина, 10 футов', 10), scale: 1.1, tint: '#e0b48c' }],
  ['D:hatch_2b', 32.9, 6.75, 90, { ...flat('Адамантиновый люк с кольцом'), size: [1.1, 1.1], tint: '#8d93a0' }],
  ['B:Blood_07', 31.8, 7.8, 60, { ...flat('Копоть от огня'), scale: 0.5, tint: '#2a2420' }],
  web(30.7, 4.6, 0),
]

const COLUMNS: [number, number][] = [16, 20.2, 24.3].flatMap((x) => [4, 10, 16, 22].map((y): [number, number] => [x, y]))
/** россыпь монет: рисунок золота внахлёст под разными углами */
const heap = (x: number, y: number, w: number, h: number, rot: number): Item => [
  'B:Chest_Open_Contents_Gol',
  x,
  y,
  rot,
  { ...flat('Клад Неверэмбера: полмиллиона «драконов»'), z: 2, size: [w, h] },
]
/** ниша с кладом: x от 10.4 до 14, y от 14.2 до 17.9 */
const HOARD: Item[] = [
  heap(12, 16, 2.6, 2.2, 0),
  // монеты по спирали подсолнуха закрывают нишу целиком
  ...Array.from({ length: 84 }, (_, i): Item => {
    const r = Math.sqrt((i + 1) / 84)
    const a = i * 2.4
    return [
      'D:coin_1a',
      12.2 + 1.6 * r * Math.cos(a),
      16 + 1.6 * r * Math.sin(a),
      i * 47,
      { ...flat('Клад Неверэмбера: полмиллиона «драконов»'), z: 3, scale: 2.4 },
    ]
  }),
  ...(
    [
      [14.6, 15.2],
      [14.9, 16.7],
      [14.3, 17.4],
      [15.3, 14.6],
      [14.5, 14.4],
      [15.7, 17.3],
    ] as const
  ).map(([x, y]): Item => ['D:coin_1a', x, y, x * 70, { ...flat('Монеты'), z: 2, scale: 1.6 }]),
  ['D:gems_5a', 11.6, 15.8, 0, { ...small('Шестьдесят пять самоцветов'), scale: 0.8 }],
  ['D:gems_4a', 12.8, 16.6, 90, small('Самоцветы')],
  ['D:chest_5ba', 10.9, 14.7, 0, { ...block('Сундук', 3), z: 5, scale: 0.8 }],
  ['D:chest_5ba', 10.9, 17.4, 180, { ...block('Сундук', 3), z: 5, scale: 0.8 }],
  ['D:coin_bag_3a', 13.4, 14.6, 40, { ...small('Мешок монет'), scale: 1.3 }],
  ['D:coin_bag_3a', 13.2, 17.6, 200, { ...small('Мешок монет'), scale: 1.3 }],
]
export const DEEP: Item[] = [
  ...spiral(...SPIRAL),
  ...pillars(COLUMNS, 'B:pillar_stone_07', 'Резная колонна', 1),
  ...HOARD,
  // ковры ведут от лестницы к кладу, у колонн стоят сундуки поменьше
  ...[4, 22].map((y): Item => ['B:Carpet_Runner_Flourish_01', 22.2, y, 90, { ...flat('Ковровая дорожка'), size: [1.2, 3] }]),
  ...[10, 16].map((y): Item => ['B:Carpet_Runner_Flourish_01', 22.2, y, 90, { ...flat('Ковровая дорожка'), size: [1.2, 3] }]),
  ...[8, 13, 18].map((y): Item => ['B:Carpet_Runner_Flourish_01', 33.5, y, 0, { ...flat('Ковровая дорожка'), size: [1.2, 4] }]),
  ...(
    [
      [11.4, 9, 'D:armor_1a', 'Доспех на подставке'],
      [11.4, 11, 'D:armor_1b', 'Доспех на подставке'],
      [29.4, 8.6, 'D:chest_5ba', 'Сундук'],
      [29.4, 17.3, 'D:chest_5ba', 'Сундук'],
      [11.2, 23.3, 'D:chest_5ba', 'Сундук'],
      [11.2, 2.8, 'D:chest_5ba', 'Сундук'],
    ] as const
  ).map(([x, y, ref, name]): Item => [ref, x, y, ref === 'D:chest_5ba' && y > 12 ? 180 : 0, block(name, 3)]),
  ['D:broom_2a', 17.4, 16.9, 30, { ...small('Метла Барока'), scale: 1.2 }],
  // дварфы со своими богами в нишах
  ...[16.2, 24.3].flatMap((x): Item[] => [relief('01', x, 0.25, 0, 'Дварфийский бог'), relief('02', x, 25.7, 180, 'Дварфийский бог')]),
  ...[4, 10, 22].map((y) => relief('04', 10.6, y, 270, 'Дварф, склонивший голову')),
  ...(
    [
      [28.8, 4],
      [28.6, 10],
      [28.6, 16],
      [28.8, 22],
    ] as const
  ).map(([x, y]): Item => ['D:altar_5ba', x, y, 0, { ...block('Каменная чаша', 3), size: [1.3, 1.3] }]),
]
