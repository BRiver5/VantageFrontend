/**
 * Шпиль Бури Перьев («Принцы Апокалипсиса», акт 3): уступ с мостом и вся башня, S1–S11, пять этажей.
 * За ноль взят первый этаж: герои приходят по мосту. Стойла под ним, поэтому ниже нуля.
 */
import sheets from '../../../tools/quests/official/princes.sheets.json'
import type { BattlePlan, Fighter, Pts, RoomRow } from '../plan'
import { IN_FIRST, IN_SECOND, IN_STABLES, IN_THIRD, ON_SUMMIT } from './furniture'
import { BRIDGE, FIRST, LEDGE, LEVELS, PILLAR, SECOND, SLIM, STABLES, STAIR, SUMMIT, THIRD, WALLS, WIDE, circle, masonry, polar, spikes, step } from './walls'

const F = {
  white: 'I:patterns/normal/stone_tiles_1e',
  stone: 'I:patterns/normal/stone_tiles_1b',
  slab: 'I:patterns/normal/stone_tiles_1a',
  straw: 'S:terrain/ch_hay_to_dirt',
  rock: 'N:terrain/ch_stone_base',
  gravel: 'N:terrain/ch_stone_detail',
  trail: 'N:terrain/ch_dirty',
  planks: 'D:patterns/normal/planks_1c',
  grass: 'N:terrain/ch_grass_base',
  dim: 'S:terrain/ch_dirtdark_detail',
}
const sky = (name: string, on: string, pts: Pts, floors: string[]): RoomRow[] => floors.map((floor) => [name, on, pts, floor, 1, false])
/** всё, что ниже этажа, темнеет с каждым ярусом */
const dims = (n: number) => Array.from({ length: n }, () => F.dim)
const TRAIL: Pts = '-20,-1.7 -17.6,-1.5 -15.6,-0.9 -12.8,-1.1 -12.8,1.1 -15.4,0.9 -17.4,0 -20,-0.1'

/** двор: скала, уступ и мост; floor – сколько ярусов до них сверху */
const outside = (on: string, floor: number): RoomRow[] => [
  ...sky('Уступ', on, LEDGE, [F.rock, F.gravel, ...dims(floor - 1)]),
  ...sky('Тропа', on, TRAIL, [F.trail, ...dims(floor - 1)]),
  ...sky('Скала под башней', on, PILLAR, [F.rock, F.gravel, ...dims(floor)]),
  ...sky('Подъёмный мост', on, BRIDGE, [F.planks, ...dims(floor - 1)]),
]
const inside = (name: string, on: string, pts: Pts, floor = F.white, light = 0.9): RoomRow => [name, on, pts, floor, light]
const box = (x: number, y: number, X: number, Y: number): Pts => `${x},${y} ${X},${y} ${X},${Y} ${x},${Y}`

const ROOMS: RoomRow[] = [
  // стойла: уступ с тропой отсюда – обрыв над головой
  ...sky('Скала', STABLES, PILLAR, [F.rock, F.gravel]),
  ...sky('Обрыв', STABLES, LEDGE, [F.rock, F.dim, F.dim, F.dim]),
  inside('Стойла', STABLES, circle(WIDE), F.straw, 0.85),
  inside('Посадочная площадка', STABLES, circle(3.95), F.stone, 0.85),

  ...outside(FIRST, 1),
  inside('Первый этаж', FIRST, circle(WIDE)),
  inside('Кухня', FIRST, `-7,-2 ${'-6.3,-3.6 -5,-5.4 -2.8,-6.8 0,-7.3 2,-7'} 2,-2`, F.stone),
  inside('Передняя', FIRST, box(-7, -2, -2.1, 2)),

  ...outside(SECOND, 2),
  inside('Второй этаж', SECOND, circle(WIDE)),

  ...outside(THIRD, 3),
  ...sky('Крыша второго этажа', THIRD, circle(WIDE), [F.slab]),
  inside('Третий этаж', THIRD, circle(SLIM)),

  ...outside(SUMMIT, 4),
  ...sky('Крыша второго этажа', SUMMIT, circle(WIDE), [F.slab, F.dim]),
  ...sky('Лужайка', SUMMIT, circle(SLIM), [F.grass]),
  ...sky('Дорожка', SUMMIT, box(-6.35, -0.5, 6.35, 0.5), [F.white]),
  ...sky('Дорожка', SUMMIT, box(-0.5, -6.35, 0.5, 6.35), [F.white]),
  ...spikes(0).flatMap((pts) => sky('Зубец', SUMMIT, pts, [F.white])),
  ...sky('Беседка', SUMMIT, circle(2.35), [F.white]),

  ...LEVELS.map(({ on }): RoomRow => (on === SUMMIT ? ['Лестница', on, circle(STAIR), F.slab, 1, false] : inside('Лестница', on, circle(STAIR), F.slab, 0.85))),
  ...masonry(),
]

