/**
 * Стены Дома смерти. Клетки плана: (0, 0) – северо-западный угол дома на рисунке, x вправо, y вниз; фасад смотрит вниз.
 * Дом и оба яруса подземелья лежат ровно друг под другом: их сводят шахта винтовой лестницы и люк охотничьей комнаты.
 */
import { roofEdge, type Hole, type Pts, type WallRow } from '../plan'

export const ALTAR = 'altar'
export const CRYPT = 'crypt'
export const GROUND = 'ground'
export const SECOND = 'second'
export const THIRD = 'third'
export const ATTIC = 'attic'
export const HOUSE = [GROUND, SECOND, THIRD, ATTIC]

/** парадная лестница: дуга вокруг колодца; 0° – восток, по часовой стрелке */
const CENTER: [number, number] = [4.5, 5.5]
export const STAIR = 1.5
export const WELL = 0.72
export const polar = (r: number, deg: number): [number, number] =>
  [Math.cos, Math.sin].map((f, i) => Math.round((CENTER[i] + r * f((deg * Math.PI) / 180)) * 100) / 100) as [number, number]
export const arc = (r: number, from: number, to: number): Pts => {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / 9))
  return Array.from({ length: n + 1 }, (_, i) => polar(r, from + ((to - from) * i) / n).join(',')).join(' ')
}
export const ring = (from: number, to: number): Pts => `${arc(STAIR, from, to)} ${arc(WELL, to, from)}`

const outer = (on: string, pts: Pts, holes: Hole[] = [], closed = true): WallRow => ({ on, tex: 'I:walls/bricks1e', w: 22, closed, pts, holes })
const inner = (on: string, pts: Pts, holes: Hole[] = []): WallRow => ({ on, tex: 'I:walls/wallint2a', pts, holes })
const rail = (on: string, pts: Pts): WallRow => ({ on, tex: null, tint: '#4a2a22', w: 7, ft: 3, see: true, pts })
const glass = (y: number, ...xs: number[]): Hole[] => xs.map((x) => [x, y, 0.55, 'glass'])

/** шахта тайной лестницы и круглая стена парадной, одинаковые на трёх этажах; лифт спрятан в толще стены */
const core = (on: string): WallRow[] => [inner(on, '0,3 1,3 1,4 0,4'), inner(on, arc(STAIR, -90, 90))]

