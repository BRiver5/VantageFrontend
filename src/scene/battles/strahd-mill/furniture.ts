/** Обстановка Костедробилки по этажам. 0° – спинка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import { seededRandom } from '../../../lib/random'
import type { XY } from '../frost-dougan/place'
import type { Item } from '../plan'
import { bush, flat, litter, mist, small, tall, tree, waist, web } from '../strahd-village/kit'
import { BEDROOM, COLS, DOME, FLOORS, HIGH, HUB, KITCHEN, LOW, NORTH, offTrail, overEdge, polar, RING, ROWS, STONE, WEST } from './place'

// ─── утёс и лес за мельницей ───
const WOOD: Item[] = (() => {
  const next = seededRandom(124)
  const spots: XY[] = []
  for (let i = 0; i < 3000; i++) {
    const p: XY = [WEST + 1.4 + next() * (COLS - 2.8), NORTH + 1.4 + next() * (ROWS - 2.8)]
    const deep = -p[0] * 0.5 - p[1] > 11.4
    const ring = Math.hypot(p[0] - RING[0], p[1] - RING[1])
    if (deep && ring > 5.2 && offTrail(p) > 2 && overEdge(p) > 2.4 && spots.every(([x, y]) => Math.hypot(x - p[0], y - p[1]) > 2.5)) spots.push(p)
  }
  return spots.map(([x, y], i): Item => {
    if (i % 4 === 0) return tree(['03', '05', '08'][(i / 4) % 3], x, y, (i * 67) % 360, 2.8)
    return [`S:bush_${['07', '10', '09'][i % 3]}a`, x, y, (i * 67) % 360, { name: 'Деревья', ft: 15, z: 5, size: [2.7, 2.7], move: true }]
  })
})()
const CITIES = ['зимы, укрытый снегом', 'весны, в цветах', 'лета, в лучах солнца', 'осени, в листьях']
const MEGALITHS: Item[] = [
  ...CITIES.map((city, i): Item => {
    const [x, y] = polar(2.9, 225 + i * 90)
    return [
      `S:rock_stone_${[41, 35, 40, 37][i]}`,
      RING[0] + x,
      RING[1] + y,
      225 + i * 90 + 90,
      { name: `Замшелый мегалит: город ${city}`, ft: 6, z: 3, scale: 1, move: true, tint: '#b7c4a4' },
    ]
  }),
  ['K:skeleton_skull_02', RING[0], RING[1], 0, { ...small('Горка детских зубов', 0.7), z: 2 }],
  ['K:skeleton_skull_04', RING[0] + 0.15, RING[1] + 0.1, 80, { ...small('Горка детских зубов', 0.7), z: 2 }],
  ['K:skeleton_skull_07', RING[0] - 0.12, RING[1] + 0.12, 200, { ...small('Горка детских зубов', 0.8), z: 2 }],
  ['D:raven_1', RING[0] - 1.35, RING[1] + 1.45, 30, small('Ворон клюёт сонное печенье на камне осени', 0.8)],
  ['D:raven_2', RING[0] + 1.1, RING[1] - 3.4, 200, { ...small('Ворон кружит над камнями', 0.8), z: 6 }],
  ['D:raven_4', RING[0] + 3.8, RING[1] + 0.8, 110, { ...small('Ворон кружит над камнями', 0.8), z: 6 }],
]
const LAND: Item[] = [
  ...WOOD,
  ...MEGALITHS,
  bush(6.6, -4.8, 1.2),
  bush(-5.4, -5.8, 1.2, '10'),
  bush(6.4, 1.2, 0.9, '10'),
  bush(-6.6, 5.6, 1),
  bush(8.2, 9.2, 1.3),
  bush(11.6, 2.8, 1.2, '10'),
  bush(2.4, 9.8, 1.1),
  tree('05', 11.4, 10.6, 40, 2.8),
  tree('08', 11.2, -3, 200, 2.8),
  ['S:rock_stone_38', -12.2, 3.4, 30, { name: 'Валун', ft: 3, z: 3, scale: 0.9, move: true }],
  ['S:rock_stone_32', -0.6, 11, 110, { name: 'Валун', ft: 3, z: 3, scale: 1.2, move: true }],
  ['D:broken_beam_2b', 6.2, -2.4, 40, { name: 'Обломок мельничного крыла', z: 2, scale: 1.3 }],
  litter(5.4, -3.3, 20, 0.9, 'Упавшие доски настила'),
  litter(-5.2, 3.9, 130, 0.8, 'Упавшие доски настила'),
  mist(-14.6, 8.6, 20, 5),
  mist(-9.4, 11, 200, 4),
  mist(-16.6, 6.2, 90, 3.6),
  mist(8, -7.6, 160, 3.6),
]

/** каменные ступени веером; under – марш уходит вниз, дальние ступени темнее */
const flight = (s: typeof LOW, n: number, under: boolean): Item[] =>
  Array.from({ length: n }, (_, i) => {
    const deg = s.from + ((i + 0.5) * (s.to - s.from)) / n
    const mid = (s.in + s.out) / 2
    const t = i / (n - 1)
    const shade = Math.round(under ? 95 + 125 * t : 185 + 70 * t).toString(16)
    const wide = ((s.out * Math.abs(s.to - s.from) * Math.PI) / 180 / n) * 0.98
    return ['B:pillar_stone_15', ...polar(mid, deg), deg, { ...flat('Каменная ступень', [s.out - s.in, wide]), tint: `#${shade.repeat(3)}` }]
  })
