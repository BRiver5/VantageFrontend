/** Обстановка мавзолея: саркофаги, герб, колонны, деревья. 0° — изголовье вверх, 90 — вправо, 180 — вниз, 270 — влево. */
import type { Item, Look } from '../plan'

const flat = (name: string): Look => ({ name, flat: true, z: 1 })

type Place = [x: number, y: number, rot: number, size?: number]
const UPSTAIRS: Place[] = [
  [1.5, 1.95, 0],
  [6.5, 1.9, 0],
  [2.05, 5.45, 270],
  [5.95, 5.45, 90],
]
const NICHES: Place[] = [
  [2.5, -1.6, 0],
  [5.9, -2.5, 90],
  [5.9, -0.6, 90],
  [2.5, -7.1, 0],
  [4, -8.5, 270],
]
const LAST: Place = [12.5, -10.6, 0]

const stone = (name: string, z = 3): Look => ({ name, z, size: [0.74, 1.6], ft: 3, move: true })
const closed = ([x, y, rot]: Place, i: number): Item => [i % 2 ? 'D:sarcophagus_2a' : 'D:sarcophagus_1a', x, y, rot, stone('Саркофаг')]
/** вскрыт: крышка сдвинута на сторону, внутри пусто */
const emptied = ([x, y, rot]: Place, i: number): Item[] => {
  const [dx, dy] = rot ? [0.1, 0.2] : [0.2, 0.1]
  return [
    ['D:grave_5a', x, y, rot, stone('Пустой саркофаг')],
    [i % 2 ? 'D:sarcophagus_2a' : 'D:sarcophagus_1a', x + dx, y + dy, rot + 9, { name: 'Сдвинутая крышка', z: 4, size: [0.6, 1.4] }],
  ]
}

const pillar = (x: number, y: number): Item => ['D:pillar_stone_1a', x, y, 0, { name: 'Колонна', size: [0.45, 0.45], ft: 8, move: true }]
/** каменная лестница, два марша: дальний, северный, ниже и темнее */
const steps = (name: string): Item[] => [
  ['D:stairs1', 4, 2.5, 0, { ...flat(name), size: [1.84, 1] }],
  ['D:stairs1', 4, 1.5, 0, { ...flat(name), size: [1.84, 1], tint: '#9a9794' }],
]
const web = (ref: string, x: number, y: number, rot: number): Item => [ref, x, y, rot, { name: 'Паутина', flat: true, z: 5, scale: 0.8 }]

/** герб рода высечен в полу между саркофагами; у каждого рода свой */
export const crest = (ref: string): Item => [ref, 4, 4.55, 0, { ...flat('Герб рода, высечен в полу'), size: [1.1, 1.25], tint: '#b4babd' }]

/** старое кладбище рядами: за камнем можно укрыться */
const STONES = ['1a', '3a', '2a', '5a', '9a', '7a']
const GRAVES: Item[] =
  '-3.5,-11.5 -1.5,-11.5 0.5,-11.4 4.5,-11.5 6.5,-11.6 -3.4,-9 -1.5,-8.9 6.4,-9.4 -3.5,-6.4 -1.4,-6.5 0.6,-6.4 2.6,-6.5 -3.5,-3.9 0.5,-3.9 -1.2,7 13.8,1.4 14.3,-1.6 14.4,-4.6'
    .split(' ')
    .map((p, i) => {
      const [x, y] = p.split(',').map(Number)
      return [`D:gravestone_${STONES[i % STONES.length]}`, x, y, (i % 3) * 4 - 4, { name: 'Надгробие', ft: 3, scale: 0.95 }]
    })

const GROUND: Item[] = [
  ...steps('Лестница вниз'),
  ...[0.5, 1.6, 2.6, 5.5, 6.4, 7.4].map((x) => pillar(x, 8.55)),
  ...GRAVES,
  ['D:statue_37a', 2.2, -9.2, 0, { name: 'Скорбящий ангел', ft: 6, move: true, scale: 0.9 }],
]

const CRYPT: Item[] = [
  ...steps('Лестница наверх'),
  // свечей в них давно нет
  ...(
    [
      [3.25, -4, 90],
      [4.75, -4, 270],
      [3.25, 0.4, 90],
      [4.75, 0.4, 270],
    ] as const
  ).map(([x, y, rot]): Item => ['B:Light_Wall_Sconce_01', x, y, rot === 90 ? 180 : 0, { name: 'Пустой канделябр', z: 4, scale: 0.8 }]),
  web('D:web_07', 2.45, -4.5, 0),
  web('D:web_04', 10.6, -4.6, 0),
  web('D:web_07', 7.35, -9.5, 0),
  web('D:web_05', 9.45, -9.4, 90),
  web('D:web_02', 5.6, -4.5, 60),
  // обвал в конце коридора
  ['I:rubble_bricks_12a', 12.2, -7.5, 0, { name: 'Обвал', z: 2, scale: 0.8 }],
  ['I:rubble_bricks_2a', 12.85, -7.6, 100, { name: 'Обвал', ft: 3, z: 3 }],
  ['I:rubble_bricks_3a', 12.2, -6.8, 170, { name: 'Обвал', z: 2, scale: 0.8 }],
  ['I:rubble_bricks_4a', 11.5, -7.9, 30, { name: 'Обломки', flat: true, z: 2, scale: 0.6 }],
]

/** рощи плана: место и поперечник кроны */
const GROVES: [x: number, y: number, size: number][] = [
  [-3.4, 2, 3.4],
  [-1.5, -0.4, 2.5],
  [-3.6, 4.8, 3],
  [-1.9, 3.7, 2.7],
  [4.9, -2.3, 2.8],
  [6.4, -4.8, 3.4],
  [9.1, -5.7, 3.8],
  [7.9, -2.6, 3.3],
  [10.7, -2.7, 3.7],
  [10, -0.1, 3],
  [9.7, 7.8, 3.6],
  [10.2, 5.1, 3.2],
  [12.8, 4.9, 3.4],
  [12.4, 7.9, 3.7],
  // севернее рисунка плана
  [9.8, -11, 3.2],
  [1.6, -12.6, 2.6],
]
export const groves = (refs: string[]): Item[] =>
  GROVES.map(([x, y, size], i) => [refs[i % refs.length], x, y, (i * 77) % 360, { name: 'Дерево', size: [size, size], ft: 5 }])

export const PLACE_GROUND = GROUND
export const PLACE_CRYPT = CRYPT
export const SEALED_GROUND: Item[] = UPSTAIRS.map(closed)
export const SEALED_CRYPT: Item[] = [...NICHES, LAST].map(closed)
export const ROBBED_GROUND: Item[] = UPSTAIRS.flatMap(emptied)
export const ROBBED_CRYPT: Item[] = [...NICHES, LAST].flatMap(emptied)

const tuft = (x: number, y: number, i: number): Item => [`B:Plant_Grass_Patch_0${(i % 3) + 1}`, x, y, i * 50, { ...flat('Трава'), scale: 1.1 }]
export const TUFTS: Item[] = '-0.6,8.3 9,2.3 9.3,10.2 2.6,-1.4 -2.4,-7.6 1.6,-5.2 13.9,-0.9 -4,-6.1 12.6,-9.6 7.8,-8.6 -2.5,-12.8 14.4,-7.7'
  .split(' ')
  .map((p, i) => tuft(...(p.split(',').map(Number) as [number, number]), i))
