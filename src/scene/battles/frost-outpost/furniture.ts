/**
 * Обстановка заставы по описаниям O1–O8. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево.
 */
import type { Item, Look } from '../plan'
import { gate, GATE_TURN, read } from './place'

const flat = (name: string, more: Look = {}): Look => ({ name, flat: true, z: 1, ...more })
const small = (name: string, more: Look = {}): Look => ({ name, z: 4, ...more })
const waist = (name: string, more: Look = {}): Look => ({ name, ft: 3, move: true, ...more })

const crate = (n: number, x: number, y: number, rot = 0): Item => [`I:crate_${n}a`, x, y, rot, waist('Ящик: одеяла, рационы, верёвка', { scale: 1.2 })]
const sack = (k: 'a' | 'b' | 'c', x: number, y: number, rot = 0, name = 'Мешок'): Item => [`D:sack_1${k}`, x, y, rot, small(name, { scale: 1.15 })]
const rocks = (n: number, x: number, y: number, scale: number, rot = 0): Item => [
  `W:rock_stone_${n}`,
  x,
  y,
  rot,
  { name: 'Валун', ft: 3, move: true, scale: scale * 2.2, tint: '#c3ccda' },
]
const drift = (x: number, y: number, scale: number, rot = 0): Item => ['S:terrain_snowpatch3', x, y, rot, flat('Снег намело ветром', { scale })]
const ladder = (x: number, y: number, rot = 0): Item => ['D:ladder_2aa', x, y, rot, small('Лестница, 20 футов', { scale: 0.75, z: 2 })]
const hatch = (x: number, y: number, name = 'Открытый люк, 20 футов вниз'): Item[] => [
  ['D:ShadowFullCircleMedium100', x, y, 0, flat(name, { scale: 0.75 })],
  ladder(x, y),
]
const roll = (x: number, y: number, rot: number): Item => ['D:sleeping_mat_4a', x, y, rot, flat('Потрёпанный спальник', { z: 2, tint: '#a9a4a0' })]
/** дуэргары спят в броне, щит и оружие под рукой */
const bunk = (x: number, y: number, arm: number): Item[] => [
  ['B:Bed_Floor_02', x, y, 0, { name: 'Лежак', z: 2, scale: 0.9 }],
  ['D:shield_2b', x + arm, y - 0.5, 0, small('Щит')],
  ['D:weapon_5a', x + arm, y + 0.45, 0, small('Боевая кирка', { scale: 0.9 })],
]
/** следы тянутся по линии */
const prints = (pts: string): Item[] => {
  const p = read(pts)
  return p.slice(1).flatMap(([x, y], i) => {
    const [a, b] = p[i]
    const d = Math.hypot(x - a, y - b)
    const [u, v] = [(x - a) / d, (y - b) / d]
    return Array.from({ length: Math.round(d / 0.5) }, (_, k): Item => {
      const s = k % 2 ? 0.14 : -0.14
      return ['D:ShadowFullCircleVSmall30', a + u * k * 0.5 - v * s, b + v * k * 0.5 + u * s, 0, flat('След', { scale: 0.55 })]
    })
  })
}

const cageTop = (i: number): Item => {
  const [x, y] = gate(2.72 + i * 2.05, -6.17)
  return ['B:Cage_Metal_Large_02', x, y, GATE_TURN, flat('Железная клетка', { scale: 0.86 })]
}
const goat = (n: number, along: number, out: number, rot: number): Item => {
  const [x, y] = gate(along, out)
  return [`S:animals_goat_0${n}`, x, y, rot, { name: 'Коза из Каэр-Конига', scale: 0.8, z: 3 }]
}
/** нарты: два полоза и ящик, прислонены к стене у клеток */
const SLED = gate(9.1, -7)
const sledPart = (ref: string, across: number, along: number, look: Look): Item => {
  const [x, y] = gate(9.1 + along, -7 + across)
  return [ref, x, y, GATE_TURN + 180, look]
}

