/** Мелкие помощники обстановки для карт «Проклятия Страда». 0° – спинка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import type { Hole, Item, Look, Pts, WallRow } from '../plan'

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

// ─── дома Валлаки: одна клетка плана – 5 футов, поэтому мебель мельче, чем в паке ───
export const inner = (on: string, pts: Pts, holes: Hole[] = []): WallRow => ({ on, tex: 'I:walls/wallint2a', pts, holes })
export const outer = (on: string, pts: Pts, holes: Hole[], tex = 'I:walls/bricks1e'): WallRow => ({ on, tex, w: 20, closed: true, pts, holes })
export const door = (x: number, y: number, w = 0.8): Hole => [x, y, w, 'wood']
export const panes = (at: [number, number][], w = 0.7): Hole[] => at.map(([x, y]) => [x, y, w, 'glass'])
/** линия на полу или каменный знак: видна всем, ничему не мешает */
export const mark = (on: string, pts: Pts, tint: string, w = 5): WallRow => ({ on, tex: null, tint, w, ft: 0, see: true, pass: true, closed: true, pts })

export const wooden = (...a: Parameters<typeof steps>): Item => {
  const [ref, x, y, rot, look] = steps(...a)
  return [ref, x, y, rot, { ...look, tint: '#c08a58' }]
}
export const seat = (x: number, y: number, rot: number, ref = 'D:chair_6a', name = 'Стул'): Item => [ref, x, y, rot, { name, ft: 2, scale: 0.6 }]
export const armchair = (x: number, y: number, rot: number, ref = 'I:couch_single_1a'): Item => [ref, x, y, rot, { name: 'Мягкое кресло', ft: 2, scale: 0.6 }]
export const lantern = (x: number, y: number, light = 12, name = 'Масляная лампа'): Item => [
  'D:lantern_1c',
  x,
  y,
  0,
  { name, z: 5, scale: 0.65, light, steady: true },
]
export const chest = (x: number, y: number, rot: number, name = 'Сундук'): Item => ['D:chest_4aa', x, y, rot, { ...waist(name), move: false, scale: 0.5 }]
export const barrel = (x: number, y: number, name: string, size = 0.6): Item => ['I:barrel_4d', x, y, 0, { ...waist(name), size: [size, size] }]
export const crate = (x: number, y: number, rot: number, name = 'Ящик', scale = 0.6): Item => ['D:crate_1a', x, y, rot, { ...waist(name), scale }]
export const picture = (x: number, y: number, rot: number, name: string, n = 1): Item => [`B:Painting_Wall_0${n}`, x, y, rot, { name, z: 5, scale: 0.75 }]
export const curtain = (x: number, y: number, rot: number, tint = '#8a2f3a'): Item => [
  'I:curtain_rail_1a',
  x,
  y,
  rot,
  { ...flat('Шторы'), z: 5, size: [0.9, 0.18], tint },
]
export const cloaks = (x: number, y: number, rot: number, name: string, n = 1): Item => [`B:Cloth_Hook_Hanging_0${n}`, x, y, rot, { name, z: 5, scale: 0.85 }]
export const shoes = (x: number, y: number, rot: number, name = 'Обувь'): Item => ['B:Shoes_01', x, y, rot, { name, z: 2, scale: 0.55 }]
/** камин спинкой к стене */
export const hearth = (x: number, y: number, rot: number, light = 14, name = 'Камин'): Item => [
  'D:fireplace_2a',
  x,
  y,
  rot,
  { ...tall(name, [0.95, 0.58]), ...(light && { light, steady: true }) },
]
export const bush = (x: number, y: number, size: number, kind = '07'): Item => [
  `S:bush_${kind}a`,
  x,
  y,
  x * 40,
  { name: 'Куст', ft: 4, z: 5, size: [size, size] },
]
