/** Обстановка аббатства по областям S6–S24. 0° – спинка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import type { XY } from '../frost-dougan/place'
import type { Item } from '../plan'
import { barrel, candle, chest, crate, flat, lamp, lantern, litter, mist, shelf, small, steps, tall, waist, web, wooden } from '../strahd-village/kit'
import { BEDS, CELLAR, clear, GROUND, SHEDS, UPPER } from './place'

const tone = (v: number) => `#${Math.round(v).toString(16).padStart(2, '0').repeat(3)}`
/** марш: ступени от первой точки к последней, яркость меняется от входа к концу */
const flight = (from: XY, to: XY, rot: number, n: number, shade: [number, number], wood: boolean, name: string): Item[] =>
  Array.from({ length: n }, (_, i): Item => {
    const t = i / (n - 1)
    const [ref, x, y, r, look] = (wood ? wooden : steps)(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, rot, [1.8, 0.42], name)
    return [ref, x, y, r, wood ? look : { ...look, tint: tone(shade[0] + (shade[1] - shade[0]) * t) }]
  })

// ─── склоны ───
const pine = (x: number, y: number, d: number, i: number): Item => [
  i % 3 ? `S:bush_${['07', '10', '09'][i % 3]}a` : `S:tree_snow_0${(i % 8) + 1}`,
  x,
  y,
  (i * 67) % 360,
  { name: 'Сосна в снегу', ft: 25, z: 5, size: [d, d], move: true, tint: i % 3 ? '#b8a878' : '#dfe6e2' },
]
const PINES: [number, number, number][] = [
  // лес на верхних уступах
  [48, -3.4, 3.8], [52, -1.2, 3.6], [56.4, -3.6, 4], [61, -2, 3.6], [65.8, -3.4, 3.6], [70.6, -1.6, 3.4], [74, -4, 3], [47.4, 1.4, 3.4], [51.2, 3, 3.8], [55.6, 1.6, 3.6],
  [60, 2.8, 4], [64.8, 1.4, 3.4], [69.4, 3.6, 3], [48.6, 6.4, 3.6], [53.4, 7.2, 3.4], [58, 7, 3.6], [63, 6.4, 3.2], [50.2, 10.8, 3.4], [55, 11.4, 3.2], [60.2, 10.8, 3],
  // по одной на склоне
  [56.4, 22, 2.2], [51.2, 18.5, 2.6], [46.4, 22, 2.4], [41.9, 21.4, 2.6], [37.7, 17.6, 2.8], [33.2, 14, 2.6], [33, 19.4, 2], [34.6, 9.6, 2.4], [31.8, 5, 2.2], [35, -1.4, 2.8],
  [40.6, 8, 2.6], [40.8, 1.6, 2.4], [25.8, -1.8, 3], [24.6, -4.6, 2.4], [71, 16.4, 1.9], [73.6, 24, 2.6], [73.6, 29.6, 2.4],
  // кладбище
  [15.6, 11.2, 1.8], [12.4, 11.6, 1.8], [7.4, 12, 1.8], [5, 17.4, 1.5], [7.6, 21.6, 1.5],
  // под обрывом
  [22, 49.6, 2.2], [31, 50, 1.9], [38.6, 50, 1.9], [46, 50, 1.9], [55, 49.6, 2.4], [62, 48, 2.8], [67.6, 46, 3], [73, 43.6, 3], [70, 49.4, 2.8], [0.4, 48.6, 2.4],
  [5.4, 48.8, 2.8], [-3.6, 46.4, 2.8], [-8.6, 42.6, 3], [-8.8, 49, 3], [-9.6, 39, 2.2], [-9.6, 22, 2.2], [14.4, 49.8, 2.2], [-6.4, -4.2, 2.4], [-0.6, -4.8, 2],
] // prettier-ignore
const SLOPE: Item[] = [
  ...PINES.filter(([x, y, d]) => clear(x, y, d / 2)).map(([x, y, d], i) => pine(x, y, d, i)),
  mist(-6, 28, 20, 6),
  mist(12, 47, 190, 7),
  mist(42, 46.4, 40, 6),
  mist(66, 42, 200, 6),
  mist(40, 12, 80, 6),
  mist(-7, 4, 10, 5),
]

