/**
 * Эльфийская гробница («Иней Морозной Девы», акт 2): лунные часы на склоне, вал с саркофагом Сахнара
 * и гробницы под холмом. Как в книге, склон срезан: пещеры лежат рядом с поляной на одном этаже, на 10 футов ниже.
 */
import sheets from '../../../tools/quests/official/frost.sheets.json'
import type { BattlePlan, Pts, RoomRow, WallRow } from '../plan'
import { ITEMS } from './furniture'
import * as R from './rock'

const ON = 'tomb'
const { arc, back, join, DIAL, TOMB_8, TOMB_9 } = R

const rock = (pts: Pts): WallRow => ({ on: ON, tex: 'S:walls/rocks02', w: 30, pts })
const masonry = (pts: Pts, holes?: WallRow['holes'], closed = false): WallRow => ({
  on: ON,
  tex: 'I:walls/stones1b',
  w: 32,
  tint: '#b9c9e0',
  closed,
  pts,
  holes,
})
/** подпорная стена вала: не перелезть, но под открытым небом через неё видно */
const berm = (pts: Pts): WallRow => ({ ...masonry(pts), w: 26, ft: 10, see: true })
const line = (pts: Pts, tint = '#5d6b80', w = 4, closed = false): WallRow => ({ on: ON, tex: null, tint, w, ft: 0, see: true, pass: true, closed, pts })
/** ступени от кромки a до кромки b: n + 1 линий */
const steps = (a: Pts, b: Pts, n: number): WallRow[] => {
  const [[p, q], [r, s]] = [a, b].map((e) => e.split(' ').map((t) => t.split(',').map(Number)))
  const mix = (u: number[], v: number[], k: number) => u.map((c, i) => (c + (v[i] - c) * k).toFixed(2)).join()
  return Array.from({ length: n + 1 }, (_, i) => line(`${mix(p, r, i / n)} ${mix(q, s, i / n)}`, '#333c47', 5))
}
const ring = (x: number, y: number, r: number): Pts => arc(x, y, r, 0, 360 - 7).trim()

const F = {
  snow: 'S:terrain/ch_snow_base',
  frost: 'W:terrain/ch_grass_detail',
  stone: 'W:terrain/ch_stone_detail',
  slab: 'I:patterns/normal/stone_tiles_1e',
  tomb: 'I:patterns/normal/stone_tiles_1b',
  marble: 'I:patterns/normal/tiles_2a',
  lit: 'I:patterns/normal/carpet_1a',
  dark: 'I:patterns/normal/bricks_1e',
}

/** восемь фаз по кругу: угол и доля света; полная луна на севере, новая на юге */
const PHASES: [angle: number, part: number][] = [
  [270, 1],
  [315, 0.8],
  [0, 0.5],
  [45, 0.2],
  [90, 0],
  [135, 0.2],
  [180, 0.5],
  [225, 0.8],
]
const MOON = 0.55
const phase = ([angle, part]: (typeof PHASES)[number]): { x: number; y: number; lit: Pts } => {
  const t = (angle * Math.PI) / 180
  const x = DIAL.x + 3.4 * Math.cos(t)
  const y = DIAL.y + 3.4 * Math.sin(t)
  // восточные месяцы светят снизу, западные сверху
  const up = Math.cos(t) > 0.1 ? 1 : -1
  const half = Array.from({ length: 13 }, (_, i) => (i * Math.PI) / 12)
  const rim = half.map((k) => [x + MOON * Math.cos(k), y + up * MOON * Math.sin(k)])
  const cut = half.map((k) => [x - MOON * Math.cos(k), y + up * MOON * (1 - 2 * part) * Math.sin(k)])
  return { x, y, lit: [...rim, ...cut].map((p) => p.map((c) => c.toFixed(2)).join()).join(' ') }
}
const MOONS = PHASES.map(phase)

const open = (name: string, pts: Pts, floor: string): RoomRow => [name, ON, pts, floor, 1, false]
const cave = (name: string, pts: Pts, floor: string, light: number): RoomRow => [name, ON, pts, floor, light]
const circle = (c: typeof DIAL, r = c.r): Pts => ring(c.x, c.y, r)

const CAVE: Pts = join(R.CAVE_N, '8.8,13.4', R.MIRROR, '13.9,18.35', R.CAVE_S, R.DOOR, R.WEST_S, R.BREACH, R.WEST_N)