const HATE = 'Послушник Воющей Ненависти'
const inStall = (i: number): [number, number] => polar(5.75, i * 30 + 15)
const FIGHTERS: Fighter[] = [
  ['Воин', -14.4, -0.6, 'party'],
  ['Плут', -14.4, 0.6, 'party'],
  ['Жрица', -15.6, -0.6, 'party'],
  ['Волшебник', -15.6, 0.4, 'party'],

  ['Савра', -2.9, -1.3, 'enemies', { on: FIRST, sheet: 'Шпион' }],
  ['Стражник 1', -5.6, -1.3, 'enemies', { on: FIRST, sheet: HATE }],
  ['Стражник 2', -5.6, 1.3, 'enemies', { on: FIRST, sheet: HATE }],
  ['Повар 1', -2.6, -3.5, 'enemies', { on: FIRST, sheet: HATE }],
  ['Повар 2', -0.6, -3.6, 'enemies', { on: FIRST, sheet: HATE }],
  ['Повар 3', -0.9, -4.9, 'enemies', { on: FIRST, sheet: HATE }],
  ['Повар 4', -1.6, -3, 'enemies', { on: FIRST, sheet: HATE }],
  ['Ураган', 4.4, 1.2, 'enemies', { on: FIRST, sheet: 'Ураган' }],
  ['Садовник 1', 3.7, -3.5, 'enemies', { on: FIRST, sheet: HATE }],
  ['Садовник 2', 5.4, -1.1, 'enemies', { on: FIRST, sheet: HATE }],
  ['Садовник 3', 4.1, 4.1, 'enemies', { on: FIRST, sheet: HATE }],

  ['Конюх-рыцарь', -2.4, -0.4, 'enemies', { on: STABLES, sheet: 'Шпион' }],
  ['Гриф 1', ...inStall(0), 'enemies', { on: STABLES, sheet: 'Гигантский гриф', size: 2 }],
  ['Гриф 2', ...inStall(1), 'enemies', { on: STABLES, sheet: 'Гигантский гриф', size: 2 }],
  ['Гиппогриф 1', ...inStall(4), 'enemies', { on: STABLES, sheet: 'Гиппогриф', size: 2 }],
  ['Гиппогриф 2', ...inStall(6), 'enemies', { on: STABLES, sheet: 'Гиппогриф', size: 2 }],
  ['Гиппогриф 3', ...inStall(8), 'enemies', { on: STABLES, sheet: 'Гиппогриф', size: 2 }],
  ['Гиппогриф 4', ...inStall(10), 'enemies', { on: STABLES, sheet: 'Гиппогриф', size: 2 }],

  ['Рыцарь 1', 2.6, -4.8, 'enemies', { on: SECOND, sheet: 'Шпион' }],
  ['Рыцарь 2', 3, 4.4, 'enemies', { on: SECOND, sheet: 'Шпион' }],

  ['Тёрл Меросска', -5.1, 0, 'enemies', { on: SUMMIT, sheet: 'Тёрл Мерросска' }],
  ['Дозорный 1', 3.3, 3.2, 'enemies', { on: SUMMIT, sheet: 'Шпион' }],
  ['Дозорный 2', -1.7, -3.5, 'enemies', { on: SUMMIT, sheet: 'Шпион' }],
  ['Гриф 3', 3.7, -2, 'enemies', { on: SUMMIT, sheet: 'Гигантский гриф', size: 2 }],
  ['Гриф 4', -3.1, 2.9, 'enemies', { on: SUMMIT, sheet: 'Гигантский гриф', size: 2 }],
]

const NAMES: Record<string, string> = {
  [STABLES]: 'в стойла',
  [FIRST]: 'на первый этаж',
  [SECOND]: 'на второй этаж',
  [THIRD]: 'на третий этаж',
  [SUMMIT]: 'на вершину',
}
const plan: BattlePlan = {
  title: 'Шпиль Бури Перьев',
  scene: { campaign: 'princes', act: 3 },
  cols: 37,
  rows: 28,
  offset: [20, 14],
  levels: [
    { id: STABLES, name: 'Стойла', bottom_ft: -20, top_ft: 0 },
    { id: FIRST, name: 'Первый', bottom_ft: 0, top_ft: 20 },
    { id: SECOND, name: 'Второй', bottom_ft: 20, top_ft: 40 },
    { id: THIRD, name: 'Третий', bottom_ft: 40, top_ft: 60 },
    { id: SUMMIT, name: 'Вершина', bottom_ft: 60, top_ft: 90 },
  ],
  darkness: 0.1,
  // дно каньона в сотнях футов внизу
  ground: ['N:terrain/ch_grass_base', '#4c6157'],
  seed: 1490,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [STABLES]: IN_STABLES, [FIRST]: IN_FIRST, [SECOND]: IN_SECOND, [THIRD]: IN_THIRD, [SUMMIT]: ON_SUMMIT },
  fighters: FIGHTERS,
  sheets,
  stairs: LEVELS.flatMap(({ on, up, down }, i): BattlePlan['stairs'] => [
    ...(up ? [[`Наверх, ${NAMES[LEVELS[i + 1].on]}`, step(up[1], up[0]), on, LEVELS[i + 1].on] as BattlePlan['stairs'][number]] : []),
    ...(down ? [[`Вниз, ${NAMES[LEVELS[i - 1].on]}`, step(down[0], down[1]), on, LEVELS[i - 1].on] as BattlePlan['stairs'][number]] : []),
  ]),
  exits: [
    { on: FIRST, at: '-19.2,-0.9', label: 'Тропа', dir: 270 },
    { on: FIRST, at: '-10.3,0', label: 'Ров, 400 футов', dir: 180 },
    { on: FIRST, at: '-6.6,0', label: 'Путь орла', dir: 270, secret: true },
    { on: STABLES, at: '11.5,-1.2', label: 'Вниз в каньон', dir: 90 },
    { on: SUMMIT, at: '-8.2,0', label: 'Обрыв', dir: 270 },
  ],
}
export default plan
