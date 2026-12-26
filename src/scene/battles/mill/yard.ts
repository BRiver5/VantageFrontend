/** Двор мельницы: общее на все сезоны и деревья по сезону */
import type { Item } from '../plan'

export const STREET = ['I:patterns/normal/cobbles_1c']

export const yard: Item[] = [
  ['I:barrel_4d', -2.6, 4.5, 0, { name: 'Бочка', ft: 3, move: true, scale: 0.8 }],
  ['I:crate_4d', -12.7, 12, 12, { name: 'Ящик', ft: 3, move: true, scale: 0.8 }],
  ['D:cart_2a', -9.5, 3.2, 70, { name: 'Старая тележка', ft: 3, move: true, scale: 0.7 }],
  ['I:rubble_bricks_2a', 6.6, 6.9, 30, { name: 'Камни из кладки', z: 2 }],
  ['D:broken_beam_2a', 6.4, 8.6, 20, { name: 'Обломок мельничного крыла', z: 2, scale: 1.4 }],
]
const tree = (ref: string, x: number, y: number, size: number, rot: number): Item => [ref, x, y, rot, { name: 'Дерево', size: [size, size], ft: 5 }]
const trees = ([a, b, c]: string[]): Item[] => [tree(a, -12.7, -5.8, 3.4, 20), tree(b, -7.6, -6.6, 2.8, 130), tree(c, -8.2, 16.6, 2.6, 250)]

export const green = trees(['D:tree_11a', 'D:tree_1a', 'D:tree_31a'])
export const golden = trees(['S:tree_autumn_01', 'S:tree_autumn_03', 'S:tree_autumn_04'])
export const snowy: Item[] = [
  ...trees(['S:tree_snow_10', 'S:dead_snow_tree_07', 'S:tree_snow_05']),
  // вывеска над дверью лавки
  ['I:knife_7a', -8.6, 7.5, 0, { name: 'Вывеска: красный деревянный тесак', z: 5, size: [1.1, 0.5], tint: '#e04030' }],
  ['B:Blood_07', -8.4, 6.9, 90, { name: 'Кровь на снегу', flat: true, z: 1 }],
]