const bone = (n: string, x: number, y: number, rot: number): Item => [
  `K:skeleton_${n}`,
  x,
  y,
  rot,
  { ...flat('Маленькая человеческая кость'), z: 2, scale: 0.6 },
]
const shaft = (size: number): Item => ['B:Pillar_Wood_Round_01', 0, 0, 0, { name: 'Деревянный вал', ft: 9, z: 4, size: [size, size], move: true }]
const pot = (ref: string, x: number, y: number, rot: number, scale = 0.7, name = 'Немытая посуда'): Item => [ref, x, y, rot, small(name, scale)]
const hen = (x: number, y: number, rot: number, name = 'Курица', tint = '#ffffff'): Item => ['B:Bird_01', x, y, rot, { name, z: 5, scale: 0.8, tint }]

// ─── O1 ───
const COOK: Item[] = [
  ...flight(LOW, 11, false),
  ['I:rubble_bricks_2a', 1.75, -0.75, 40, { ...flat('Осыпавшиеся ступени'), scale: 0.6 }],
  ['I:barrel_4d', 0, 0, 0, { ...waist('Бочка демонской гнили'), size: [0.95, 0.95], tint: '#6f8f5a' }],
  ['B:Smoke_06', 0.1, -0.15, 30, { ...flat('Чёрно-зелёный пар', [1.2, 1.2]), z: 5, tint: '#4f7a3c' }],
  ['B:Oven_Round_02', -2.02, 1.95, 226, { ...tall('Каменная печь: внутри дюжина печений', [1.6, 1.55]), light: 12, steady: true }],
  ['D:cabinet_1a', -2.3, -2.3, 315, { ...tall('Шкафчик, дверцы расписаны цветами', [1.35, 0.6]), tint: '#d9b0a0' }],
  ['D:potion_1a', -1.95, -2.7, 20, { ...small('Эликсир «Молодость»: золотистый сироп', 0.8), z: 5 }],
  ['D:potion_1b', -2.3, -2.35, 60, { ...small('Эликсир «Хохот»: красный чай', 0.8), z: 5 }],
  ['D:bottle_1a', -2.65, -2.0, 0, { ...small('«Молоко Матери»: зеленоватое молоко', 0.8), z: 5 }],
  // курятник
  hen(-3.15, -0.95, 40, 'Петух', '#e0a070'),
  hen(-2.75, -0.6, 200),
  hen(-3.15, -0.3, 120),
  hen(-2.7, -1, 300),
  ['B:Cage_Wooden_Small', -2.95, -0.65, 92, { ...waist('Курятник: петух и три курицы', [1.15, 1.05]), z: 4 }],
  ['D:table_10a', -1.25, 0.1, 86, { ...waist('Стол, липкий от теста'), size: [1.4, 0.75] }],
  ['B:Food_Plate_Cookies', -1.25, -0.2, 0, { ...small('Сонное печенье', 0.8), z: 5 }],
  ['I:food_bowl_1a', -1.2, 0.4, 0, { ...small('Костяная мука', 0.6), z: 5 }],
  ['D:cart_1a', 1.05, 1.5, 332, { ...waist('Тележка разносчицы'), move: false, scale: 0.5 }],
  ['D:cookpot_1a', -2.85, 0.75, 0, { ...waist('Деревянная кастрюля: сотня жаб'), move: false, size: [0.7, 0.7], tint: '#b98a5c' }],
  pot('D:bucket_2a', -0.4, -1.5, 0, 1, 'Ведро'),
  pot('D:bucket_3a', -1, -3.2, 40, 1, 'Ведро'),
  pot('B:Pot_Metal_Sideway_01', 0.5, -1.6, 120),
  pot('I:pot_1a', 1.05, -1.35, 20),
  pot('I:pan_1b', 1.4, -0.95, 200),
  pot('I:food_bowl_1c', 0.35, -1.1, 0),
  pot('I:pan_5a', -0.45, 1.65, 70),
  pot('I:pot_1a', -0.75, 2.75, 140),
  pot('D:bucket_1a', -0.2, 3.1, 0, 1, 'Ведро'),
  pot('B:Broken_Pot_01', 0.4, 2.75, 60),
  pot('B:Pot_Ceramic_Side_01', -3.2, 0.25, 30),
  bone('leg_01', 0.35, 1.05, 50),
  bone('arm_01', 1.9, 0.9, 130),
  bone('arm_03', -1, 1.25, 200),
  bone('skull_01', -0.9, -1.9, 20),
  bone('leg_06', 2.75, 1.5, 80),
  bone('hand_01', -1.8, -1.3, 0),
  bone('leg_03', 1.6, 2.9, 10),
]

