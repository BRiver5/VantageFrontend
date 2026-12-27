/** Обстановка лагеря по областям N9a–N9i. 0° – спинка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import { seededRandom } from '../../../lib/random'
import { furnish, type XY } from '../frost-dougan/place'
import type { Item, Look } from '../plan'
import { barrel, bed, bush, candle, chest, cloaks, crate, flat, hearth, lamp, mist, rug, seat, shoes, small, steps, waist } from '../strahd-village/kit'
import { DUGOUTS, inWagon, KASIMIR, offHome, offTrail, polar, STONES, type Wagon, WAGONS } from './place'

// ─── лес по углам поляны ───
const KINDS = ['07', '10', '09']
const WOOD: Item[] = (() => {
  const next = seededRandom(91)
  const out: XY[] = []
  for (let i = 0; i < 4000; i++) {
    const p: XY = [-28.6 + next() * 57.2, -23.6 + next() * 52.2]
    const far = Math.hypot(p[0], p[1] * 0.96)
    if (far > 29.2 && offTrail(p) > 2.5 && offHome(p) > 5.6 && out.every(([x, y]) => Math.hypot(x - p[0], y - p[1]) > 2.35)) out.push(p)
  }
  return out.map(([x, y], i): Item => {
    const d = Math.min(2.4 + (i % 4) * 0.22, 2 * Math.min(30 - Math.abs(x), y + 25, 30 - y))
    return [`S:bush_${KINDS[i % 3]}a`, x, y, (i * 67) % 360, { name: 'Деревья', ft: 15, z: 5, size: [d, d], move: true }]
  })
})()
const SHRUBS: Item[] = (
  [
    [-7.6, -21.4, 1.1],
    [-21.6, -9.6, 1.2],
    [-20.4, -11, 0.9, '10'],
    [21.4, -9.8, 1.2, '10'],
    [9, -17.4, 1],
    [-10.6, 20.4, 1.2],
    [-9.4, 21.4, 0.9, '10'],
    [10, 20.2, 1.1, '10'],
    [22.6, 7.4, 1.2],
    [-23.4, 8, 1.1, '10'],
    [4.4, -15.4, 0.9, '10'],
    [-14.6, 6.6, 0.9],
    [15.6, 5.6, 1],
    [-4.8, 16.6, 0.9],
    [7.6, 26.6, 1.2],
    [-7.6, 27, 1.1, '10'],
  ] as const
).map(([x, y, size, kind]) => bush(x, y, size, kind))
const FOG: Item[] = [
  mist(-20, -8, 20, 5),
  mist(20.6, -8.6, 160, 5),
  mist(-9.6, 24, 60, 5),
  mist(11, 23.6, 200, 5),
  mist(-13, 19.6, 0, 4),
  mist(23.6, 8.8, 90, 4),
  mist(-23, 8.6, 270, 4),
  mist(-9, -21, 10, 4.5),
  mist(2.6, -23, 190, 3.6),
]

// ─── лошади: головой к камню, тридцать голов ───
const HITCHED: Item[] = STONES.flatMap(([x, y], n): Item[] => [
  [`S:rock_stone_0${n + 1}`, x, y, n * 70, { name: 'Каменный блок, к нему привязаны лошади', ft: 2, z: 3, size: [0.62, 0.56], move: true }],
  ...Array.from({ length: 6 }, (_, i): Item[] => {
    const turn = n * 17 + i * 60 + (i % 2 ? 5 : -4)
    const [a, b] = polar(1.32, turn)
    const riding = n === 4
    const horse: Look = { name: riding ? 'Осёдланная ездовая лошадь' : 'Упряжная лошадь', ft: 6, z: 4, scale: 0.52, move: true }
    return [
      [(i + n) % 3 ? 'B:Horse_01' : 'B:Horse_02', x + a, y + b, turn, horse],
      ...(riding ? [['I:cloth_1a', x + a * 1.02, y + b * 1.02, turn, { name: 'Седло', z: 5, scale: 0.55, tint: '#9a6a42' }] as Item] : []),
    ]
  }).flat(),
])

// ─── шатёр ───
const fire = (x: number, y: number): Item[] => [
  ['B:Pit_Fire_03', x, y, 0, { name: 'Шипящий костёр', ft: 2, z: 2, scale: 0.62, light: 14, steady: true }],
  ['B:Smoke_02', x + 0.5, y - 0.45, 40, { ...flat('Дым'), z: 5, size: [1.3, 1.1], tint: '#cfc8c0' }],
]
const empty = (x: number, y: number, rot: number, n = 'a'): Item => [`D:barrel_side_3${n}`, x, y, rot, { ...waist('Пустая винная бочка'), scale: 0.72 }]
const bottle = (x: number, y: number, rot: number, n = 'a'): Item => [`D:bottle_side_1${n}`, x, y, rot, small('Пустая бутылка', 0.8)]
const BIG_TENT: Item[] = [
  ...fire(-1.45, -1.55),
  ...fire(1.55, -1.6),
  ...fire(-0.45, 2.2),
  ['B:Pillar_Wood_Round_01', 0, 0, 0, { name: 'Центральный столб', ft: 12, z: 3, size: [0.34, 0.34], move: true }],
  ['D:rope_1a', 0.22, 0.12, 30, { ...flat('Верёвка на запястьях Алексея'), z: 4, scale: 0.4 }],
  ['D:rope_3a', 1.45, 0.75, 250, { ...flat('Кнут'), z: 4, scale: 0.55 }],
  ['B:Blanket_Animal_Hide_02', -2.5, 0.9, 20, { ...flat('Шкура'), scale: 0.9 }],
  ['B:Blanket_Animal_Hide_01', 2.4, 2, 70, { ...flat('Шкура'), scale: 0.9 }],
  ['M:pillow_1a', 0.4, -3.1, 10, { ...flat('Подушка'), scale: 0.6 }],
  ['D:pillow_3a', 3.1, -0.6, 40, { ...flat('Подушка'), scale: 0.6 }],
  barrel(0.1, 3.4, 'Почти пустой бочонок', 0.55),
  bottle(-2.2, -2.2, 40),
  bottle(-1.6, 0.5, 130, 'b'),
  bottle(0.9, -2.5, 260, 'c'),
  bottle(1.6, 2.7, 80),
  bottle(-1.6, 2.6, 10, 'b'),
  ['D:instrument_1a', -3, -0.3, 70, small('Скрипка', 0.5)],
  // бочки и дрова у шатра
  empty(-1, -4.75, 20),
  empty(-0.2, -5, 95, 'b'),
  empty(0.5, -4.6, 60, 'c'),
  empty(3.7, -3.1, 130),
  empty(4.45, -2.5, 45, 'b'),
  ['B:Barrel_Broken_01', 4.2, -3.5, 0, { ...waist('Разбитая бочка'), scale: 0.65 }],
  ['D:logs_2', 2.2, -4.4, 15, { ...waist('Дрова'), scale: 0.5 }],
]

// ─── фургоны ───
const bunk = (w: Wagon, right: number, fore: number, n = '1b'): Item => [
  `M:matras_blanket_${n}`,
  ...inWagon(w, right, fore),
  w.rot,
  { name: 'Лежанка', ft: 1, z: 2, size: [0.75, 1.3] },
]
const mats = ['1b', '2c', '3d', '4e', '5a', '1c', '2d', '3e']
const goods = (w: Wagon, i: number): Item[] => {
  const put = (ref: string, right: number, fore: number, turn: number, look: Look): Item => [ref, ...inWagon(w, right, fore), w.rot + turn, look]
  switch (w.kind) {
    case 'e': // Луваш: беспорядок, печка, гамак дочери, золотые колпаки
      return [
        put('D:stove_2a', 0.52, 0, 0, { name: 'Железная печка', ft: 3, z: 3, scale: 0.6, light: 8, steady: true, move: true }),
        put('B:Blanket_Messy_01', 0, 1.1, 90, { name: 'Гамак Арабэлль, в нём кукла с глазами-пуговицами', ft: 3, z: 3, size: [0.6, 1.4] }),
        put('B:Blanket_Animal_Hide_02', -0.35, -0.1, 20, { ...flat('Плешивая шкура'), z: 2, scale: 0.75 }),
        put('I:cloth_gr_1b', -0.4, -0.9, 60, { ...flat('Грязная одежда'), z: 2, scale: 0.5 }),
        put('I:cloth_gr_3d', 0.4, -1, 200, { ...flat('Грязная одежда'), z: 2, scale: 0.45 }),
        put('D:sack_1a', -0.55, 0.45, 10, small('Пустой бурдюк', 0.5)),
        put('D:sack_1b', 0.55, -0.55, 70, small('Пустой бурдюк', 0.45)),
        ...[1, -1].flatMap((side) =>
          [0.72, -0.72].map((fore) => put('I:plate_f_1a', side * 1.33, fore, 0, { name: 'Золотой колпак в виде солнца', z: 4, scale: 0.62, tint: '#ffd23f' })),
        ),
      ]
    case 'f':
      return [
        bunk(w, -0.42, 0.78, mats[i % 8]),
        bunk(w, 0.42, -0.35, mats[(i + 3) % 8]),
        put('D:bottle_side_1b', -0.5, -0.5, 40, small('Пустая бутылка', 0.7)),
        put('D:bottle_side_1c', 0.55, 0.75, 110, small('Пустая бутылка', 0.7)),
      ]
    case 'g':
      return [
        put('D:side_table_1a', -0.42, 0.12, 0, { ...waist('Ящик вместо стола: кости и кружки'), move: false, scale: 0.55 }),
        put('B:Mug_01', -0.5, 0.2, 40, { ...small('Кружка', 0.8), z: 5 }),
        put('B:Mug_04', -0.3, -0.02, 200, { ...small('Кружка', 0.8), z: 5 }),
        put('D:barrel_1b', 0.62, 1.2, 0, waist('Бочонок')),
        put('D:bottle_side_1a', 0.5, -1.15, 70, small('Бутылка', 0.7)),
      ]
    case 'h':
      return [
        bunk(w, 0.45, 0.8, mats[i % 8]),
        put('M:carpet_r_12a', -0.15, -0.55, 0, { ...flat('Коврик, на нём играют дети'), z: 2, scale: 0.5 }),
        put('B:Instrument_Drum', 0.6, -0.2, 0, small('Барабан', 0.5)),
        put('D:chest_4aa', -0.55, 1.2, 0, { ...waist('Сундук с нарядами'), scale: 0.45 }),
      ]
    case 'i':
      return [
        put('D:chest_4aa', -0.5, 1.15, 0, { ...waist('Деревянный сундук: 1200 эм'), move: false, scale: 0.55 }),
        put('D:chest_1a', 0.5, 1.15, 0, { ...waist('Железный сундук: 650 зм'), move: false, scale: 0.55, tint: '#a8b0ba' }),
        put('I:chair_6a', 0.45, 0.25, 90, { name: 'Деревянный трон с позолотой', ft: 4, z: 3, scale: 0.95, tint: '#ffd970' }),
        put('B:Cloth_Rolled_03', -0.62, 0.1, 0, { name: 'Скатанный ковёр с единорогом', ft: 1, z: 2, scale: 1.7 }),
        put('I:chest_1a', 0.55, -0.55, 0, { name: 'Ониксовая шкатулка: украшения и зелье яда', z: 3, scale: 0.45, tint: '#4a4650' }),
        put('D:crate_1a', 0.5, -1.1, 8, { ...waist('Ящичек с двенадцатью фальшивыми зельями'), move: false, scale: 0.4 }),
        put('D:potion_1a', 0.42, -1.05, 0, { ...small('Фальшивое зелье', 0.8), z: 5 }),
        put('D:potion_1b', 0.6, -1.2, 0, { ...small('Фальшивое зелье', 0.8), z: 5 }),
      ]
  }
}
const CARAVAN: Item[] = WAGONS.flatMap((w, i): Item[] => {
  const put = (right: number, fore: number) => inWagon(w, right, fore)
  return [
    [`M:caravan_undercarriage_1${w.plank}`, ...put(0, 0), w.rot, { ...flat('Колёса фургона', [2.66, 2.7]), z: 0 }],
    [`M:caravan_top_1${w.plank}`, ...put(0, 0), w.rot, { ...flat('Пол фургона', [1.78, 2.96]), z: 1 }],
    ['M:caravan_lead_3d', ...put(0, 2.1), w.rot, { ...flat('Оглобли', [0.95, 1.25]), z: 1 }],
    ...(w.kind === 'e'
      ? []
      : [['D:lantern_1c', ...put(-0.68, w.kind === 'h' ? 0.5 : 0.62), w.rot, { name: 'Фонарь', z: 5, scale: 0.45, light: 5, steady: true }] as Item]),
    ...goods(w, i),
  ]
})

// ─── землянки ───
const eaves = (x: number): Item => lamp(x, 3.5, 180, 8, 'Резной фонарь под карнизом')
const bench = (x: number, y: number, rot: number): Item => ['D:bench_7a', x, y, rot, { name: 'Скамья', ft: 2, z: 2, size: [1.35, 0.36] }]
const table = (x: number, y: number): Item => ['D:table_10a', x, y, 90, { ...waist('Стол'), size: [1.5, 0.7] }]
const god = (n: number, y: number): Item => [
  `B:Statue_Wall_0${n}`,
  -2,
  y,
  270,
  { name: 'Деревянная статуэтка эльфийского бога в нише', ft: 5, z: 4, scale: 0.42, tint: '#c79a68' },
]
const home = (i: number): Item[] => [
  steps(0, 3.62, 0, [1.05, 0.42], 'Порог'),
  hearth(0, -2.88, 0, 14, 'Очаг'),
  table(-0.95, -0.7),
  bench(-1.55, -0.7, 90),
  bench(-0.36, -0.7, 90),
  cloaks(-1.4, 1.36, 0, 'Серые плащи', 1),
  ...(i % 2 ? [crate(1.65, 2.75, 10, 'Ящик с припасами', 0.5)] : [barrel(1.7, 2.75, 'Бочка с водой', 0.6)]),
  shoes(-1.7, 2.9, 90),
  lamp(2.04, 2, 90, 12),
  eaves(-1.5),
]
const HOMES: Item[] = [
  ...DUGOUTS.flatMap((h, i) =>
    furnish(h, [
      ...home(i),
      bed('D:bed_5a', 1.65, -2.2, 0, [0.8, 1.6], 'Постель'),
      bed('D:bed_5a', 1.65, -0.35, 0, [0.8, 1.6], 'Постель'),
      bed('D:bed_5a', -1.65, -2.35, 0, [0.8, 1.6], 'Постель'),
      [i % 2 ? 'D:weapon_1a' : 'D:weapon_1b', 2, 1.95, 0, { name: 'Длинный лук', z: 4, scale: 0.6 }],
      candle(-0.95, -0.5, 6),
    ]),
  ),
  ...furnish(KASIMIR, [
    ...home(0),
    ['M:carpet_r_7a', 0.6, -1, 0, rug('Круглый ковёр', [1.7, 1.7])],
    bed('D:bed_5a', 1.6, -2.35, 0, [0.85, 1.65], 'Кровать Казимира'),
    god(3, -2.6),
    god(4, -1.7),
    god(5, 0.15),
    god(6, 0.8),
    ['I:curtain_rail_1a', 2.02, -0.2, 90, { name: 'Гобелен: лес, полный света', z: 4, size: [1.9, 0.24], tint: '#4f8a4a' }],
    ['D:books_side_2a', -0.95, -0.95, 20, { name: 'Книга заклинаний в кожаном переплёте', z: 4, scale: 0.5 }],
    candle(-0.95, -0.35, 8),
    chest(1.72, 0.9, 90),
    seat(0.9, -1.9, 200),
    eaves(1.5),
  ]),
]

export const ITEMS: Item[] = [...WOOD, ...SHRUBS, ...FOG, ...HITCHED, ...CARAVAN, ...BIG_TENT, ...HOMES]
