/**
 * Стены старой мельницы. Кладка толщиной в клетку: каждый простенок — свой замкнутый контур, между ними окна.
 * Башня круглая, её простенки заданы углами: 0° — восток, по часовой стрелке.
 */
import type { Hole, RoomRow, WallRow } from '../plan'

export const GROUND = 'ground'
export const UPPER = 'upper'

const CENTER = [1.5, -0.55]
export const OUT = 5.5
const IN = 4.5
const at = (r: number, deg: number) => [Math.cos, Math.sin].map((f, i) => Math.round((CENTER[i] + r * f((deg * Math.PI) / 180)) * 100) / 100).join(',')
/** дуга башни точками через 7° */
export const arc = (r: number, from: number, to: number): string => {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / 7))
  return Array.from({ length: n + 1 }, (_, i) => at(r, from + ((to - from) * i) / n)).join(' ')
}
const ring = (from: number, to: number) => `${arc(OUT, from, to)} ${arc(IN, to, from)}`

/** стена между лестницей и комнаткой под ней: от перегородки башни до площадки */
export const CURVE = '-2,0 -2,-0.6 -1.9,-1.2 -1.7,-1.85 -1.35,-2.45 -0.95,-2.9 -0.5,-3.2 0,-3.4'

const PIERS: Record<string, string[]> = {
  [GROUND]: [
    ring(-84, -5.4),
    `${arc(OUT, 5.4, 50.5)} 5,5.2 4.65,5.5 4.35,5.5 4,5.3 4,4.55 3.7,4.55 ${arc(IN, 60.8, 5.4)}`,
    `${arc(OUT, 174.6, 129.5)} -2,5 -1,5 -1,4.55 -0.7,4.55 ${arc(IN, 119.2, 174.6)}`,
    ring(185.4, 262),
    // восточная стена южного крыла
    '4,6.7 4.35,6.5 4.65,6.5 5,6.8 5,9.9 4.65,10.1 4.35,10.1 4,9.9 4,9 3,9 3,8 4,8',
    '4,11.7 4.35,11.4 4.65,11.4 5,11.7 5,13.1 4.65,13.35 4.35,13.35 4,13.2',
    '4,14.8 4.35,14.55 4.65,14.55 5,14.8 5,17 3.7,17 3.4,16.65 3.4,16.3 3.7,16 4,16',
    '0.7,16 2.2,16 2.5,16.3 2.5,16.65 2.3,17 0.7,17 0.5,16.65 0.5,16.3',
    '-2,15.45 -1,15.45 -1,16 -0.5,16 -0.3,16.3 -0.3,16.65 -0.5,17 -2,17',
    '1,4 2,4 2,5 1,5',
    // западное крыло
    '-3.1,13 -1,13 -1,14.45 -2,14.45 -2,14 -3.1,14 -3.3,13.65 -3.3,13.35',
    '-8.3,13 -7,13 -7,12 -6,12 -6,13 -4.6,13 -4.4,13.35 -4.4,13.65 -4.6,14 -8.3,14 -8.5,13.65 -8.5,13.35',
    '-12,12.6 -11.65,12.4 -11.35,12.4 -11,12.7 -11,13 -9.7,13 -9.5,13.35 -9.5,13.65 -9.7,14 -12,14',
    '-12,10.7 -11.65,10.5 -11.35,10.5 -11,10.7 -11,11.2 -11.35,11.35 -11.65,11.35 -12,11.2',
    '-12,8 -10,8 -10,9 -11,9 -11,9.35 -11.35,9.55 -11.65,9.55 -12,9.35',
    '-8,8 -5,8 -5,9 -6,9 -6,10 -7,10 -7,9 -8,9',
    '-3,8 -2,8 -2,7 -1,7 -1,8 0,8 0,9 -1,9 -1,12 -2,12 -2,9 -3,9',
  ],
  [UPPER]: [ring(-79.5, -47), ring(-37, 30.7), ring(40.7, 128.8), ring(138.8, 218), ring(228, 259.5)],
}