// ─── O2 ───
const GRIND: Item[] = [
  ...flight(LOW, 11, true),
  ...flight(HIGH, 9, false),
  shaft(0.55),
  ['D:gear_2a', 0.78, 0.62, 15, { name: 'Шестерня', ft: 3, z: 4, size: [0.8, 0.8] }],
  ['D:broken_beam_1b', 1.2, 1.15, 230, { name: 'Рычаг жёрнова', ft: 3, z: 3, size: [0.35, 1.5] }],
  ['D:broom_5a', -2.4, -1.35, 30, small('Метла', 1.2)],
  ['D:sack_2b', -0.75, -3.1, 20, { ...small('Мешок костяной муки', 0.9), z: 3 }],
  ['D:sack_1a', -1.35, -2.95, 340, { ...small('Мешок костяной муки', 0.8), z: 3 }],
  ['D:skulls_2a', 2.5, 1.5, 40, { ...flat('Кости на помол'), z: 2, scale: 0.9 }],
  ['D:bucket_2a', 1.9, 2.5, 0, small('Ведро костяной муки', 1)],
  ['B:Smoke_06', -1.6, -1.6, 70, { ...flat('Белая пыль', [1.6, 1.4]), z: 2 }],
  ['B:Smoke_06', 0.5, 1.7, 200, { ...flat('Белая пыль', [1.4, 1.2]), z: 2 }],
  bone('leg_02', -2.9, -0.7, 70),
  bone('arm_02', -0.9, -1.8, 20),
  bone('skull_05', -2.2, -2.4, 140),
  bone('leg_04', 1.3, 3.1, 10),
  bone('arm_04', 3, 0.7, 100),
  web(3.1, 1.5, 100, 0.6),
]

