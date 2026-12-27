/**
 * Стены Шпиля Бури Перьев. Башня круглая, пять этажей друг над другом вокруг винтовой лестницы.
 * Середина лестницы – точка (0, 0) на всех этажах. Углы: 0° – восток, 90 – юг, 180 – запад, 270 – север.
 * Клетка книги – 10 футов, то есть две клетки карты.
 */
import { roofEdge, type Hole, type Pts, type RoomRow, type WallRow } from '../plan'

export const STABLES = 'stables'
export const FIRST = 'first'
export const SECOND = 'second'
export const THIRD = 'third'
export const SUMMIT = 'summit'

/** наружная стена двух нижних ярусов и второго этажа, выше башня уже */
export const WIDE = 8.1
export const SLIM = 6.35
/** край винтовой лестницы и её столб */
export const STAIR = 1.15
const POST = 0.25

const r2 = (v: number) => Math.round(v * 100) / 100
export const polar = (r: number, deg: number): [number, number] => [r2(r * Math.cos((deg * Math.PI) / 180)), r2(r * Math.sin((deg * Math.PI) / 180))]
export const at = (r: number, deg: number): Pts => polar(r, deg).join(',')
/** дуга точками через 7° */
export const arc = (r: number, from: number, to: number): Pts => {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / 7))
  return Array.from({ length: n + 1 }, (_, i) => at(r, from + ((to - from) * i) / n)).join(' ')
}
export const circle = (r: number): Pts => arc(r, 0, 353)
export const sector = (inner: number, outer: number, from: number, to: number): Pts => `${arc(outer, from, to)} ${arc(inner, to, from)}`

/** скала под башней и уступ, где кончается тропа */
export const PILLAR: Pts =
  '-10,1.5 -9.9,-0.2 -10,-1.4 -9.5,-2.4 -9.5,-3.6 -9.1,-4.6 -8.9,-5.7 -7.9,-6 -7.5,-7.2 -6.2,-8.4 -4,-8.7 -2.5,-9.3 -1.3,-9.8 0.5,-9.4 3.5,-9.3 4.3,-8.7 6.3,-8.4 7.8,-8 8.3,-7 9.4,-6.2 10.3,-5.9 10.6,-4.7 10.8,-3.5 12,-3.1 12.1,-2 12.7,-1 12.4,0 12.8,1.4 12.8,2.6 11.6,2.9 10.5,3.4 9.9,4 9.3,5.2 8.9,6.3 7.6,6.6 6.4,6.6 5.9,8 4.6,8.7 3,8.9 1.5,9.7 0.3,9.4 -0.8,9.7 -2.3,9.3 -3,8.6 -4.4,8.5 -5.6,8.5 -6.3,7.7 -7.4,6.9 -8.2,6.7 -8.5,5.7 -8.7,4.3 -9.3,3.8 -9.9,3'
/** тот же край, но концы линии сходятся под мостом, а не на виду */
const EDGE: Pts = `${PILLAR.split(' ').slice(1).join(' ')} -10,1.5 -9.9,-0.2`
export const CLIFF: Pts =
  '-20,-10.4 -17.5,-9.2 -14.8,-8.8 -13.5,-7.5 -12.3,-6.8 -12.1,-5.2 -11.8,-3.5 -12,-2 -12.2,-1.2 -12.2,1.2 -12.9,3 -13.6,4.4 -14,5.8 -14.6,7.6 -15.4,9.5 -16,12 -16,14'
export const LEDGE: Pts = `${CLIFF} -20,14`
export const BRIDGE: Pts = '-13,-1.2 -7.6,-1.2 -7.6,1.2 -13,1.2'

const WHITE = 'I:walls/bricks1a'
const ROCK = 'N:paths/SEASON_rock_4'
const INNER = 'I:walls/stones1a'
/** белый известняк в толще стен */
const FILL = 'I:patterns/normal/tiled_1e'

/** проёмы наружной стены: середина и половина ширины в градусах */
type Gap = [mid: number, half: number]
const BIG: Gap[] = [0, 45, 90, 135, 225, 270, 315].map((a) => [a, 6.8])
const DOOR: Gap = [180, 7.2]
const SMALL_AT = [23, 68, 112, 157, 203, 248, 292, 337]
const small = (half: number) => SMALL_AT.map((a): Gap => [a, half])
/** простенки между проёмами */
const piers = (inner: number, outer: number, gaps: Gap[]): Pts[] => {
  const g = [...gaps].sort((a, b) => a[0] - b[0])
  return g.map(([a, h], i) => {
    const [b, k] = g[(i + 1) % g.length]
    return sector(inner, outer, a + h, (b > a ? b : b + 360) - k)
  })
}
const STALLS = Array.from({ length: 12 }, (_, i) => i * 30)