// ─── S6, S7 ───
const NAMES = ['Брат Мартек', 'Брат Вален', 'Сестра Констанция', 'Сестра Ленора']
const stone = (x: number, y: number, i: number, rot = 0): Item => [
  `D:gravestone_${['1a', '5b', '7a', '4a', '6a'][i % 5]}`,
  x,
  y,
  rot + ((i * 7) % 11) - 5,
  { ...waist(NAMES[i] ?? 'Могила жреца или монахини'), z: 2, move: false, scale: 1 },
]
const GRAVES: Item[] = [
  ...[5, 7, 9].flatMap((y, r) => [7.4, 9.2, 11, 12.8, 14.6].map((x, i) => stone(x + (r % 2) * 0.4, y, r * 5 + i))).filter(([, x, y]) => !(y === 9 && x < 9)),
  ...[13.4, 15.6, 19.4, 24, 26].map((y, i) => stone(4.4 + (i % 2) * 0.3, y, i + 15, 90)),
  ...[14.6, 25.6, 28].map((y, i) => stone(7.3, y, i + 20, 90)),
  ['D:gravestone_2a', 5.6, 19.4, 270, { ...waist('Могила с розами: «Петровна», выемка в виде солнца'), z: 3, scale: 1.1, tint: '#e8c9bd' }],
]
const sleep = (x: number): Item[] => [
  ['I:cloth_gr_3d', x, 2.7, 20, { ...flat('Грязные шкуры, под ними спят'), z: 1, size: [1.6, 1.3], tint: '#8a7258' }],
  ['B:Broken_Pole_01', x - 0.8, 2.3, 80, { ...small('Лопата у стены', 1.2) }],
  ['S:bush_09a', x + 0.75, 2.25, 10, { ...small('Сеть с ветками и иглами', 1), size: [0.7, 0.6], tint: '#8a8468' }],
]

// ─── S9: сад ───
const scarecrow = (x: number, y: number, rot: number, name: string, n = ''): Item => [
  `S:scarecrow_01${n}`,
  x,
  y,
  rot,
  { name, ft: 6, z: 4, scale: 0.95, tint: '#c8bda8' },
]
const GARDEN: Item[] = [
  ...BEDS.flatMap(([x, y, w, h], b) =>
    Array.from({ length: 4 }, (_, c) =>
      Array.from({ length: Math.floor((h - 0.4) / 1.15) }, (_, r): Item => [
        `S:crop_${(r + c + b) % 3 ? 'carrots_02B' : 'spinach_04C'}`,
        x + (w * (c + 0.5)) / 4,
        y + 0.8 + r * 1.15,
        (r * 70 + c * 50) % 360,
        { ...flat((r + c) % 2 ? 'Мёрзлая репа' : 'Вялый кабачок'), z: 2, scale: 0.9 },
      ]),
    ).flat(),
  ),
  scarecrow(62.2, 26.8, 15, 'Пугало'),
  scarecrow(57, 39, 345, 'Южное пугало, потолще', 'A'),
  mist(60, 37, 60, 4),
]