const HOUSE_WALLS: WallRow[] = [
  // первый этаж
  outer(GROUND, '0,0 6,0 6,11 0,11', [...glass(0, 0.5, 1.5, 2.5, 3.5), ...glass(11, 3.05, 5.05), [1.05, 11, 1.05, 'bars', true]]),
  ...core(GROUND),
  inner(GROUND, '4,0 4,4', [[4, 3.5, 0.7, 'wood']]),
  inner(GROUND, '4,1 6,1', [[4.55, 1, 0.7, 'wood']]),
  inner(GROUND, '4,4 6,4', [[5.72, 4, 0.36, 'wood']]),
  inner(GROUND, '2,4 2,3 4,3', [[3.55, 3, 0.7, 'wood']]),
  inner(GROUND, '3,3 3,4'),
  inner(GROUND, '1,4 3,4', [
    [1.55, 4, 0.7, 'wood'],
    [2.55, 4, 0.7, 'wood'],
  ]),
  inner(GROUND, '0,7 6,7', [
    [1.05, 7, 0.95, 'double'],
    [2.55, 7, 0.7, 'wood'],
  ]),
  inner(GROUND, '2,7 2,11'),
  inner(GROUND, '0,10 2,10', [[1.05, 10, 0.95, 'double']]),
  rail(GROUND, `${arc(WELL, 130, -84)} ${polar(STAIR, -84).join(',')}`),
  rail(GROUND, arc(STAIR, 90, 126)),

  // второй этаж
  outer(SECOND, '0,0 6,0 6,11 0,11', [...glass(0, 0.5, 1.5, 2.5, 3.5), ...glass(11, 1.05, 3.05, 5.05)]),
  ...core(SECOND),
  // тайная дверь за шкафом
  inner(SECOND, '4,0 4,4', [
    [4, 0.5, 0.7, 'wood'],
    [4, 3.5, 0.7, 'wood'],
  ]),
  inner(SECOND, '4,1 6,1'),
  inner(SECOND, '3,4 3,3 4,3'),
  inner(SECOND, '1,4 6,4', [
    [2.05, 4, 0.95, 'double'],
    [4.55, 4, 0.5, 'wood'],
    [5.72, 4, 0.36, 'wood'],
  ]),
  inner(SECOND, '0,7 6,7', [[2.05, 7, 0.95, 'double']]),
  rail(SECOND, arc(WELL, 0, 351)),
  rail(SECOND, `${polar(WELL, 5).join(',')} ${polar(STAIR, 5).join(',')}`),
  rail(SECOND, arc(STAIR, 90, 126)),

  // третий этаж: эркер спальни и два балкона
  outer(THIRD, '0,0 3,0 3,-0.4 4,-0.4 4,0 5,0 5,2 6,2 6,11 2,11 2,9 0,9', [
    ...glass(0, 0.5, 1.5),
    [3.5, -0.4, 0.6, 'glass'],
    [5.5, 2, 0.6, 'wood'],
    ...glass(11, 3.05, 5.05),
    [2, 10.05, 0.95, 'double'],
    [1.45, 9, 0.55, 'glass'],
  ]),
  ...core(THIRD),
  inner(THIRD, '1,3 4,3', [
    [2.05, 3, 0.95, 'double'],
    [3.55, 3, 0.7, 'wood'],
  ]),
  inner(THIRD, '3,3 3,4 6,4', [[5.72, 4, 0.36, 'wood']]),
  inner(THIRD, '4,3 4,4'),
  inner(THIRD, '1,4 2,4 2,9', [
    [1.55, 4, 0.7, 'wood'],
    [2, 6.5, 0.7, 'wood'],
    [2, 8.5, 0.7, 'wood'],
  ]),
  inner(THIRD, '0,6 2,6'),
  // тайные двери к чердачной лестнице: из холла и за зеркалом няни
  inner(THIRD, '0,7 6,7', [
    [2.5, 7, 0.7, 'wood'],
    [3.5, 7, 0.7, 'wood'],
  ]),
  inner(THIRD, '3,7 3,8 6,8', [[3.5, 8, 0.7, 'wood']]),
  rail(THIRD, arc(WELL, 0, 351)),
  rail(THIRD, `${polar(WELL, 106).join(',')} ${arc(STAIR, 106, 90)}`),
  rail(THIRD, arc(STAIR, -90, -122)),
  rail(THIRD, '5,0 6,0 6,2'),
  rail(THIRD, '0,9 0,11 2,11'),

  // чердак
  outer(ATTIC, '0,0 5,0 5,2.65 6,2.65 6,10 5,10 5,11 3,11 3,10.5 2.6,10.5 2.6,9.5 3,9.5 3,8.55 2,8.55 2,9 1,9 1,8.55 0,8.55', [
    ...glass(0, 0.5, 1.5, 3.5),
    [5.5, 2.65, 0.6, 'glass'],
    [4, 11, 0.9, 'glass'],
    [2.6, 10, 0.55, 'glass'],
    [1.5, 9, 0.55, 'glass'],
  ]),
  inner(ATTIC, '0,3 5,3 5,2.65', [
    [1.55, 3, 0.7, 'wood'],
    [3.55, 3, 0.7, 'iron'],
  ]),
  inner(ATTIC, '2,0 2,3'),
  inner(ATTIC, '1,3 1,4'),
  // тайная дверь к винтовой лестнице
  inner(ATTIC, '0,4 3,4 3,8.55', [
    [0.5, 4, 0.7, 'wood'],
    [1.55, 4, 0.7, 'wood'],
  ]),
  inner(ATTIC, '3,8.55 3,9.5'),
  inner(ATTIC, '3,7 5,7 5,5 6,5', [
    [3.55, 7, 0.7, 'wood'],
    [5.5, 5, 0.7, 'wood'],
  ]),
  inner(ATTIC, '4,7 4,8 6,8'),
]