const PIERS: Record<string, Pts[]> = {
  [STABLES]: STALLS.map((a) => sector(7.1, WIDE, a - 8, a + 8)),
  [FIRST]: piers(7.1, WIDE, [...BIG, DOOR]),
  [SECOND]: piers(7.6, WIDE, small(3.4)),
  [THIRD]: piers(5.95, SLIM, small(4.2)),
  [SUMMIT]: [45, 135, 225, 315].map((a) => sector(1.95, 2.35, a - 17, a + 17)),
}
/** вставка в проём: окно или дверь */
const pane = (on: string, r: number, [a, h]: Gap, style: Hole[3]): WallRow => {
  const len = 2 * r * Math.sin((h * Math.PI) / 180)
  return {
    on,
    tex: WHITE,
    w: 12,
    pts: `${at(r, a - h)} ${at(r, a + h)}`,
    holes: [[...polar(r * Math.cos((h * Math.PI) / 180), a), r2(len * 0.92), style]],
  }
}
const wall = (on: string, pts: Pts, holes: Hole[] = [], closed = false): WallRow => ({ on, tex: INNER, w: 16, pts, holes, closed })
const D = 0.85
const door = (r: number, a: number, len = D, style: Hole[3] = 'wood'): Hole => [...polar(r, a), len, style]
/** рисунок: движению не мешает */
const drawn = (on: string, pts: Pts, tex: string | null, w: number, tint?: string): WallRow => ({ on, tex, w, tint, ft: 0, see: true, pass: true, pts })

/**
 * Лестница вьётся вверх по часовой стрелке, по пол-оборота на этаж. Южный марш ведёт из стойл на первый и со второго на третий,
 * северный – с первого на второй и с третьего на вершину. from – нижняя ступень, to – верхняя.
 */
const SOUTH = [15, 165] as const
const NORTH = [195, 345] as const
type March = readonly [number, number]
export const LEVELS: { on: string; up?: March; down?: March }[] = [
  { on: STABLES, up: SOUTH },
  { on: FIRST, up: NORTH, down: SOUTH },
  { on: SECOND, up: SOUTH, down: NORTH },
  { on: THIRD, up: NORTH, down: SOUTH },
  { on: SUMMIT, down: NORTH },
]
const STEPS = 'B:paths/stairsdark2'
/** марш и перила: вдоль дуги и поперёк дальнего конца, входят на ступени только с начала */
const march = (on: string, near: number, far: number): WallRow[] => [
  drawn(on, arc(0.7, near, far), STEPS, 58),
  { on, tex: null, tint: '#4a4640', w: 7, ft: 3, see: true, pts: `${arc(STAIR, near, far)} ${at(POST, far)}` },
]
/** зоны перехода: на последней ступени марша */
export const step = (far: number, near: number): Pts => sector(POST, STAIR - 0.08, far, far + Math.sign(near - far) * 34)

/** перегородки жилых комнат второго этажа и четвертей третьего */
const cross = (r: number, R: number, angles: number[], on: string) => angles.map((a) => wall(on, `${at(r, a)} ${at(R, a)}`))
export const SCREEN_AT = [45, 135, 225, 315]

