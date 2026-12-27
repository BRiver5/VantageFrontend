/** Обстановка Чертогов Алой Луны по ярусам. Поворот: 0° – верх рисунка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import type { Item, Look } from '../plan'
import { FIRES, POSTS, RUINED, TENTS, read } from './shape'

const flat = (name: string): Look => ({ name, flat: true, z: 1 })
const small = (name: string): Look => ({ name, z: 4 })
const waist = (name: string): Look => ({ name, ft: 3, move: true })
const lamp = (x: number, y: number, light = 15): Item => ['D:candle_3a', x, y, 0, { ...small('Лампа'), z: 5, light, steady: true }]
const lantern = (x: number, y: number): Item => ['D:lantern_1c', x, y, 0, { ...small('Фонарь на стойке'), z: 6, light: 15, steady: true }]
const mat = (x: number, y: number, rot: number, name = 'Спальник', scale = 0.8): Item => ['D:sleeping_mat_4a', x, y, rot, { ...flat(name), scale }]
const log = (x: number, y: number, rot: number): Item => ['B:Table_Log_01', x, y, rot, { name: 'Бревно у костра', ft: 1, z: 2, size: [1.5, 0.45] }]

const CANVAS = ['1a', '2a', '3a']
const tents: Item[] = TENTS.map(([x, y, rot], i) => [`D:tent_${CANVAS[i % 3]}`, x, y, rot, { name: 'Палатка: спальники и лампа у входа', ft: 6, scale: 0.72 }])
const fires: Item[] = FIRES.flatMap(([x, y], i): Item[] => [
  ['S:firepit_01a', x, y, i * 50, { ...flat('Кострище'), scale: 1.35 }],
  [
    'B:Pit_Fire_03',
    x,
    y,
    i * 35,
    { name: 'Костёр: 1к10 огнём тому, кто вошёл', ft: 2, z: 2, scale: i === 4 ? 0.75 : 1, light: i === 4 ? 15 : 20, steady: true },
  ],
  ['B:Fire_01', x, y - 0.1, i * 70, { ...flat('Пламя костра'), z: 3, scale: i === 4 ? 0.45 : 0.65 }],
])

/** плетёный гигант: ноги к юго-западу, грудь раскрывается */
const LIMB = 'Плетёный гигант: горит и не сгорает'
const giant: Item[] = [
  ['I:rubble_wood_15b', 32.75, 22.25, 25, { ...small(LIMB), scale: 0.75 }],
  ['I:rubble_wood_15b', 34.25, 22.25, 335, { ...small(LIMB), scale: 0.75 }],
  ['I:rubble_wood_15b', 32.35, 20.75, 65, { ...small(LIMB), scale: 0.75 }],
  ['I:rubble_wood_15b', 34.65, 20.75, 295, { ...small(LIMB), scale: 0.75 }],
  ['D:bonfire_1a', 33.5, 21.2, 0, { name: LIMB, ft: 20, z: 5, scale: 0.8 }],
  ['D:bonfire_1a', 33.5, 20.15, 40, { name: LIMB, ft: 20, z: 5, scale: 0.42 }],
  ['B:Fire_01', 33.5, 21.1, 0, { ...flat('Пламя'), z: 6, scale: 1.1, light: 20, steady: true }],
  ['B:Fire_03', 33.5, 20, 0, { ...flat('Пламя'), z: 6, scale: 0.9 }],
  ['B:Fire_03', 32.7, 22.2, 20, { ...flat('Пламя'), z: 6, scale: 0.7 }],
  ['B:Fire_03', 34.3, 22.2, 340, { ...flat('Пламя'), z: 6, scale: 0.7 }],
]

