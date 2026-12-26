/** Двор старой башни: общее на все сезоны и деревья по сезону */
import type { Item } from '../plan'

export const COBBLES = ['I:patterns/normal/cobbles_1c']
export const GRASS = ['N:terrain/ch_grass_base']

export const yard: Item[] = [
  ['I:barrel_4d', 5.9, -6.6, 0, { name: 'Бочка', ft: 3, move: true, scale: 0.8 }],
  ['I:crate_4d', 5.8, -7.5, 8, { name: 'Ящик', ft: 3, move: true, scale: 0.8 }],
  ['D:cart_2a', -8.8, -7.4, 75, { name: 'Старая тележка', ft: 3, move: true, scale: 0.7 }],
  ['I:rubble_bricks_2d', -4.9, -1.2, 30, { name: 'Камни из кладки', z: 2, scale: 0.8 }],
  ['I:rubble_bricks_3d', -3.4, 5, 200, { name: 'Камни из кладки', z: 2, scale: 0.8 }],
  ['B:Rock_Cluster_01', 9.5, 5.6, 0, { name: 'Камни', z: 2 }],
]
const tree = (ref: string, x: number, y: number, size: number, rot: number): Item => [ref, x, y, rot, { name: 'Дерево', size: [size, size], ft: 5 }]
const trees = ([a, b, c]: string[]): Item[] => [
  tree(a, -7.8, -3.4, 3.4, 20),
  tree(b, 9.6, -2.6, 3, 130),
  tree(c, 8, 6.2, 2.6, 250),
  tree(b, -5.4, 6.3, 2.3, 40),
]

export const green = trees(['D:tree_11a', 'D:tree_1a', 'D:tree_31a'])
export const golden = trees(['S:tree_autumn_01', 'S:tree_autumn_03', 'S:tree_autumn_04'])
export const snowy = trees(['S:tree_snow_10', 'S:dead_snow_tree_07', 'S:tree_snow_05'])