export const WALLS: WallRow[] = [
  roofEdge(THIRD, circle(WIDE)),
  roofEdge(SUMMIT, circle(WIDE)),
  ...Object.entries(PIERS).flatMap(([on, xs]) => xs.map((pts): WallRow => ({ on, tex: WHITE, w: 12, closed: true, pts }))),
  ...LEVELS.flatMap(({ on, up, down }) => [...(up ? march(on, up[0], up[1]) : []), ...(down ? march(on, down[1], down[0]) : [])]),
  ...LEVELS.map(({ on }): WallRow => ({ on, tex: null, tint: '#d8d2c4', w: 30, pts: '-0.08,0 0.08,0' })),

  // стойла: круглая площадка, двенадцать стойл, у каждого дверь внутрь и ворота в небо
  wall(
    STABLES,
    circle(3.95),
    STALLS.map((a) => door(3.95, a + 15)),
    true,
  ),
  ...cross(3.95, 7.3, STALLS, STABLES),
  ...STALLS.map((a) => pane(STABLES, 7.75, [a + 15, 7], 'double')),

  // первый этаж
  ...BIG.map((g) => pane(FIRST, 7.65, g, 'glass')),
  pane(FIRST, 7.65, DOOR, 'double'),
  wall(FIRST, '-7,-2 2,-2', [[1.25, -2, D, 'wood']]),
  wall(FIRST, '-7,2 2,2', [
    [-3.5, 2, D, 'iron'],
    [-1.3, 2, D, 'wood'],
  ]),
  wall(FIRST, '-2.1,-2 -2.1,6.9', [[-2.1, 0, 1.7, 'double']]),
  wall(FIRST, '2,-7 2,7', [
    [2, -4.5, D, 'wood'],
    [2, 1.25, D, 'wood'],
  ]),

  // второй этаж: половина – большой зал, лестница в круглой выгородке с дверями на восток
  ...small(3.4).map((g) => pane(SECOND, 7.85, g, 'glass')),
  wall(SECOND, `${arc(1.4, 90, 270)} ${arc(2.25, 270, 450)}`, [[2.25, 0, 1.6, 'double']], true),
  wall(SECOND, `0,-7.7 ${arc(4, 270, 90)} 0,7.7`, [door(4, 261), door(4, 188.5), door(4, 171.5), door(4, 99)]),
  ...cross(4, 7.7, [135, 180, 225], SECOND),

  // третий этаж
  ...small(4.2).map((g) => pane(THIRD, 6.15, g, 'glass')),
  wall(
    THIRD,
    circle(2.1),
    SCREEN_AT.map((a) => door(2.1, a, 0.9)),
    true,
  ),
  ...cross(2.1, 6, [0, 90, 180, 270], THIRD),
  ...SCREEN_AT.map((a): WallRow => ({ on: THIRD, tex: null, tint: '#7b5a3c', w: 9, ft: 6, pts: `${at(3.3, a)} ${at(4.3, a)}` })),

  // вершина: низкий парапет, четыре прохода к зубцам
  ...[0, 90, 180, 270].map((a): WallRow => ({ on: SUMMIT, tex: WHITE, w: 22, ft: 3, see: true, pts: arc(6.2, a + 5, a + 85) })),
  ...spikes(0).map((pts): WallRow => ({ on: SUMMIT, tex: null, tint: '#5c574e', w: 7, ft: 0, see: true, pass: true, closed: true, pts })),

  // край скалы
  drawn(STABLES, EDGE, ROCK, 80, '#c0b5a6'),
  drawn(FIRST, EDGE, ROCK, 80, '#7f776c'),
  drawn(FIRST, CLIFF, ROCK, 100, '#c0b5a6'),
  { on: STABLES, tex: ROCK, w: 110, tint: '#8f8679', pts: CLIFF },
  // подъёмный мост: тоже стеной и после скал, поэтому лежит поверх обоих краёв
  drawn(FIRST, '-13.2,0 -7.6,0', 'D:paths/bridge_1a_path', 180),
  ...['-12.9,-1.1 -8.1,-0.95', '-12.9,1.1 -8.1,0.95'].map((pts) => drawn(FIRST, pts, 'B:paths/Chain_Small', 14)),
]

/** зубцы на четыре стороны света: grow раздвигает контур */
export function spikes(grow: number): Pts[] {
  const g = 0.45 + grow
  return [
    `6.1,${-g} 8.3,${-g} 9.2,0 8.3,${g} 6.1,${g}`,
    `${g},6.1 ${g},8.3 0,9.2 ${-g},8.3 ${-g},6.1`,
    `-6.1,${g} -8.3,${g} -9.2,0 -8.3,${-g} -6.1,${-g}`,
    `${-g},-6.1 ${-g},-8.3 0,-9.2 ${g},-8.3 ${g},-6.1`,
  ]
}

/** заливка кладки: рисуется поверх полов, которые под неё заходят */
export const masonry = (): RoomRow[] => Object.entries(PIERS).flatMap(([on, xs]) => xs.map((pts): RoomRow => ['Белый известняк', on, pts, FILL, 0.95]))
