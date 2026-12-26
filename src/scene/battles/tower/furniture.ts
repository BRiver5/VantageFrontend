/** Обстановка старой башни: погорелая лаборатория, погреб картёжников; зимой — храм Бейна. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево. */
import type { Item, Look } from '../plan'
import { FLIGHT, GROUND, OUT, polar, UPPER } from './walls'

const flat = (name: string): Look => ({ name, flat: true, z: 1 })
const waist = (name: string): Look => ({ name, ft: 3, move: true })
const tall = (name: string): Look => ({ name, ft: 7, move: true })
const small = (name: string): Look => ({ name, z: 4 })
const BURNT = '#5a4a42'

/** вечный огонь на стенах; без магии факелы на месте, но не горят */
const torch = (x: number, y: number, rot: number, lit: boolean, light = 20): Item => [
  'B:Torch_Wall_01',
  x,
  y,
  rot,
  lit ? { name: 'Вечный огонь', z: 5, light, steady: true } : { name: 'Погасший факел', z: 5, tint: '#777777' },
]
const onWall = (deg: number, lit: boolean): Item => torch(...polar(2.85, deg), deg + 180, lit)
export const torches = (on: string, lit: boolean): Item[] =>
  on === GROUND
    ? [torch(-1.75, -4.2, 0, lit, 15), onWall(325, lit), onWall(118, lit)]
    : on === UPPER
      ? [onWall(338, lit), onWall(112, lit)]
      : [torch(3.72, 0.75, 180, lit)]

/** каменные ступени веером вокруг столба; чем выше ступень, тем светлее */
const steps = (from: number, to: number, dark: number, bright: number): Item[] =>
  Array.from({ length: 7 }, (_, i) => {
    const deg = from + ((to - from) * (i + 0.5)) / 7
    const shade = Math.round(dark + ((bright - dark) * i) / 6).toString(16)
    return ['B:pillar_stone_15', ...polar(1.38, deg), deg, { ...flat('Ступень'), size: [0.96, 0.42], tint: `#${shade.repeat(3)}` }]
  })

const barrel = (x: number, y: number, rot: number): Item => ['I:barrel_4d', x, y, rot, { name: 'Бочка вместо стула', z: 2, scale: 0.65 }]
export const PLACE_CELLAR = (magic: boolean): Item[] => [
  ...steps(52, 145, 0x90, 0xff),
  ['D:table_round_1a', 2.6, -0.15, 0, waist('Круглый стол')],
  barrel(2.6, -1.1, 0),
  barrel(3.45, -0.1, 40),
  barrel(2.55, 0.8, 80),
  barrel(1.75, -0.3, 20),
  ['D:card_1a', 2.5, -0.25, 20, small('Меченые карты')],
  ['D:card_1a', 2.85, 0.05, 200, small('Меченые карты')],
  ['D:card_2a', 1.9, -1, 50, flat('Карта на полу')],
  ['D:card_2a', 3.2, -0.8, 110, flat('Карта на полу')],
  ['I:crate_4d', 2.3, 1.46, 0, { ...waist('Ящик с припасами'), scale: 0.72 }],
  ['I:crate_5b', 3, 1.45, 0, { ...waist('Ящик с припасами'), scale: 0.68 }],
  ['I:crate_4c', 3.58, 1.42, 6, { ...waist('Ящик с припасами'), scale: 0.62 }],
  ['D:web_02', 3.3, -1.2, 90, { ...flat('Паутина'), z: 5, scale: 0.7 }],
  [
    'B:Magic_Circle_01',
    1,
    -4,
    0,
    { ...flat('Круг телепортации'), size: [1.85, 1.85], ...(magic ? { tint: '#b8e8ff', light: 5, steady: true } : { tint: '#5c6a5c' }) },
  ],
]

const tapestry = (n: number, x: number, y: number, rot: number): Item => [
  `B:Banner_Wall_0${n}`,
  x,
  y,
  rot,
  { name: 'Гнилой гобелен', z: 4, size: [1.1, 0.34], tint: '#a89a86' },
]
const armchair = (ref: string, r: number, deg: number, rot: number): Item => [
  ref,
  ...polar(r, deg),
  rot,
  { ...waist('Обгоревшее кресло'), size: [0.95, 0.8], tint: '#4a4242' },
]
export const PLACE_GROUND: Item[] = [
  ...steps(FLIGHT.up[0], FLIGHT.up[1], 0xa0, 0xff),
  ...steps(FLIGHT.down[0], FLIGHT.down[1], 0xe0, 0x70),
  // прихожая
  tapestry(2, -1, -5.83, 0),
  tapestry(4, 2, -5.83, 0),
  tapestry(3, 2, -3.17, 180),
  tapestry(1, -1.1, -3.17, 180),
  ['I:rubble_bricks_2a', 2.4, -3.8, 30, { ...flat('Сор'), scale: 0.6 }],
  ['D:web_05', -1.6, -5.4, 0, { ...flat('Паутина'), z: 5, scale: 0.6 }],
  // круглый зал: закопчённый очаг и куча сгоревших кресел
  ['I:firewood_2a', -3.1, 0.95, 90, { ...small('Холодные угли'), tint: BURNT }],
  armchair('M:sofa_1e', 2.5, 357, 85),
  armchair('M:sofa_2e', 2.5, 18, 145),
  armchair('M:sofa_3e', 2.55, 38, 200),
  ['D:broken_beam_6b', ...polar(1.85, 8), 40, { ...small('Горелая ножка'), tint: BURNT }],
  ['D:broken_beam_7b', ...polar(2.1, 340), 10, { ...flat('Обломки'), tint: BURNT }],
]