// ─── S12: двор ───
const chained = ([[x, y, w, h], side]: (typeof SHEDS)[number], i: number): Item => [
  'B:Broken_Crate_0' + ((i % 4) + 1),
  x + (side === 'e' ? 0.4 : side === 'w' ? w - 0.4 : 0.4),
  y + (side === 's' ? 0.4 : side === 'n' ? h - 0.4 : 0.4),
  i * 50,
  { ...flat('Разбитый курятник, к стене прикована цепь'), z: 2, size: [0.65, 0.6] },
]
const trough = (x: number, y: number): Item => ['B:Trough_Base', x, y, 135, { ...waist('Гнилое корыто', [0.55, 1.4]), move: false, tint: '#9a8c7a' }]
const post = (x: number, y: number): Item => [
  'B:pillar_wood_04',
  x,
  y,
  0,
  { name: 'Столб с железным кольцом', tint: '#a08870', ft: 5, z: 3, size: [0.35, 0.35], move: true },
]
const COURTYARD: Item[] = [
  ['S:well_stone_02', 20.1, 33.1, 0, { ...waist('S12a. Колодец с воротом, 80 футов'), size: [2, 1.9] }],
  ...SHEDS.map(chained),
  trough(14.95, 35.05),
  trough(16.65, 36.75),
  trough(18.35, 38.45),
  post(22.6, 38.4),
  post(25, 38.4),
  mist(16, 29.4, 30, 5),
  mist(24.4, 36.2, 200, 5),
  mist(18, 34.4, 100, 4),
  lamp(14 - 1.3, 26.2, 180, 10),
  ['B:Painting_Wall_01', 22.8, 27.4, 45, { name: 'Медная табличка: «Да исцелит её свет все болезни»', z: 5, scale: 0.6, tint: '#c98a50' }],
]

// ─── S13 ───
const GOLD = '#f0c860'
const HALL: Item[] = [
  ['D:fireplace_4b', 14, 14.8, 0, { ...tall('Камин с котлом', [2.4, 1.7]), light: 22, steady: true }],
  ['M:cauldron_2b', 14, 15.35, 0, { ...small('Котёл: суп из репы и кролика', 0.8), size: [0.8, 0.8] }],
  ['A:bell_church_01', 14, 14.12, 0, { name: 'Золотой диск с солнцем, 750 зм; за ним ниша', z: 5, size: [0.7, 0.7], tint: GOLD }],
  ...[12.2, 15.9].map((x): Item => ['B:Table_Wooden_Long_01', x, 17.9, 0, waist('Длинный стол', [3.7, 0.95])]),
  ...[11, 12.2, 13.4, 14.7, 15.9, 17.1].flatMap((x): Item[] => [
    ['D:chair_6a', x, 17.1, 0, { name: 'Стул', ft: 2, scale: 0.75 }],
    ['D:chair_6a', x, 18.7, 180, { name: 'Стул', ft: 2, scale: 0.75 }],
  ]),
  ...[10.9, 13, 15.1, 17.2].map((x, i): Item => [
    'B:Candle_Bistand_01',
    x,
    17.9,
    0,
    { name: 'Золотой подсвечник, 250 зм', z: 5, scale: 0.8, ...(i % 2 && { light: 10, steady: true }) },
  ]),
  // вверх – деревянная, вниз – каменная
  ...flight([12.8, 23], [11.2, 23], 90, 5, [0, 0], true, 'Лестница на чердак'),
  ['B:Bed_Floor_03', 10, 23, 90, { ...flat('Площадка лестницы', [1.85, 1.85]), tint: '#c08a58' }],
  ...flight([10, 21.8], [10, 20.2], 0, 5, [0, 0], true, 'Лестница на чердак'),
  ...flight([15.2, 23], [16.8, 23], 90, 5, [215, 165], false, 'Лестница в погреб'),
  ['D:stairs1', 18, 23, 90, { ...flat('Площадка лестницы', [1.8, 1.8]), tint: tone(140) }],
  ...flight([18, 21.8], [18, 20.2], 0, 5, [120, 60], false, 'Лестница в погреб'),
  lamp(13.7, 24 - 0.18, 180, 10),
]