export const POST_ITEMS: Item[] = [
  // O1. Бункер
  ...hatch(47, 17.4),
  ['D:crossbow', 46.1, 21.1, 180, small('Тяжёлый арбалет Бройка')],
  ['I:barrel_3a', 49.2, 18, 0, waist('Бочка с болтами')],
  ['D:stool_3a', 45.3, 19.2, 0, { name: 'Табурет', z: 2 }],

  // O2. Клетки, нарты, колодец
  cageTop(0),
  cageTop(1),
  cageTop(2),
  goat(2, 2.3, -6.4, 200),
  goat(5, 3.2, -5.9, 40),
  sledPart('D:bench_1b', -0.32, 0, { name: 'Полоз нарт', z: 2, scale: 1.05 }),
  sledPart('D:bench_1b', 0.32, 0, { name: 'Полоз нарт', z: 2, scale: 1.05 }),
  sledPart('B:Crate_Mid_01', 0, 0.35, { name: 'Деревянные нарты, на них налип лёд', z: 3, scale: 1.1 }),
  ['E:ice_block_4', SLED[0] + 0.5, SLED[1] - 0.5, 30, small('Наледь', { scale: 1.3 })],
  ['S:well_hole_01A', 22.5, 5, 0, flat('Обледеневший колодец, 10 футов до воды', { scale: 0.62 })],
  ['S:well_stone_01A', 22.5, 5, 0, flat('Обледеневший колодец, 10 футов до воды', { scale: 0.72, z: 2, tint: '#cfe0f2' })],
  ['B:Lever_02', ...gate(5.6, -0.6), 0, small('Ворот моста: поднять за 2 раунда')],

  // O3. Смотровая площадка: снег по углам
  drift(30.9, 5.8, 1.3),
  drift(39.2, 5.7, 1.4),
  drift(31, 0.55, 1.2, 180),
  drift(39.2, 0.5, 1.3, 180),
  drift(35, 5.9, 0.9),

  // O4. Оружейная
  ...hatch(47, 7.1),
  ['B:Armor_Stand_Knight_02', 45, 0.7, 0, waist('Чешуйчатый доспех на дварфа')],
  ['B:Armor_Stand_Knight_02', 46.5, 0.7, 0, waist('Чешуйчатый доспех на дварфа')],
  ['D:weapon_rack', 48.6, 0.7, 0, waist('Стойка: три боевые кирки, девять метательных копий')],
  ['D:shield_2b', 49.4, 2, 20, small('Стальной щит')],
  ['D:shield_2b', 49.5, 2.8, 70, small('Стальной щит')],
  ['D:rope_2a', 45, 5.9, 0, small('Комплект для лазания', { scale: 0.7 })],
  ['D:rope_4a', 45, 7.1, 40, small('Комплект для лазания', { scale: 0.75 })],
  crate(1, 49.3, 6.1),
  sack('b', 49.3, 7.2, 20, 'Столовые наборы'),
  sack('a', 44.7, 3.4, -10),

  // O5. Рычаг и шипы
  ['B:Lever_02', 1.1, 5.55, 180, small('Железный рычаг: шипы в арках')],
  ...[1.95, 3.95].map((y): Item => ['D:ShadowFullCircleVSmall60', 6.05, y, 0, flat('Щели в полу: из них выходят шипы', { scale: 1.1 })]),

  // O6. Покои командира
  ['D:stone_table_2aa', 3, 10, 0, waist('Каменный стол', { tint: '#aab3bf' })],
  ['D:chair_4a', 3, 11.2, 180, { name: 'Стул', ft: 2 }],
  ['E:crystal_06b', 2.35, 9.85, 20, small('Осколки чардалина', { scale: 0.45, tint: '#4a4458', z: 5 })],
  ['E:crystal_08b', 2.75, 10.15, 100, small('Осколки затемнённого стекла', { scale: 0.4, tint: '#5d5a66', z: 5 })],
  ['D:paper_4a', 3.35, 10.05, 15, small('Смятое письмо от Дурта', { z: 5 })],
  ['D:sack_1b', 3.8, 9.95, 40, small('Мешок поверх магического фонаря', { light: 5, z: 5 })],
  ['D:stone_table_4aa', 5.35, 9.6, 0, { name: 'Каменная кровать', ft: 2, tint: '#aab3bf', z: 2 }],
  ['D:sleeping_mat_4b', 5.35, 9.6, 0, flat('Спальник Нильдара: внутри кошелёк', { z: 3, scale: 0.9 })],

  // O7. Темница: у окна намело, в южных камерах грибы
  drift(20.7, 21.5, 1.2, 45),
  drift(19.6, 20.6, 0.9, 200),
  ...[12.5, 14.6, 16.4, 18.5, 20.6].flatMap((x, i): Item[] => [
    [`A:mushroom_funghi_T1_0${(i % 5) + 1}d`, x, 29.5, i * 50, flat('Грибные наросты', { z: 2, scale: 0.8 })],
    [`A:mushroom_funghi_T1_0${((i + 2) % 5) + 1}e`, x + 0.95, 28.6, i * 80, flat('Грибные наросты', { z: 2, scale: 0.7 })],
  ]),
  ['B:Bed_Floor', 10.9, 20.9, 90, flat('Пустая камера: голые нары', { scale: 0.7 })],
  ['B:Chain_01', 10.6, 23, 0, flat('Кандалы')],
  ['D:bucket_1b', 10.7, 27.3, 0, small('Ведро')],

  // O8. Общая комната
  crate(1, 0.75, 21),
  crate(2, 0.75, 22.3, 90),
  crate(3, 0.8, 23.7),
  crate(4, 0.75, 25.1, 90),
  sack('a', 1.7, 21.5, 20),
  sack('b', 1.6, 22.8, -20, 'Мешок: внутри маленький, с жемчужными бусинами'),
  sack('c', 1.65, 24.4, 40, 'Мешок: кинжалы, инструменты, зелье лечения'),
  sack('b', 0.7, 26.3, 10),
  sack('a', 1.3, 26.9, 70),
  ['D:stone_table_2aa', 4.6, 24.2, 90, waist('Каменный стол', { tint: '#aab3bf' })],
  ['D:stool_3a', 3.6, 23.8, 0, { name: 'Табурет', z: 2 }],
  ['D:stool_3a', 5.6, 24.7, 0, { name: 'Табурет', z: 2 }],
  ...bunk(1.2, 17.8, 0.95),
  ...bunk(6.8, 17.8, -0.95),
  roll(0.9, 30.3, 0),
  ['D:chair_4a', 3.1, 30.9, 180, { name: 'Стул', ft: 2 }],
  roll(7.1, 30.3, 0),
  ['D:chair_4a', 4.95, 30.9, 180, { name: 'Стул', ft: 2 }],

  // склон
  ...prints('60,25.2 54,22.4 51.8,18.6 49.8,14.8 44.6,14.6 41,11.6 39,8.6 33,7.8 27.2,8'),
  rocks(21, 43.2, 13.7, 0.7),
  rocks(24, 54.7, 21.1, 0.8, 40),
  rocks(30, 29.4, 32.6, 1, 70),
  rocks(22, 29.9, 38.9, 0.9),
  rocks(25, 48.9, 35.4, 0.9, 120),
  rocks(33, 34.4, 14.6, 0.7),
  rocks(17, 33.4, 24.6, 0.9, 30),
  rocks(21, 55.8, 39, 1, 200),
  ['S:tree_snow_10', 58.6, 38.6, 0, { name: 'Ель в снегу', scale: 0.7, ft: 5, z: 5 }],
  ['S:tree_snow_12', 29.6, 36.6, 60, { name: 'Ель в снегу', scale: 0.65, ft: 5, z: 5 }],
  ['S:tree_snow_06', 38.4, 38.4, 20, { name: 'Ель в снегу', scale: 0.75, ft: 5, z: 5 }],
  ['S:dead_snow_tree_07', 47.4, 26.2, 40, { name: 'Мёртвое дерево', scale: 0.6, ft: 5, z: 5 }],
]

export const DEEP_ITEMS: Item[] = [
  ladder(47, 7.1),
  ladder(47, 17.4),
  ['W:rock_stone_30', 46.5, 12.4, 30, flat('Осыпь', { scale: 0.4 })],
  ['W:rock_stone_24', 47.6, 9.9, 80, flat('Осыпь', { scale: 0.35 })],
  ...[
    [6.7, -1],
    [6.7, -3.1],
    [9.4, -0.8],
    [9.1, -3],
    [11.7, -2],
  ].map(([s, o], i): Item => ['W:rock_stone_22', ...gate(s, o), i * 70, flat('Обломки льда и камня', { scale: 0.4 })]),
]