const ROOMS: RoomRow[] = [
  open('Поляна', join('40,-2 40,28', back(R.CLIFF_S), back(R.DOOR), back(R.CLIFF_N)), F.snow),
  cave('Пещера зверей', CAVE, F.stone, 0.6),
  // у пролома светло
  cave('Свет из пролома', join('14.7,13.4 13.6,14.4 12.7,13.7 12.3,12.4 12.7,11.2 13.6,10.3 14.9,10.2 15.12,11.33', back(R.BREACH)), F.stone, 0.85),
  cave('Ход ко второй гробнице', join(R.WAY_9N, R.WAY_9S), F.stone, 0.45),
  cave('Ход к первой гробнице', join(R.WAY_8W, '11.8,19.95 12.35,20.13', R.WAY_8E), F.stone, 0.45),
  cave('Вторая гробница полумесяца', circle(TOMB_9), F.tomb, 0.55),
  cave('Свет из купола', ring(4.4, 5.05, 1.5), F.tomb, 0.9),
  cave('Первая гробница полумесяца', circle(TOMB_8), F.tomb, 0.55),
  cave('Свет из купола', ring(11.45, 22.1, 1.35), F.tomb, 0.9),

  open('Вал', join(R.BERM_N, R.BERM_S, back(R.EAST)), F.frost),
  open('Лестница на вал', '33.6,7 35.4,7 35.4,9 33.55,9', F.tomb),
  open('Лунные часы', circle(DIAL), F.stone),
  open('Кольцо фаз', circle(DIAL, 4.1), F.slab),
  open('Лунные часы', circle(DIAL, 2.7), F.stone),
  ...MOONS.flatMap(({ x, y, lit }, i): RoomRow[] => [
    open('Фаза луны', ring(x, y, MOON), F.dark),
    ...(PHASES[i][1] ? [open('Светлая часть луны', lit, F.lit)] : []),
  ]),
  open('Мраморная беседка', ring(28.5, 6.5, 1.35), F.marble),
]

const WALLS: WallRow[] = [
  ...MOONS.map(({ x, y }) => line(ring(x, y, MOON), '#4b586c', 4, true)),
  line(circle(DIAL, 4.1), '#7d8ba0', 3, true),
  line(circle(DIAL, 2.7), '#7d8ba0', 3, true),
  // тень указателя: перепонки между гранями
  line('21.4,11.2 21.9,13.2 22,15.2 21,14.9 19.4,15', '#56647a', 4),
  line('21.4,11.2 21,13.6 22,15.2', '#56647a', 3),
  line('20.7,12.6 21.3,14 22,15.2', '#56647a', 3),
  line(ring(28.5, 6.5, 1.35), '#5d6b80', 5, true),
  ...steps('29.2,7.75 29.75,7.2', '29.6,8.2 30.2,7.6', 3),
  ...steps('33.6,7.1 35.4,7.1', '33.6,9 35.4,9', 6),
  ...steps('6.95,10.7 6,12.4', '7.9,11.3 7.1,13.05', 4),
  ...steps('11.3,18.9 13.05,19.25', '12,18 13.6,18.55', 4),
  ...steps('19.2,18.8 19.2,20.9', '20.1,18.8 20.1,20.9', 4),

  // холм и пещеры
  rock(R.CLIFF_N),
  rock(R.CLIFF_S),
  rock(join(R.CAVE_N, R.WAY_9N)),
  rock(join(R.WAY_9S, R.MIRROR, R.WAY_8W)),
  rock(join(R.WAY_8E, R.CAVE_S)),
  masonry(R.DOOR, [[20.5, 19.85, 1.6, 'iron']]),
  // двери гробниц — каменные, с полумесяцем: отпирает свет на часах
  masonry(circle(TOMB_9), [[4.5, 8.05, 1.6, 'iron']], true),
  masonry(circle(TOMB_8), [[12, 19.98, 1.6, 'iron']], true),

  // лунные часы и вал
  masonry(R.WEST_S),
  masonry(R.WEST_N),
  berm(R.BERM_N),
  berm(R.BERM_S),
  berm(R.EAST),
]

const plan: BattlePlan = {
  title: 'Эльфийская гробница',
  scene: { campaign: 'frost', act: 2 },
  cols: 42,
  rows: 30,
  offset: [2, 2],
  levels: [{ id: ON, name: 'Холм', bottom_ft: 0, top_ft: 20 }],
  // солнца над долиной нет, а стены холма не должны бросать тень на породу
  underground: true,
  darkness: 0.3,
  ground: ['W:terrain/ch_stone_detail', '#5d6675'],
  seed: 1489,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [ON]: ITEMS },
  fighters: [
    ['Воин', 24.5, 25.5, 'party'],
    ['Плут', 26.5, 25.5, 'party'],
    ['Жрица', 25.5, 24.7, 'party'],
    ['Волшебник', 25.5, 26.5, 'party'],
    ['Белый лось', 9.8, 14.5, 'enemies', { sheet: 'Пробуждённый белый лось', size: 2 }],
    ['Равизин', 4.5, 3.6, 'enemies', { sheet: 'Морозный друид' }],
    ['Ягодный куст', 5.8, 3.3, 'enemies', { sheet: 'Пробужденный куст' }],
    ['Сахнар', 28.05, 12.5, 'neutral', { sheet: 'Мумия', hidden: true }],
  ],
  sheets,
  stairs: [],
  exits: [
    { on: ON, at: '25.5,27.4', label: 'Глухолесье', dir: 180 },
    { on: ON, at: '14,-1.2', label: 'Лес', dir: 0 },
    { on: ON, at: '21.3,19.85', label: 'Дверь изнутри', dir: 270, secret: true },
    { on: ON, at: '20,8.95', label: 'Включ. зеркало', dir: 0, secret: true },
    { on: ON, at: '4.6,9.1', label: 'Лунный замок', dir: 0, secret: true },
    { on: ON, at: '12.1,18.9', label: 'Лунный замок', dir: 180, secret: true },
  ],
}
export default plan