/** верх подземелья одним контуром: берег скалы снаружи, острова между ходами внутри */
export const APSE: Pts = '7,14 7.55,14.25 7.9,14.8 8,15.5 7.9,16.2 7.55,16.75 7,17'
const CRYPT_EDGE: Pts[] = [
  `-3,0 0,0 0,1 3,1 3,2 4,2 4,1 7,1 7,2 5,2 5,3 7,3 7,4 4,4 4,3 3,3 3,6 4,6 4,5 7,5 7,6 5,6 5,7 7,7 7,8 5,8 5,9 6,9 6,13 7,13 ${APSE}
    7,18 6,18 6,19 1,19 1,18 0,18 0,20 -3,20 -3,19 -4,19 -4,18 -3,18 -3,17 -2,17 -2,16 -1,16 -1,17 1,17 1,13 -1,13 -1,15 -3,15 -3,12 -2,12
    -2,9 -5,9 -5,11 -9,11 -9,8 -10,8 -10,6 -9,6 -9,3 -5,3 -5,2 -3,2`,
  '0,2 2,2 2,3 0,3',
  '0,4 2,4 2,5 0,5',
  '-1,6 1,6 1,7 -1,7',
  '-4,7 -1,7 -1,8 -4,8',
  '3,7 4,7 4,8 3,8',
  '-1,9 0,9 0,10 1,10 1,12 -1,12',
  '3,11 5,11 5,13 4,13 4,12 3,12',
  '2,13 3,13 3,14 4,14 4,15 2,15',
]
/** простенки между соседними комнатами */
const CRYPT_THIN: Pts[] = [
  '-8,5 -7,5 -7,3',
  '-6,5 -5,5 -5,3',
  '-9,6 -8,6 -8,7',
  '-9,8 -8,8',
  '-8,9 -7,9 -7,11',
  '-6,9 -5,9',
  '-4,7 -4,3 -3,3',
  '-4,5 -3,5 -3,4',
  '-3,7 -3,6 -2,6',
  '-1,4 -1,3 0,3',
  '-1,6 -1,5 0,5',
  '0,3 0,4',
  '2,5 2,6',
  '-1,8 2,8 2,7',
  '4,8 5,8',
  '1,8 1,9',
  '5,11 5,10 6,10',
  '1,11 2,11',
  '2,12 3,12',
  '1,16 3,16',
  '4,15 4,18',
  '4,18 5,18',
  '-2,12 -2,14',
]
const STONE = 'I:walls/stones1c'
const rock = (on: string, pts: Pts, closed = false): WallRow => ({ on, tex: STONE, w: closed ? 18 : 14, closed, pts })
const door = (on: string, pts: Pts, x: number, y: number, len: number, style: Hole[3], open = false): WallRow => ({
  on,
  tex: STONE,
  w: 14,
  pts,
  holes: [[x, y, len, style, open]],
})
/** тонкая глина: взгляд держит, а вурдалаки проходят насквозь */
const crack = (pts: Pts): WallRow => ({ on: CRYPT, tex: STONE, w: 14, pts, pass: true })

/** нижний ярус: реликварий с тринадцатью нишами; обход по часовой стрелке от северо-западного угла */
const TOP: Pts = `-1,8 -0.75,8 -0.75,7.65 -0.25,7.65 -0.25,8 0.25,8 0.25,7.65 0.75,7.65 0.75,8 1.25,8 1.25,7.65 1.75,7.65 1.75,8 2.25,8 2.25,7.65 2.75,7.65
  2.75,8 3.25,8 3.25,7.65 3.75,7.65 3.75,8 4,8`
const RIGHT: Pts = '4,8.25 4.35,8.25 4.35,8.75 4,8.75 4,9.25 4.35,9.25 4.35,9.75 4,9.75 4,10.25 4.35,10.25 4.35,10.75 4,10.75'
const LOW_EAST: Pts = '4,11 3.75,11 3.75,11.35 3.25,11.35 3.25,11 3,11'
const LOW_MID: Pts = '2,11 1.75,11 1.75,11.35 1.25,11.35 1.25,11 1,11'
const LOW_WEST: Pts = '0,11 -0.25,11 -0.25,11.35 -0.75,11.35 -0.75,11 -1,11'
const LEFT: Pts = '-1,10.75 -1.35,10.75 -1.35,10.25 -1,10.25 -1,9.75 -1.35,9.75 -1.35,9.25 -1,9.25 -1,9'
export const RELIQUARY: Pts = `${TOP} ${RIGHT} ${LOW_EAST} ${LOW_MID} ${LOW_WEST} ${LEFT}`

/** зал 40 на 40 футов: сухой уступ, чаша с водой, восьмиугольный помост */
export const LAIR: Pts = '2.1,21 1.9,21.6 1.95,22.4 2.3,23 3,23.3 3.6,23.1 4,22.5 4.05,21.7 3.9,21'
export const POOL: Pts = '2,13 4,13 4,14 7,14 7,20 4,20 4,21 2,21 2,20 1,20 1,14 2,14'
export const dais = (r: number): Pts =>
  Array.from({ length: 8 }, (_, i) =>
    [4 + r * Math.cos((i * Math.PI) / 4), 17 + r * Math.sin((i * Math.PI) / 4)].map((v) => Math.round(v * 100) / 100).join(','),
  ).join(' ')