const STONES = ['StoneWall_10', 'Castle_Pile_03', 'StoneWall_09', 'Castle_Pile_06', 'StoneWall_08', 'Castle_Pile_04']
const debris: Item[] = RUINED.flatMap(read).flatMap(([x, y], i): Item[] =>
  i % 2
    ? []
    : [
        [
          `B:Debris_${STONES[(i / 2) % STONES.length]}`,
          x + Math.sin(i * 7) * 0.55,
          y + Math.cos(i * 5) * 0.55,
          i * 47,
          { ...flat('Рухнувшая кладка'), z: 3, scale: 0.8 },
        ],
      ],
)
const LEAF = ['7b', '8a', '6a', '9b', '8b', '6b']
const bushes: Item[] =
  '6.4,14,1 13.4,22.4,0.9 14.2,28.4,0.8 3.4,24,0.9 12.6,32.6,0.9 21,34,1 25.6,34.6,0.8 21.6,43.6,1.1 19.6,46.6,0.9 28.6,46.8,1 34.4,47.6,0.9 37,46.9,0.8 41.8,47,0.8 47.4,43,0.9 49,41,0.8 53.4,42.6,1 53.4,49.4,1.1 55.4,48,0.9 42.8,57,1.1 30.4,59.3,0.9 13,52,1 10,44,1 5,40,0.9 8.6,55.4,1.1 14,8,1 18,4,0.9 46,9,1 52.6,16,1 48,22,0.9 55,28,1 43.8,31,0.9 19.6,24,0.9 22.8,23,0.8 32.4,33.4,0.9 38.6,33.6,1 47.6,56,0.9 53,58.6,1 33.6,59.6,0.8 3,49,0.9 2.6,58,1'
    .split(' ')
    .map((p, i) => {
      const [x, y, scale] = p.split(',').map(Number)
      return [`N:bush_${LEAF[i % LEAF.length]}`, x, y, (i * 67) % 360, { name: 'Куст', ft: 3, scale }]
    })
const boulders: Item[] =
  '15.4,12.4,1.3 4,11,1.1 17.4,31,1.2 31,38,1.3 43.6,38.4,1.2 46.6,27,1.5 53,22.6,1.2 45,49.6,1.2 30.4,51,1.1 15.6,47.8,1.3 6,48.4,1.1 48.6,4.4,1.4 9.6,5.6,1.2 54.4,34.4,1.1 35,57.6,1 51,53,1.3 20,29.6,1 12.2,58,1'
    .split(' ')
    .map((p, i) => {
      const [x, y, s] = p.split(',').map(Number)
      return [`N:rock_stone_${[38, 35, 39, 33, 36, 37][i % 6]}`, x, y, i * 71, { name: 'Валун', size: [s * 0.8, s], ft: 3, move: true, tint: '#d9ccb2' }]
    })
const mist = (x: number, y: number, rot: number, size: number, i = 0): Item => [
  i % 2 ? 'A:cloud_high_a03' : 'A:cloud_high_a01',
  x,
  y,
  rot,
  { ...flat('Густой туман'), z: 7, size: [size * 1.15, size * 1.1], tint: '#c4c9d0' },
]
const fog: Item[] = [
  mist(14.5, 24, 10, 6),
  mist(17, 42.6, 80, 6, 1),
  mist(31, 48.6, 200, 7),
  mist(43.6, 35, 40, 7, 1),
  mist(47, 47, 150, 6),
  mist(31, 58.6, 20, 6, 1),
  mist(11, 50, 120, 7),
  mist(50, 12, 60, 8, 1),
  mist(16, 7, 0, 7),
  mist(53.6, 26, 90, 6, 1),
  mist(31.6, 32, 10, 5),
  mist(4, 38, 30, 5, 1),
]

/** то, что видно и с башни */
const SLOPE: Item[] = [
  ...tents,
  ...fires,
  ...debris,
  ...bushes,
  ...boulders,
  // Hc1: лоси, бочонок бренди
  log(18.4, 57.1, 330),
  log(21.7, 58.5, 90),
  ['D:barrel_2a', 21.4, 56.8, 0, { ...waist('Бочонок бренди'), scale: 0.6 }],
  // Hc2: колышек медведя
  ['B:Pillar_Wood_Round_05', 40.4, 58.5, 0, { name: 'Колышек с поводком: Сила, Сл 20', ft: 2, scale: 1.3 }],
  log(36.9, 55.4, 90),
  // Hc3
  log(23, 41, 0),
  log(21, 39.2, 90),
  // Hc4: мясо на вертелах
  ['I:meat_slab_1a', 7.9, 31.4, 20, { ...small('Мясо на вертеле'), scale: 0.6 }],
  log(8.9, 32.9, 60),
  log(5, 31.4, 90),
  // Hc5: скрипка
  log(11, 19.4, 80),
  ['B:Instrument_Lute_01', 11.2, 20.4, 30, { ...small('Скрипка Гариены'), scale: 0.6 }],
  // Hc6: трое спят у костра
  mat(35.1, 44.4, 230),
  mat(37.2, 45.1, 180),
  mat(39, 44.3, 120),
  // Hc7
  log(48.2, 35.9, 90),
  ['D:skulls_2a', 47.4, 37.9, 0, { ...flat('Обглоданные кости'), scale: 0.6 }],
]