// ─── S14, S15 ───
const broken = (ref: string, x: number, y: number, rot: number, name: string, scale = 1): Item => [
  `B:${ref}`,
  x,
  y,
  rot,
  { ...flat(name), z: 2, scale, tint: '#b8a898' },
]
const bowl = (x: number, y: number): Item => ['B:Endtable_Round', x, y, 0, { ...small('Миска для супа', 0.45), z: 2 }]
const bone = (x: number, y: number, rot: number): Item => ['K:skeleton_chest_02', x, y, rot, { ...flat('Обглоданные кости'), z: 2, scale: 0.5 }]
const rags = (x: number, y: number, rot: number, n: string): Item => [
  `D:clothing_rubble_${n}`,
  x,
  y,
  rot,
  { ...flat('Рваные тряпки'), z: 2, scale: 0.8, tint: '#a89a88' },
]
const MADHOUSE: Item[] = [
  broken('Table_Broken_02', 30.4, 35, 15, 'Обломки стола'),
  broken('Chair_Broken_02', 32.2, 34.8, 60, 'Обломки стула'),
  ...flight([30, 41.75], [30, 38.3], 0, 10, [215, 120], false, 'Лестница наверх'),
  web(32.7, 43.7, 180),
  web(48.7, 38.3, 90),
  litter(36.4, 39.3, 30, 0.8),
  litter(44.2, 38.8, 200, 0.8),
  // a: трое в юго-западном углу
  broken('BedFrame_Broken_01', 36.2, 35.2, 10, 'Сломанная кровать', 0.9),
  rags(35, 36.4, 40, '9a'),
  bowl(35.6, 37.4),
  // b: за статуей
  ['D:statue_33a', 40.3, 34.7, 0, { ...tall('Деревянная святая Марковия, вся в следах укусов'), scale: 0.95, tint: '#c79a6a' }],
  broken('Bench_Broken_01', 38, 34.6, 5, 'Сломанная скамья', 0.8),
  rags(37.7, 37.3, 100, '10a'),
  // c: круг
  rags(41.6, 34.6, 0, '4a'),
  litter(44.5, 37.4, 60, 0.7),
  // d: пусто, только миски
  ...([[45.5, 34.4], [48.5, 34.5], [48.5, 37.5]] as XY[]).map(([x, y]) => bowl(x, y)), // prettier-ignore
  // e: кости
  ...([[33.6, 43.6, 20], [36.3, 40.5, 150], [35, 42.1, 80], [36.5, 43.5, 250]] as [number, number, number][]).map((b) => bone(...b)), // prettier-ignore
  ['B:Blood_08', 34.6, 41.4, 90, { ...flat('Грязь на полу'), scale: 0.9, tint: '#6a5a40' }],
  // f
  broken('BedFrame_Broken_02', 37.8, 43, 90, 'Сломанная кровать', 0.8),
  litter(40.3, 40.7, 120, 0.8),
  // g: хлам по углам
  broken('Table_Broken_Half_02', 41.8, 43.4, 0, 'Хлам', 0.8),
  broken('Broken_Stool_01', 44.5, 40.5, 40, 'Хлам', 0.9),
  rags(44.4, 43.5, 200, '13a'),
  // h: форт
  ['B:Table_Broken_02', 47.4, 41.6, 0, { ...waist('Стена форта: столы и доски, укрытие три четверти', [2.2, 0.9]), ft: 4 }],
  ['B:Table_Broken_Half_02', 46.2, 42.9, 90, { ...waist('Стена форта: столы и доски, укрытие три четверти', [1.4, 0.9]), ft: 4 }],
  ['I:cloth_gr_2a', 47.9, 42.6, 10, { ...flat('Рваный гобелен'), z: 1, size: [1.7, 1.4], tint: '#8a5a50' }],
  broken('BedFrame_Broken_01', 45.6, 40.9, 90, 'Сломанная кровать', 0.6),
]