// ─── O3 ───
const SLEEP: Item[] = [
  ...flight(HIGH, 9, true),
  shaft(0.5),
  ['D:bigbed_1b', -1.32, -1.42, 232, { name: 'Заплесневелая кровать, балдахин порван', ft: 2, z: 3, size: [1.55, 1.5], tint: '#b9b58c' }],
  ['I:cloth_gr_4c', -0.75, -1.95, 60, { ...flat('Рваный балдахин'), z: 4, scale: 0.6, tint: '#8f9070' }],
  // три ящика друг на друге: сдвинуты, чтобы были видны все
  ['D:crate_1a', 2.2, 0.28, 0, { ...waist('Нижний ящик: Миртл, пять лет', [0.85, 0.85]), z: 2 }],
  ['D:crate_1b', 2.08, 0, 4, { ...waist('Средний ящик: Фрик, семь лет', [0.8, 0.8]), z: 3 }],
  ['D:crate_1c', 1.96, -0.28, -5, { ...waist('Верхний ящик, пустой', [0.75, 0.75]), z: 4 }],
  ['I:cloth_gr_1b', 1.45, 1.35, 20, { ...flat('Детская одежда'), z: 2, scale: 0.55 }],
  ['I:cloth_gr_3d', 1.05, 1.75, 130, { ...flat('Детская одежда'), z: 2, scale: 0.5 }],
  ['I:cloth_gr_2a', 1.75, 1.6, 260, { ...flat('Детская одежда'), z: 2, scale: 0.5 }],
  ['I:cloth_gr_4e', 0.75, 2.25, 80, { ...flat('Детская одежда'), z: 2, scale: 0.45 }],
  ['D:hatch_1a', 0.6, -1.1, 0, { ...flat('Люк в потолке, девять футов над полом', [0.95, 0.95]), z: 2 }],
  ['D:ladder_2aa', 1.4, -1.35, 270, { name: 'Приставная лестница к люку', z: 3, size: [0.7, 1] }],
  bone('arm_03', -0.8, 1.05, 30),
  web(-0.2, -2.45, 10, 0.6),
]

// ─── O4 ───
const ATTIC: Item[] = [
  ['D:hatch_1a', 0.6, -1.1, 0, { ...flat('Люк в спальню', [0.95, 0.95]), z: 2 }],
  ['D:gear_2a', 0, 0, 10, { name: 'Старая шестерня на валу', ft: 3, z: 4, size: [1, 1] }],
  ['D:gear_1a', ...polar(0.62, 229), 319, { name: 'Ведущая шестерня', ft: 4, z: 4, size: [0.35, 1.1] }],
  ['D:gear_6a', ...HUB, 0, { name: 'Ступица крыльев', z: 6, size: [0.8, 0.8] }],
  ['D:nest_1', 1.25, 0.45, 0, small('Покинутое гнездо', 0.7)],
  ['D:nest_1', -1.2, 0.55, 70, small('Покинутое гнездо', 0.75)],
  ['D:nest_1', 0.35, 1.35, 140, small('Покинутое гнездо', 0.65)],
  litter(-0.55, 1.2, 40, 0.6, 'Грязь и мусор в углу'),
  litter(1.05, 1, 200, 0.45, 'Щепки'),
  web(-1.1, -0.75, 300, 0.5),
]

const INSIDE: Record<string, Item[]> = { [KITCHEN]: COOK, [STONE]: GRIND, [BEDROOM]: SLEEP, [DOME]: ATTIC }
export const ITEMS: Record<string, Item[]> = Object.fromEntries(FLOORS.map((on) => [on, [...LAND, ...INSIDE[on]]]))