export const AT_HILL: Item[] = [
  ...SLOPE,
  ...giant,
  ...fog,
  ...POSTS.map(([x, y]): Item => ['B:Pillar_Wall_Wood_01', x, y, 0, { name: 'Стойка лесов', ft: 10, size: [0.36, 0.36] }]),
  lantern(23.5, 14.2),
  lantern(30.2, 17.3),
  lantern(33.5, 13.4),
  ['D:ladder_1ba', 24, 12.2, 0, { name: 'Лестница на леса', z: 4, scale: 0.75 }],
  ['D:ladder_1ba', 33, 12.2, 0, { name: 'Лестница на леса', z: 4, scale: 0.75 }],
  // бывший главный вход завален с обеих сторон
  ['B:Debris_Castle_Pile_06', 27.9, 16.4, 10, { name: 'Главный вход завален камнем', ft: 3, z: 3 }],
  ['B:Debris_Castle_Pile_03', 28.7, 16.5, 80, { name: 'Главный вход завален камнем', ft: 3, z: 3 }],
  ['B:Debris_StoneWall_10', 29.4, 16.4, 200, { name: 'Главный вход завален камнем', ft: 3, z: 3 }],
  // псарня
  ['D:skulls_4a', 40.4, 13.4, 0, { ...flat('Горелые кости'), scale: 0.9 }],
  ['D:skulls_3a', 37.4, 10.6, 60, { ...flat('Горелые кости'), scale: 0.7 }],
  ['S:hay_stack_02', 40.6, 15.8, 20, { ...flat('Солома'), scale: 1.2 }],
  // H6: груда обломков посреди башни
  ['I:rubble_woods_5a', 28.8, 13.2, 20, { ...flat('Груда обломков: мебель и доски сверху'), z: 2, scale: 0.95 }],
  ['I:rubble_woods_1b', 27.6, 13.9, 60, { ...flat('Груда обломков'), z: 2 }],
  ['I:rubble_woods_3d', 30, 13.9, 200, { ...flat('Груда обломков'), z: 2 }],
  ['D:broken_table_1b', 28.6, 14.9, 30, { ...flat('Сломанный стол'), z: 3, scale: 0.7 }],
  ['D:broken_stool_1a', 30.4, 12.3, 70, { ...flat('Сломанный табурет'), z: 3 }],
  ['I:rubble_wood_10b', 26.8, 9.9, 80, { ...flat('Горящая балка'), z: 2 }],
  ['I:rubble_wood_10b', 30.6, 9.9, 280, { ...flat('Горящая балка'), z: 2 }],
  ['B:Fire_03', 26.7, 9.9, 0, { ...flat('Магмины жгут балки'), z: 5, scale: 0.8, light: 30, steady: true }],
  ['B:Fire_05', 30.6, 9.9, 0, { ...flat('Магмины жгут балки'), z: 5, scale: 0.7, light: 25, steady: true }],
]

/** склон глазами с высоты: темнее, без света и теней */
const seen = (tint: string): Item[] =>
  [...SLOPE, ...giant].map(([ref, x, y, rot, o]): Item => [
    ref,
    x,
    y,
    rot,
    { size: o?.size, scale: o?.scale, name: `Внизу: ${o?.name?.toLowerCase()}`, flat: true, z: (o?.z ?? 3) - 10, tint: o?.tint ?? tint },
  ])