// ─── S16 ───
const lying = (x: number, y: number, rot: number, name: string): Item => ['D:barrel_side_3a', x, y, rot, { ...waist(name), size: [0.95, 1.1] }]
const WINE = 'Пурпурная наливка №3 и Красный Дракон: 57 бутылок'
const rack = (x: number, y: number, rot: number): Item => ['M:bottle_rack_a_2a', x, y, rot, { ...tall(WINE, [1.1, 0.5]), sight: false }]
const COLD: Item[] = [
  ...[11.9, 13, 14.1, 15.2].flatMap((x) => [rack(x, 15.6, 0), rack(x, 16.15, 180)]),
  ...[17.05, 18.15, 19.25, 20.35].flatMap((y) => [rack(11.65, y, 270), rack(12.2, y, 90)]),
  ['B:Bottle_Side_02', 13, 21.2, 30, small('Пустая бутылка «Шампань дю ле Стомп», внутри свиток', 0.7)],
  ...[14.8, 15.9, 17].map((y) => barrel(18.3, y, 'Бочка: Пурпурная наливка №3', 1)),
  ...([[13.8, 18.8], [15, 18.6], [14.3, 19.8]] as XY[]).map(([x, y]) => barrel(x, y, 'Пустая бочка «Винный Волшебник»', 1)), // prettier-ignore
  ...[9.8, 11.1, 12.2, 13.3].map((x) => lying(x, 23.2, 0, 'Бочка: Настойка Красный Дракон')),
  ...flight([18, 20.2], [18, 21.8], 0, 5, [110, 150], false, 'Лестница в главный зал'),
  ['D:stairs1', 18, 23, 90, { ...flat('Площадка лестницы', [1.8, 1.8]), tint: tone(170) }],
  ...flight([16.8, 23], [15.2, 23], 90, 5, [185, 235], false, 'Лестница в главный зал'),
  web(9.4, 14.4, 0),
  web(18.6, 14.4, 90),
  lamp(16.6, 14.2, 0, 14),
  lamp(9.2, 19.4, 270, 12),
]