const nest = (ref: string, deg: number): Item => [ref, ...polar(2.72, deg), deg, { ...small('Голубиное гнездо'), scale: 0.65 }]
const paper = (ref: string, r: number, deg: number, rot: number): Item => [ref, ...polar(r, deg), rot, { ...flat('Горелая бумага'), tint: '#a5835c' }]
export const PLACE_UPPER: Item[] = [
  ...steps(52, 145, 0xff, 0x80).reverse(),
  // очаг с котлом, над ним портрет
  ['I:firewood_2a', -3.15, 0.95, 90, { ...small('Холодные угли'), z: 2, tint: BURNT }],
  ['M:cauldron_1a', -2.75, 0.95, 0, { ...waist('Котёл на крюке'), scale: 0.85 }],
  ['B:Painting_Wall_01', ...polar(3, 187), 277, { ...small('Портрет волшебника'), size: [0.9, 0.2] }],
  // стол на козлах и шаткий табурет
  ['D:table_2a', 2.75, 0.85, 90, { ...waist('Стол на козлах'), size: [1.7, 0.75] }],
  ['D:stool_1c', 2.05, 1.3, 25, { name: 'Шаткий табурет', z: 2 }],
  ['D:bottle_1a', 2.7, 0.35, 0, small('Склянка')],
  ['D:broken_glass_1a', 2.85, 1.2, 40, { ...small('Битое стекло'), scale: 0.7 }],
  // обугленный книжный шкаф в паутине
  ['D:shelf_4a', ...polar(2.62, 69), 159, { ...tall('Обугленный шкаф'), size: [1.35, 0.5], tint: BURNT }],
  ['D:web_07', ...polar(2.5, 60), 0, { ...flat('Паутина'), z: 5, scale: 0.6 }],
  ['D:broken_glass_2a', ...polar(2.4, 205), 10, { ...flat('Битое стекло'), scale: 0.8 }],
  ['D:broken_glass_3a', ...polar(2.4, 112), 80, flat('Битое стекло')],
  ['D:gear_3a', ...polar(2.45, 158), 30, { ...flat('Гнутый металл'), size: [0.5, 0.38], tint: '#8a7468' }],
  paper('B:Paper_Scatter_01', 2.3, 247, 30),
  paper('B:Paper_Scatter_01', 2.4, 285, 200),
  nest('D:nest_1', 208),
  nest('B:Bird_Nest', 312 - 90),
  nest('D:nest_1', 290),
  nest('B:Bird_Nest', 330),
  ['D:dove_1a', ...polar(2.6, 152), 60, { ...small('Голубь'), scale: 0.8 }],
  ['D:dove_3a', ...polar(2.7, 325), 200, { ...small('Голубь'), scale: 0.8 }],
]

/** осень: мечи, которые оживут за порогом */
const sword = (x: number, y: number, rot: number): Item => ['B:Weapon_Sword_01', x, y, rot, { ...flat('Блестящий меч'), z: 2, scale: 0.75 }]
export const SWORDS_GROUND: Item[] = [sword(1.7, -4.9, 70), sword(-0.9, -2, 60), sword(...polar(2.55, 100), 95), sword(...polar(2.45, 205), 15)]
export const SWORDS_UPPER: Item[] = [sword(...polar(2.45, 262), 80), sword(...polar(2.4, 90), 100)]

/** зима: отпечатки ладоней по стенам, круг свечей вокруг пленника */
const palms = (x: number, y: number, rot: number): Item => ['B:Blood_05', x, y, rot, { ...flat('Чёрные ладони'), scale: 0.42, tint: '#101010' }]
const palmsAt = (degs: number[]): Item[] => degs.map((d, i) => palms(...polar(2.86, d), d + i * 50))
const banner = (deg: number): Item => ['B:Banner_Wall_0c', ...polar(2.95, deg), deg + 90, { ...small('Знамя Бейна'), size: [0.9, 0.3], tint: '#3a3a3a' }]
export const BANE_GROUND: Item[] = [
  ...palmsAt([200, 226, 240, 300, 312, 340, 355, 75, 95, 108, 135, 150]),
  palms(-1.75, -3.6, 20),
  palms(-1.7, -4.9, 90),
  palms(2.75, -4.9, 160),
  palms(2.8, -3.9, 200),
  palms(0.4, -3.2, 40),
  banner(100),
]
export const CIRCLE: [number, number][] = [
  [-0.75, -1.05],
  [-0.45, -2.05],
  [1.45, -2.05],
  [1.75, -1.05],
]
export const BANE_UPPER: Item[] = [
  ...palmsAt([198, 212, 244, 300, 340, 352, 25, 62, 75, 106, 120, 150]),
  banner(8),
  banner(196),
  ...CIRCLE.map(([x, y], i): Item => [
    'D:candle_3a',
    x + (i < 2 ? 0.52 : -0.52),
    y + 0.05,
    0,
    { name: 'Свечи', z: 4, scale: 0.6, ...(i === 0 ? { light: 5, steady: true } : {}) },
  ]),
]
export const BANE_CELLAR: Item[] = [palms(0.25, -1.6, 0), palms(0.2, -0.8, 60), palms(3.5, -1.1, 120), palms(3.75, 1, 20), palms(1.8, -3.3, 90)]

/** леса: стойки по краю настила, лестница снаружи */
export const LADDER: [number, number] = [5.75, 0.5]
export const POLES: Item[] = [-28, -8, 22, 47, 72, 97, 122, 142].map((d) => [
  'I:pillar_beam_3a',
  ...polar(OUT + 1.05, d),
  d,
  { name: 'Стойка лесов', z: 4, scale: 0.8 },
])
export const LADDER_ITEM: Item = ['I:ladder_1b', ...LADDER, 90, { name: 'Приставная лестница', z: 3, size: [0.75, 1] }]