/** край уступа и помоста: виден всем, забраться можно */
const ledge = (pts: Pts, closed = true): WallRow => ({ on: ALTAR, tex: null, tint: '#3b3732', w: 6, ft: 3, see: true, pass: true, closed, pts })

const DUNGEON: WallRow[] = [
  ...CRYPT_EDGE.map((pts) => rock(CRYPT, pts, true)),
  ...CRYPT_THIN.map((pts) => rock(CRYPT, pts)),
  // плиты склепов: у Уолтера сдвинута
  door(CRYPT, '5,1 5,2', 5, 1.5, 0.75, 'iron'),
  door(CRYPT, '5,3 5,4', 5, 3.5, 0.75, 'gap'),
  door(CRYPT, '5,5 5,6', 5, 5.5, 0.75, 'iron'),
  door(CRYPT, '5,7 5,8', 5, 7.5, 0.75, 'iron'),
  door(CRYPT, '1,5 1,6', 1, 5.5, 0.75, 'iron'),
  door(CRYPT, '1,7 1,8', 1, 7.5, 0.75, 'iron'),
  door(CRYPT, '4,18 4,19', 4, 18.5, 0.75, 'wood'),
  door(CRYPT, '5,13 6,13', 5.5, 13, 0.75, 'wood'),
  crack('-2,17 -1,17'),
  crack('-3,18 -3,19'),

  rock(
    ALTAR,
    `3,13 ${LOW_EAST.split(' ').reverse().join(' ')} ${RIGHT.split(' ').reverse().join(' ')} ${TOP.split(/\s+/).reverse().join(' ')} -3,8 -3,20 0,20`,
  ),
  rock(ALTAR, `-2,12 0,12 ${LOW_WEST} ${LEFT} -2,9`, true),
  rock(ALTAR, `2,13 ${LOW_MID} 1,13`),
  rock(ALTAR, '-3,13 -2,13 -2,12'),
  rock(ALTAR, '-1,13 0,13'),
  // камеры тюрьмы
  ...['-3,14 -2,14', '-1,14 0,14', '-3,15 -2,15 -2,16', '0,15 -1,15 -1,16', '-2,17 -2,18 -3,18', '-1,17 -1,18 0,18', '-3,19 -2,19', '-1,19 0,19'].map((pts) =>
    rock(ALTAR, pts),
  ),
  {
    on: ALTAR,
    tex: 'I:walls/bricks1e',
    w: 18,
    closed: true,
    pts: '0,13 8,13 8,21 0,21',
    holes: [
      [2.5, 13, 0.9, 'bars'],
      [0, 16.5, 0.75, 'wood'],
      [3, 21, 1.8, 'gap'],
    ],
  },
  rock(ALTAR, LAIR),
  ledge(POOL),
  ...[1.6, 1.3, 1].map((r) => ledge(dais(r))),
]

/** двор и соседние дома видны со всех этажей; крыши пустых домов рядом глухие */
export const NEIGHBOURS: Pts[] = [
  '-11,0 -5,0 -5,10 -11,10',
  '8.7,1 10,1 10,11 8.7,11',
  '-11,20 -5,20 -5,24 -11,24',
  '-2,20.3 5,20.3 5,24 -2,24',
  '7.5,19.7 10,19.7 10,24 7.5,24',
]
/** крыши самого дома вокруг чердака */
export const EAVES: Pts[] = ['5,2 6,2 6,2.65 5,2.65', '0,8.55 1,8.55 1,9 0,9', '2,8.55 3,8.55 3,9.5 2.6,9.5 2.6,10.5 3,10.5 3,11 2,11', '5,10 6,10 6,11 5,11']

export const WALLS: WallRow[] = [
  ...EAVES.map((pts) => roofEdge(ATTIC, pts)),
  ...HOUSE_WALLS,
  rail(ATTIC, '5,0 6,0 6,2'),
  rail(ATTIC, '0,9 0,11 2,11'),
  ...HOUSE.flatMap((on) => NEIGHBOURS.map((pts) => outer(on, pts))),
  ...DUNGEON,
]