/** окна: концы проёма */
const WINDOWS: [on: string, a: string, b: string][] = [
  ...(
    [
      [-98, -84],
      [-5.4, 5.4],
      [174.6, 185.4],
    ] as const
  ).map(([a, b]): [string, string, string] => [GROUND, at(5, a), at(5, b)]),
  [GROUND, '4.5,5.5', '4.5,6.5'],
  [GROUND, '4.5,10.1', '4.5,11.4'],
  [GROUND, '4.5,13.35', '4.5,14.55'],
  [GROUND, '2.5,16.48', '3.4,16.48'],
  [GROUND, '-0.3,16.48', '0.5,16.48'],
  [GROUND, '-4.4,13.5', '-3.3,13.5'],
  [GROUND, '-9.5,13.5', '-8.5,13.5'],
  [GROUND, '-11.5,11.35', '-11.5,12.4'],
  [GROUND, '-11.5,9.55', '-11.5,10.5'],
  ...(
    [
      [-47, -37],
      [30.7, 40.7],
      [128.8, 138.8],
      [218, 228],
    ] as const
  ).map(([a, b]): [string, string, string] => [UPPER, at(5, a), at(5, b)]),
  [UPPER, at(5.45, -100.5), at(5.45, -79.5)],
]

const STONE = 'I:walls/bricks1e'
const WOOD = 'I:walls/wallint2a'
const wood = (on: string, pts: string, holes: Hole[] = []): WallRow => ({ on, tex: WOOD, pts, holes })
/** дверь в толще наружной стены */
const outer = (pts: string, hole: Hole): WallRow => ({ on: GROUND, tex: STONE, w: 14, pts, holes: [hole] })

/** painted — стёкла закрашены изнутри: сквозь них не видно */
const pane = ([on, a, b]: (typeof WINDOWS)[number], painted: boolean): WallRow => {
  if (painted) return { on, tex: null, tint: '#7f93a8', w: 11, pts: `${a} ${b}` }
  const [p, q] = [a, b].map((s) => s.split(',').map(Number))
  const len = Math.hypot(p[0] - q[0], p[1] - q[1])
  return { on, tex: STONE, w: 10, pts: `${a} ${b}`, holes: [[(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, len * 0.94, 'glass']] }
}

export const walls = (painted: boolean): WallRow[] => [
  ...Object.entries(PIERS).flatMap(([on, xs]) => xs.map((pts): WallRow => ({ on, tex: STONE, w: 12, closed: true, pts }))),
  ...WINDOWS.map((w) => pane(w, painted)),
  // наружные двери: главная с запада, две в западное крыло и одна в угловую комнату
  outer('-2,5 -2,7', [-2, 5.6, 0.8, 'wood']),
  outer('-10,8 -8,8', [-8.6, 8, 0.8, 'wood']),
  outer('-5,8 -3,8', [-3.6, 8, 0.8, 'wood']),
  outer('-1.55,14.45 -1.55,15.45', [-1.55, 14.95, 0.8, 'wood']),

  wood(GROUND, CURVE),
  wood(GROUND, '0,-4.79 0,0', [[0, -1.45, 0.7, 'wood']]),
  wood(GROUND, '-2,0 5.98,0', [
    [4.4, 0, 0.7, 'wood'],
    [5.5, 0, 0.6, 'wood'],
  ]),
  wood(GROUND, '5,0 5,1'),
  wood(GROUND, '5.72,1 1,1 1,10', [[1, 6.45, 0.8, 'wood']]),
  wood(GROUND, '1,4 3.8,4', [[2.6, 4, 0.7, 'wood']]),
  wood(GROUND, '0,10 4,10', [[0.5, 10, 0.75, 'wood']]),
  wood(GROUND, '0,10 0,13 -1,13'),
  wood(GROUND, '-1.55,12 -1.55,13', [[-1.55, 12.5, 0.8, 'wood']]),
  wood(GROUND, '-7,10 -7,12'),

  wood(UPPER, CURVE),
  wood(UPPER, '0,-3.4 0,3.69', [[0, -2.3, 0.7, 'wood']]),
  wood(UPPER, '-2.97,0 0,0', [[-1.35, 0, 0.7, 'wood']]),
  wood(UPPER, '3,-4.79 3,1', [[3, -2.3, 0.7, 'wood']]),
  wood(UPPER, '0,1 5.72,1', [[2.6, 1, 0.7, 'wood']]),
  wood(UPPER, '2,1 2,3.92', [[2, 1.75, 0.7, 'wood']]),
]

/** заливка кладки: рисуется поверх полов, которые под неё заходят */
export const masonry = (floor: string): RoomRow[] =>
  Object.entries(PIERS).flatMap(([on, xs]) => xs.map((pts): RoomRow => ['Стена мельницы', on, pts, floor, 0.8]))
