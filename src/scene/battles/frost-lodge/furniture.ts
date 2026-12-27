/**
 * Обстановка дома великана: всё вдвое-втрое крупнее обычного, увеличено без искажения пропорций.
 * Ледяные троны нарисованы спинкой на запад, остальные вещи – спинкой на север.
 */
import type { Item, Look } from '../plan'
import { HOLE_IN, HOLE_OUT } from './place'

const ICE = '#8cc4ff'
const flat = (name: string, more: Look = {}): Look => ({ name, flat: true, z: 1, ...more })
const small = (name: string, more: Look = {}): Look => ({ name, z: 4, ...more })

/** back – куда смотрит спинка, градусы от севера */
const chair = (x: number, y: number, back: number, name = 'Ледяной стул'): Item => [
  'K:throne_stone_01',
  x,
  y,
  back + 90,
  { name, scale: 1.25, ft: 5, tint: ICE },
]
const barrel = (x: number, y: number, rot = 0): Item => ['D:barrel_3b', x, y, rot, { name: 'Бочка китового жира', scale: 1.9, ft: 5, move: true }]
const debris = (kind: string, x: number, y: number, rot: number, scale = 1, name = 'Обломки льда'): Item => [
  `E:${kind}`,
  x,
  y,
  rot,
  { name, scale, z: 2, tint: '#d4ecfa' },
]
const rock = (n: number, x: number, y: number, scale: number, rot = 0): Item => [`W:rock_stone_${n}`, x, y, rot, { name: 'Валун', scale, ft: 3, move: true }]

/** следы: точки поперёк хода по очереди */
const prints = (pts: string, step: number, scale: number, wide: number, name: string): Item[] => {
  const p = pts.split(' ').map((q) => q.split(',').map(Number))
  return p.slice(1).flatMap(([x, y], i) => {
    const [a, b] = p[i]
    const d = Math.hypot(x - a, y - b)
    const [u, v] = [(x - a) / d, (y - b) / d]
    return Array.from({ length: Math.round(d / step) }, (_, k): Item => {
      const s = k % 2 ? wide : -wide
      return ['D:ShadowFullCircleVSmall30', a + u * k * step - v * s, b + v * k * step + u * s, 0, flat(name, { scale })]
    })
  })
}
const pit = ([x, y]: readonly [number, number]): Item => ['S:well_hole_01', x, y, 0, flat('Нора ремораза', { scale: 1.6 })]