// ─── S17–S24 ───
/** пугала стражников: по двое на каждом участке стены */
const GUARDS: [number, number, number][] = [
  [9.9, 28, 90], [9.9, 31.6, 90], [14.6, 34.3, 45], [17.8, 37.5, 45], [22, 43.1, 0], [26, 43.1, 0], [20.9, 27.3, 225], [26.4, 32.8, 225],
] // prettier-ignore
const guard = ([x, y, rot]: [number, number, number]) => scarecrow(x, y, rot, 'Пугало в рваной кольчуге с ржавым копьём', 'B')
const cot = (x: number, y: number, rot: number, i: number): Item => [
  i % 4 === 3 ? 'B:BedFrame_Broken_01' : 'B:Bed_Single',
  x,
  y,
  rot,
  { name: 'Железная кровать с гнилым матрасом', ft: 2, size: [0.98, 1.72], tint: '#98a2ac' },
]
const TOP: Item[] = [
  // S17
  ['A:bell_church_01', 14.2, 17.3, 0, { name: 'Колокол в тридцати футах над полом, вниз свисает верёвка', z: 6, size: [1.7, 1.7], flat: true }],
  ['B:Table_Dissection_02', 10.9, 17.4, 0, { ...waist('Стол: фигура под чёрным саваном'), size: [1.5, 2.3], tint: '#6a6670' }],
  ['D:table_10a', 10.1, 14.55, 0, waist('Столик: иглы, нитки, пилы', [1.4, 0.7])],
  small5('D:paper_1a', 10, 14.55, 'Иглы и нитки', 0.6),
  ['B:Bed_Floor_02', 17.9, 15.3, 0, { name: 'Лежанка Кловина, под шкурами три бутылки', ft: 2, size: [1.3, 2] }],
  ['I:cloth_gr_3d', 17.9, 15.5, 8, { ...flat('Шкуры'), z: 4, size: [1.3, 1.5], tint: '#9a7a58' }],
  ['D:table_10a', 16.6, 14.5, 0, waist('Столик', [0.8, 0.6])],
  lantern(16.6, 14.5, 16),
  ['D:instrument_1a', 15.8, 17.6, 200, { ...small('Виола Кловина', 0.65), z: 5 }],
  ...([[16.6, 15.7, 40], [16.2, 16.3, 110], [18.6, 17.3, 200], [16.9, 18, 300]] as [number, number, number][]).map(([x, y, rot]): Item => ['B:Bottle_Side_02', x, y, rot, small('Пустая бутылка', 0.7)]), // prettier-ignore
  ...flight([10, 20.2], [10, 21.8], 0, 5, [0, 0], true, 'Лестница в главный зал'),
  ['B:Bed_Floor_03', 10, 23, 90, { ...flat('Площадка лестницы', [1.85, 1.85]), tint: '#9a7048' }],
  ...flight([11.2, 23], [12.8, 23], 90, 5, [0, 0], true, 'Лестница в главный зал'),
  crate(18.4, 22.9, 8, 'Ящик', 0.9),
  // S18
  ...GUARDS.map(guard),
  // S20: конторка буквой Г
  ['B:Table_Rectangle_01', 33.2, 36.6, 90, { ...waist('Трухлявая конторка'), size: [0.8, 2.2] }],
  ['B:Table_Rectangle_01', 32.4, 35.4, 0, { ...waist('Трухлявая конторка'), size: [0.8, 1.6] }],
  litter(35.8, 34.9, 30, 1.1, 'Заплесневелое дерево'),
  litter(30, 34.8, 140, 0.9, 'Заплесневелое дерево'),
  rags(35.6, 37.2, 20, '9a'),
  ...flight([30, 38.3], [30, 42.1], 0, 11, [225, 90], false, 'Лестница в прихожую'),
  // S19
  ...[32, 33.8, 35.8].map((x, i) => broken(`BedFrame_Broken_0${(i % 2) + 1}`, x, 39.3, i * 6 - 5, 'Развалившаяся двухэтажная кровать')),
  broken('BedFrame_Broken_02', 36.2, 42.9, 95, 'Развалившаяся двухэтажная кровать', 0.9),
  litter(32.2, 43.2, 60, 0.9),
  chest(34.6, 43.4, 180, 'Дорожный мешок Эсмеральды'),
  candle(35.2, 43.4, 10),
  web(36.6, 38.4, 90),
  // S21
  ...Array.from({ length: 8 }, (_, i) => cot(38 + i * 1.4, 35.15, 0, i)),
  ...Array.from({ length: 6 }, (_, i) => cot(40.8 + i * 1.4, 38.2, 180, i + 2)),
  web(37.4, 34.4, 0),
  web(48.6, 34.4, 90),
  ...([[37.5, 39.6], [44.1, 36.7], [48.6, 37.1]] as XY[]).map(([x, y], i): Item => ['B:Smoke_02', x, y, i * 90, { ...flat('Тёмное пятно в рост человека'), z: 5, size: [1.1, 1.4], tint: '#1a1820' }]), // prettier-ignore
  // S22
  ['B:Table_Mid_02', 39.2, 42.3, 0, { ...waist('Операционный стол в старой крови'), size: [1, 2.1], tint: '#a08880' }],
  ['B:Blood_03', 39.2, 42.2, 30, { ...flat('Засохшая кровь'), z: 4, scale: 0.7, tint: '#6a3a34' }],
  ['B:Blood_07', 40, 43.3, 100, { ...flat('Засохшая кровь'), scale: 0.7, tint: '#5a3430' }],
  // S23
  ...([[41.8, 42.9, 20], [43, 43.4, 100], [44.3, 42.8, 200], [44.3, 41.2, 60]] as [number, number, number][]).map(([x, y, rot], i) => broken(`Broken_Crate_0${i + 1}`, x, y, rot, 'Обломки кроватки', 0.8)), // prettier-ignore
  // S24
  ['D:raven_3', 48.7, 42, 270, { name: 'Ворон на подоконнике', z: 5, scale: 0.6 }],
]
function small5(ref: string, x: number, y: number, name: string, scale: number): Item {
  return [ref, x, y, 12, { ...small(name, scale), z: 5 }]
}

export const ITEMS: Record<string, Item[]> = {
  [CELLAR]: COLD,
  [GROUND]: [
    ...SLOPE,
    ...GRAVES,
    ...sleep(17.5),
    ...sleep(22.3),
    ...GARDEN,
    ...COURTYARD,
    ...HALL,
    ...MADHOUSE,
    // пугала над воротами видны и с дорожки
    ...GUARDS.slice(6).map(([x, y, rot]) => guard([x + 0.75, y - 0.75, rot])),
    lamp(18.6, 1.65, 0, 16),
    lamp(21.4, 1.65, 0, 16),
    shelf('Пустая полка', 48.3, 28.3, 0, 1, 0.4),
  ],
  [UPPER]: [...SLOPE, ...GRAVES, ...GARDEN, ...TOP],
}
