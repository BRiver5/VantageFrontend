/** Мелкие помощники обстановки для карт «Проклятия Страда». 0° – спинка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import type { Item, Look, Pts, WallRow } from '../plan'

type Size = [number, number]
const sized = (size?: Size) => (size ? { size } : {})
export const waist = (name: string, size?: Size): Look => ({
  name,
  ft: 3,
  move: true,
  ...sized(size),
})
export const tall = (name: string, size?: Size): Look => ({
  name,
  ft: 7,
  move: true,
  ...sized(size),
})
export const small = (name: string, scale = 0.8): Look => ({
  name,
  z: 4,
  scale,
})
export const flat = (name: string, size?: Size): Look => ({
  name,
  flat: true,
  z: 1,
  ...sized(size),
})
export const rug = (name: string, size: Size): Look => ({
  name,
  flat: true,
  z: 0,
  size,
})

export const box = (x: number, y: number, w: number, h: number): Pts => `${x},${y} ${x + w},${y} ${x + w},${y + h} ${x},${y + h}`

export const chair = (x: number, y: number, rot: number, ref = 'D:chair_6a', name = 'Стул'): Item => [ref, x, y, rot, { name, ft: 2, scale: 0.85 }]
export const lamp = (x: number, y: number, rot: number, light = 12, name = 'Фонарь'): Item => [
  'B:Lantern_Wall_02',
  x,
  y,
  rot,
  { name, z: 5, scale: 0.8, light, steady: true },
]
export const candle = (x: number, y: number, light = 8): Item => ['D:candle_3a', x, y, 0, { name: 'Свечи', z: 5, scale: 0.8, light, steady: true }]
export const web = (x: number, y: number, rot: number, scale = 0.8): Item => ['D:web_02', x, y, rot, { ...flat('Паутина'), z: 5, scale }]
export const shelf = (name: string, x: number, y: number, rot: number, long: number, deep = 0.45): Item => ['D:shelf_4a', x, y, rot, tall(name, [long, deep])]
export const bed = (ref: string, x: number, y: number, rot: number, size: Size = [1.05, 1.8], name = 'Кровать'): Item => [ref, x, y, rot, { name, ft: 2, size }]
export const litter = (x: number, y: number, rot: number, scale = 0.6, name = 'Щепки'): Item => ['B:Debris_Wood_Pile_10', x, y, rot, { ...flat(name), scale }]
/** деревянный святой символ: солнце Утреннего Бога */
export const symbol = (x: number, y: number, rot: number): Item => ['D:gravemarker_4a', x, y, rot, { name: 'Деревянный святой символ', z: 5, scale: 0.9 }]

export const tree = (n: string, x: number, y: number, rot: number, size: number): Item => [
  `S:dead_tree_${n}`,
  x,
  y,
  rot,
  { name: 'Мёртвое дерево', ft: 15, z: 5, size: [size, size] },
]
export const mist = (x: number, y: number, rot: number, size = 5): Item => [
  'B:Smoke_02',
  x,
  y,
  rot,
  { ...flat('Туман'), z: 6, size: [size, size * 0.8], tint: '#a8aeb8' },
]

/** ступени поперёк марша: длинная сторона ступени – ширина лестницы */
export const steps = (x: number, y: number, rot: number, size: Size, name = 'Ступени'): Item => ['D:stairs1', x, y, rot, flat(name, size)]
export const rail = (on: string, pts: Pts): WallRow => ({
  on,
  tex: null,
  tint: '#4a2a22',
  w: 8,
  ft: 3,
  see: true,
  pts,
})