export const HOUSE_ITEMS: Item[] = [
  // L1 подходы
  ...prints('61,15.6 56,15 52.6,14.6', 0.7, 0.7, 0.35, 'Волчьи следы'),
  ...prints('61,21.6 56,22 52.6,22.2', 0.7, 0.7, 0.35, 'Волчьи следы'),
  ...prints('61,23.6 54,24.4 46,22.4 40,23', 0.6, 0.5, 0.2, 'Следы детей и волков'),
  rock(21, 53.4, 5.4, 1.6, 30),
  rock(35, 53.4, 34.4, 1.7, 100),
  rock(24, 4.2, 35.6, 1.6),
  rock(41, 2.6, 4.6, 1.5, 60),
  ['S:dead_snow_tree_07', 58.6, 8.2, 40, { name: 'Мёртвое дерево', scale: 0.6, ft: 5, z: 5 }],

  // L2 разделочная
  ['O:whale_03', 34.7, 8.6, 38, { name: 'Замороженная китовая туша', scale: 0.62, ft: 5, move: true, z: 3 }],
  ['B:Blood_07', 36.2, 9.6, 130, flat('Замёрзшая кровь', { scale: 1.5, z: 0, tint: '#9a7a90' })],
  ['D:knife_1a', 38, 10.4, 120, small('Нож размером с меч', { scale: 1.7 })],
  ['I:meat_slab_2a', 38.4, 9.2, 30, small('Кусок китового мяса', { scale: 1.6 })],
  ['I:meat_10a', 39.3, 7.4, 100, small('Кусок китового мяса', { scale: 1.4 })],
  ['I:meat_9b', 37.2, 11.6, 200, small('Кусок китового жира', { scale: 1.3 })],
  ['I:chest_tr_2d', 30, 10.3, 0, { name: 'Каменный сундук во льду', scale: 1.4, ft: 5, move: true, tint: '#9fc8ff' }],
  debris('crystal_11b', 30.9, 11, 40, 0.8, 'Лёд на сундуке'),
  debris('crystal_10b', 29.3, 10.9, 160, 0.7, 'Лёд на сундуке'),

  // L3 клетка
  ['B:Cage_Metal_Large_02', 32.85, 28.7, 0, flat('Клетка молодого мамонта', { scale: 2.77, z: 2 })],
  ['B:Blanket_Animal_Hide_02', 31.4, 27.2, 20, flat('Шкура', { scale: 1.7, z: 0 })],
  ['I:meat_17a', 33.6, 30.6, 60, flat('Сырое мясо', { scale: 1.1 })],
  ['I:meat_16a', 34.6, 27, 10, flat('Сырое мясо', { scale: 1.1 })],

  // L4 лёд и сосульки
  ...(
    [
      ['crystal_11b', 47.6, 16.8, 0, 1.3],
      ['crystal_10b', 46.2, 19.4, 70, 1.4],
      ['crystal_08b', 44.6, 17.1, 200, 1],
      ['crystal_11b', 43.4, 19.2, 130, 1.3],
      ['crystal_10b', 41.8, 16.7, 20, 1.2],
      ['crystal_06b', 40.9, 18.9, 0, 0.9],
      ['crystal_11b', 39.2, 17, 250, 1.4],
      ['crystal_10b', 38.2, 19.4, 310, 1.4],
      ['crystal_08b', 36.7, 17.2, 60, 1],
      ['crystal_03b', 45.4, 18.4, 60, 1],
      ['crystal_03b', 42.7, 17.7, 10, 1],
      ['crystal_03b', 37.4, 18.3, 100, 1],
    ] as const
  ).map(([kind, x, y, rot, scale]) => debris(kind, x, y, rot, scale, 'Упавшие сосульки')),

  // L5 гробница: тело подо льдом, трон спинкой на запад
  ['D:body_16b', 27.8, 20, 78, flat('Гарагай, вмёрзший в лёд', { scale: 2.9, tint: '#7fa9d6' })],
  ['K:throne_stone_01', 21.8, 17.9, 0, { name: 'Ледяной трон с руной', scale: 1.9, ft: 10, move: true, tint: ICE }],

  // L6 командный центр
  ['D:stone_table_2aa', 13.8, 9.9, -16, { name: 'Ледяной стол', scale: 3.1, ft: 5, move: true, z: 3, tint: ICE }],
  chair(11.4, 7.9, -16),
  chair(15, 6.8, -16, 'Треснувший стул'),
  chair(18.4, 8.7, 74),
  chair(16.6, 12.1, 164, 'Треснувший стул'),
  chair(12.6, 13.2, 164),
  chair(9.2, 11.2, 254, 'Треснувший стул'),
  debris('crystal_06b', 15.8, 5.4, 20, 0.7, 'Осколки стула'),
  debris('crystal_03b', 17.9, 13.2, 80, 0.9, 'Осколки стула'),
  debris('crystal_03b', 8.1, 9.6, 140, 0.9, 'Осколки стула'),
  debris('crystal_10b', 20.8, 5.4, 140, 1.2, 'Расколотый стул'),
  ['I:monster_statue_7a', 10.7, 12.1, 30, small('Каменная чвинга', { z: 6, scale: 0.2 })],

  // L7 спальник
  ['B:Rug_Bear_02', 17.4, 23.4, 60, flat('Свалявшийся мех', { scale: 1.7, z: 0 })],
  ['D:sleeping_mat_4b', 16.2, 24.2, 52, { name: 'Спальник Гарагая', scale: 2.7, ft: 2, z: 3 }],

  // L8 бочки с жиром
  barrel(23.4, 25.5),
  barrel(25.1, 25.5, 60),
  barrel(26.8, 25.5, 140),
  barrel(26.6, 27.3, 20),
  barrel(19.8, 32.2, 80),
  pit(HOLE_IN),
  pit(HOLE_OUT),
]

export const BURROW_ITEMS: Item[] = [debris('crystal_10b', 21.7, 31.6, 40, 0.8, 'Глыба льда'), debris('crystal_03b', 23, 35.6, 40, 0.9, 'Глыба льда')]