export const AT_GATE: Item[] = [
  ...seen('#bdb9b6'),
  ['D:ladder_1ba', 24, 12.2, 0, { name: 'Лестница вниз', z: 4, scale: 0.75 }],
  ['D:ladder_1ba', 33, 12.2, 0, { name: 'Лестница вниз', z: 4, scale: 0.75 }],
  lantern(23.4, 14.8),
  lantern(33.6, 17.4),
  ['B:Weapons_Barell_Spears', 26, 17.3, 0, { ...waist('Бочонок болтов'), scale: 0.6 }],
  ['D:bucket_2a', 32.6, 17.3, 0, { name: 'Ведро раствора', ft: 1, z: 3 }],
  ['I:rubble_wood_11a', 33.5, 15.2, 5, { ...flat('Доски для ремонта'), z: 3, scale: 0.8 }],
  ['I:rubble_wood_11a', 33.2, 15.3, 355, { ...flat('Доски для ремонта'), z: 3, scale: 0.8 }],
  // H5: вокруг дыры уютно
  ['D:table_1a', 26, 15.2, 0, { ...waist('Столик'), scale: 0.75 }],
  ['D:chair_6c', 26.9, 15.2, 270, { name: 'Кресло', z: 2, scale: 0.8 }],
  ['D:shelf_1a', 30.6, 15.35, 180, { name: 'Полка', ft: 5, move: true, scale: 0.7 }],
  lamp(26, 15.1, 20),
  ['B:Broken_Plank_02', 27.6, 12.7, 70, { ...flat('Обломанные доски'), z: 3, scale: 0.6 }],
  ['B:Broken_Plank_04', 29.8, 13.9, 100, { ...flat('Обломанные доски'), z: 3, scale: 0.6 }],
]
const cracks: Item[] = [
  ['B:Broken_Plank_03', 28.2, 12.5, 5, { ...flat('Гнилые доски: скрипят и прогибаются'), scale: 0.9 }],
  ['B:Broken_Plank_06', 29.2, 13.3, 350, { ...flat('Гнилые доски: скрипят и прогибаются'), scale: 0.9 }],
]
export const AT_BUNKS: Item[] = [
  ...seen('#aaa7a5'),
  ...cracks,
  // дюжина спальников у стен, где пол цел
  ...[25.9, 26.85, 27.8, 28.75, 29.7, 30.65].map((x) => mat(x, 14.95, 180, 'Спальник', 0.76)),
  ...[11.5, 12.5, 13.5].flatMap((y) => [mat(26.2, y, 270, 'Спальник', 0.76), mat(30.85, y, 90, 'Спальник', 0.76)]),
  lamp(31.4, 15.4, 10),
]
export const AT_STUDY: Item[] = [
  ...seen('#9a9795'),
  mat(26, 14.6, 180, 'Спальник Элизара'),
  ['D:table_10b', 30.9, 12.4, 90, { ...waist('Письменный стол: 250 зм, два опала, свиток'), scale: 0.8 }],
  ['B:Paper_Scatter_01', 30.9, 12.2, 20, small('Письма Вейнифер')],
  ['D:chair_6c', 30, 12.4, 90, { name: 'Кресло', z: 2, scale: 0.85 }],
  lamp(30.9, 13, 20),
  ['D:shelf_1b', 29.6, 15.35, 180, { name: 'Книжный шкаф', ft: 6, move: true, scale: 0.9 }],
  ['D:shelf_1b', 28, 15.35, 180, { name: 'Книжный шкаф', ft: 6, move: true, scale: 0.9 }],
  ['D:carpet_10a', 28.3, 12.9, 90, { ...flat('Прожжённый ковёр'), z: 0, size: [2.4, 3.6], tint: '#a8553f' }],
  ['D:ladder_1ba', 26.1, 10.4, 0, { name: 'Лестница к люку', z: 4, scale: 0.7 }],
]
const dung = (x: number, y: number, s: number): Item => ['B:Moss_Blue_04', x, y, x * 90, { ...flat('Помёт летучих мышей'), scale: s, tint: '#e6dfc8' }]
export const AT_ATTIC: Item[] = [
  ...seen('#8d8a88'),
  ...cracks,
  ['D:ladder_1ba', 26.1, 10.4, 0, { name: 'Люк в покои', z: 4, scale: 0.7 }],
  ['B:Ladder_Upright_01', 25.75, 12.5, 90, { name: 'Лестница к дыре в крыше', ft: 3, z: 4, scale: 0.8 }],
  ['D:rope_1a', 23.8, 12.9, 0, { ...small('Верёвка, 200 футов'), scale: 0.7 }],
  ['M:backpack_f_2c', 24.4, 12, 20, { ...small('Комплект для лазания'), scale: 0.6 }],
  dung(27.4, 14.8, 0.6),
  dung(30.4, 12, 0.7),
  dung(29, 11.3, 0.5),
  dung(30.8, 14.6, 0.6),
]
