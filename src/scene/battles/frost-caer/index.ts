/**
 * Замок Каэр-Диневал («Иней Морозной Девы», акт 2): четыре башни, цитадель, сторожка над воротами и цистерна под ними.
 * Клетка плана книги — 10 футов, здесь 5. Замок почти симметричен, ось x = 22; цистерна стоит под люком северо-западной башни.
 */
import sheets from '../../../tools/quests/official/frost.sheets.json'
import { roofEdge, type BattlePlan, type Fighter, type Pts, type RoomRow, type WallRow } from '../plan'
import { arc, CISTERN, CISTERN_EAST, east, flight, inCistern, polar, R, TOWERS, type Tower } from './place'
import { CISTERN_ITEMS, GROUND_ITEMS, UPPER_ITEMS } from './furniture'

const DEEP = 'cistern'
const GROUND = 'ground'
const UPPER = 'upper'

type Holes = WallRow['holes']
const stone = (on: string, pts: Pts, w: number, more: Partial<WallRow> = {}): WallRow => ({ on, tex: 'I:walls/stones1b', w, pts, ...more })
const inner = (on: string, pts: Pts, holes?: Holes): WallRow => ({ on, tex: 'I:walls/stones1b', w: 22, pts, holes })
/** парапет: не перейти, но поверх видно */
const parapet = (pts: Pts): WallRow => stone(UPPER, pts, 20, { ft: 4, see: true })
const rail = (on: string, pts: Pts): WallRow => ({ on, tex: null, tint: '#3f444c', w: 9, ft: 3, see: true, pts })
const line = (on: string, pts: Pts, tint = '#333a44', w = 4): WallRow => ({ on, tex: null, tint, w, ft: 0, see: true, pass: true, pts })
/** ступени: n + 1 линий от кромки a к кромке b */
const steps = (on: string, a: Pts, b: Pts, n: number): WallRow[] => {
  const [p, q, r, s] = `${a} ${b}`.split(' ').map((t) => t.split(',').map(Number))
  const mix = (u: number[], v: number[], k: number) => u.map((c, i) => (c + (v[i] - c) * k).toFixed(2)).join()
  return Array.from({ length: n + 1 }, (_, i) => line(on, `${mix(p, r, i / n)} ${mix(q, s, i / n)}`))
}
/** каменная стена зеркальна: запад записан, восток отражён */
const both = (pts: Pts): Pts[] => [pts, east(pts)]

const KEEP = '13,2.3 31,2.3 31,11.55 13,11.55'
const KENNEL = '24.9,11.9 29.9,11.9 29.9,14.9 24.9,14.9'
const KENNEL_ROOF = '24.5,11.9 30.3,11.9 30.3,15.3 24.5,15.3'
/** стена между башнями: внутренняя кромка с площадкой лестницы и наружная */
const CURTAIN_OUT = '6.75,11.5 8.95,17.6'
const CURTAIN_IN = '8.85,11.1 9.25,13.05 10.8,17.35'
const CURTAIN = '6.75,11.5 8.85,11.1 9.25,13.05 10.8,17.35 8.95,17.6'
/** лестница со двора: площадка наверху у северного конца, марш вниз на юг */
const LANDING = '9.25,13.05 10.85,12.45 11.2,13.35 9.6,13.95'
const FLIGHT = '9.6,13.95 11.2,13.35 12.05,15.6 10.45,16.2'
const LATRINE = '8.95,11.6 10.35,11.2 10.85,12.45 9.25,13.05'
const GATE = '20,20.1 24,20.1 24,24.3 20,24.3'
const GATE_WEST = '15.68,21.5 16.3,21.3 16.9,20.1 20,20.1 20,24.3 15.1,24.3'
const GATE_NORTH = '15.68,21.5 16.3,21.3 16.9,20.1 27.1,20.1 27.7,21.3 28.32,21.5'
const YARD = '10,7 34,7 36.5,11.5 33.4,17 28.5,21.2 15.5,21.2 10.6,17 7.5,11.5'
/** открытый двор без цитадели и псарни: что видно со стен */
const YARD_SEEN = '8.7,12 10.9,10.4 12.6,8 12.6,12 24.4,12 24.4,15.4 30.4,15.4 30.4,12 31.4,12 31.4,8 33.1,10.4 35.3,12 33.4,17 28,20 16,20 10.6,17'

/** винтовая вдоль стены: на первом этаже вся, на втором только верх */
const spiral = (t: Tower): WallRow[] => {
  const n = 9
  return [GROUND, UPPER].flatMap((on) =>
    Array.from({ length: n + 1 }, (_, i) => t.from + ((t.to - t.from) * i) / n)
      .slice(on === UPPER ? 4 : 0)
      .map((a) => line(on, `${polar(t, 3, a)} ${polar(t, 4.3, a)}`, '#2b1a10', 5)),
  )
}
const T = Object.values(TOWERS)
/** кольцо башни с дверями; двери и бойницы заданы углами */
const ring = (on: string, t: Tower, holes: [angle: number, len: number, style: 'wood' | 'iron' | 'glass'][]): WallRow =>
  stone(on, arc(t, R, 0, 353), 50, {
    closed: true,
    holes: holes.map(([a, len, style]) => {
      const [x, y] = polar(t, R, a).split(',').map(Number)
      return [x, y, len, style]
    }),
  })

const WALLS: WallRow[] = [
  roofEdge(UPPER, KENNEL_ROOF),

  // цистерна
  stone(DEEP, CISTERN, 30),
  stone(DEEP, CISTERN_EAST, 30),
  // плита голубого мрамора: её поднимает рычаг
  stone(DEEP, inCistern('22.5,5.9 22.5,10.1'), 34, { holes: [[...(inCistern('22.5,8').split(',').map(Number) as [number, number]), 2, 'iron']] }),
  ...steps(DEEP, `${inCistern('4.6,7')} ${inCistern('4.6,9')}`, `${inCistern('5.8,7')} ${inCistern('5.8,9')}`, 4),
  line(DEEP, inCistern('8.6,5.9 10.4,5.9')),
  line(DEEP, inCistern('15.6,10.1 17.4,10.1')),
  line(DEEP, inCistern('25.6,5.9 27.4,5.9')),

  // чёрные цепи вокруг столба льда в храме
  ...[
    '15.88,13.8 16.2,13.88 16.5,13.88 16.8,13.82 17.05,13.72',
    '15.84,14.16 16.15,14.26 16.5,14.28 16.85,14.22 17.14,14.12',
    '15.92,14.54 16.2,14.62 16.5,14.63 16.8,14.58 17.1,14.48',
  ].map((p) => ({
    ...line(DEEP, inCistern(p)),
    tex: 'D:paths/chain_1a',
    tint: undefined,
    w: 11,
  })),

  // первый этаж: лестницы
  ...T.flatMap(spiral),
  ...[FLIGHT, east(FLIGHT)].flatMap((f) => {
    const [a, b, c, d] = f.split(' ')
    return [GROUND, UPPER].flatMap((on) => steps(on, `${a} ${b}`, `${d} ${c}`, 7))
  }),
  ...[GROUND, UPPER].flatMap((on) => [
    ...steps(on, '20.4,6 23.6,6', '20.4,4 23.6,4', 6),
    ...steps(on, '18.4,4 20.4,4', '18.4,6 20.4,6', 6),
    ...steps(on, '23.6,4 25.6,4', '23.6,6 25.6,6', 6),
  ]),
  // боковые марши поднимаются над залом: снизу под них не войти
  rail(GROUND, '20.4,4 20.4,6 18.2,6'),
  rail(GROUND, '23.6,4 23.6,6 25.8,6'),

  // сквозная толща стен
  ...both(CURTAIN_OUT).map((p) => stone(GROUND, p, 28)),
  ...both(CURTAIN_IN).map((p) => stone(GROUND, p, 28)),
  ...both(GATE_WEST).map((p) => stone(GROUND, p, 34)),
  ...both('11,4.7 13,4.7').flatMap((p) => [GROUND, UPPER].map((on) => stone(on, p, 28))),
  ...both('11.4,7 13,7').flatMap((p) => [GROUND, UPPER].map((on) => stone(on, p, 28))),
  // площадка дворовой лестницы стоит на своде
  ...both('9.25,13.05 10.85,12.45 11.2,13.35').map((p) => stone(GROUND, p, 14)),
  { on: GROUND, tex: 'I:walls/wallint2a', pts: '8.95,11.6 10.35,11.2 10.85,12.45', holes: [[10.6, 11.85, 0.9, 'wood']] },

  // ворота: створки, решётка, решётка, створки
  ...(
    [
      [20.35, 'double'],
      [21.15, 'bars'],
      [23.25, 'bars'],
      [24.05, 'double'],
    ] as const
  ).map(([y, style]) => stone(GROUND, `20,${y} 24,${y}`, 20, { holes: [[22, y, 3.5, style]] })),

  // цитадель внизу
  inner(GROUND, '18.2,2.3 18.2,11.55', [[18.2, 9.4, 1.4, 'wood']]),
  inner(GROUND, '25.8,2.3 25.8,11.55', [
    [25.8, 6.45, 1.05, 'wood'],
    [25.8, 9.4, 1.4, 'wood'],
  ]),
  inner(GROUND, '13,7.1 18.2,7.1', [[15.7, 7.1, 1.4, 'wood']]),
  inner(GROUND, '25.8,7.1 31,7.1'),
  stone(GROUND, KEEP, 42, {
    closed: true,
    holes: [
      [22, 11.55, 2.2, 'double'],
      [13, 5.85, 1.3, 'iron'],
      [19.4, 11.55, 0.5, 'glass'],
      [24.6, 11.55, 0.5, 'glass'],
    ],
  }),
  { on: GROUND, tex: 'I:walls/wallint2a', w: 22, ft: 10, pts: '24.9,11.9 24.9,14.9 29.9,14.9 29.9,11.9', holes: [[27.1, 14.9, 2, 'double']] },

  // башни внизу
  ring(GROUND, TOWERS.nw, [
    [38.4, 1.4, 'wood'],
    [-13, 1.3, 'iron'],
  ]),
  ring(GROUND, TOWERS.ne, [[141.6, 1.4, 'wood']]),
  ring(GROUND, TOWERS.sw, [[-58.8, 1.4, 'wood']]),
  ring(GROUND, TOWERS.se, [[238.8, 1.4, 'wood']]),

  // второй этаж цитадели
  rail(UPPER, '20.4,4 20.4,11.4'),
  rail(UPPER, '23.6,4 23.6,11.4'),
  inner(UPPER, '18.2,2.3 18.2,11.55', [[18.2, 7.2, 1.4, 'wood']]),
  inner(UPPER, '25.8,2.3 25.8,11.55', [[25.8, 9.4, 1.4, 'wood']]),
  inner(UPPER, '13,6.2 18.2,6.2', [[14.9, 6.2, 1.4, 'wood']]),
  inner(UPPER, '13,8.2 18.2,8.2', [[14.9, 8.2, 1.4, 'wood']]),
  inner(UPPER, '25.8,6.8 31,6.8', [[28.4, 6.8, 1.4, 'wood']]),
  stone(UPPER, KEEP, 42, {
    closed: true,
    holes: [
      [14.7, 11.55, 0.8, 'glass'],
      [16.8, 11.55, 0.8, 'glass'],
      [19.3, 11.55, 0.5, 'glass'],
      [24.7, 11.55, 0.5, 'glass'],
      [27.3, 11.55, 0.8, 'glass'],
      [29.3, 11.55, 0.8, 'glass'],
    ],
  }),
  // решётки на окнах спикера
  ...[27.3, 29.3].flatMap((x) => [-0.25, 0, 0.25].map((d) => line(UPPER, `${x + d},11.2 ${x + d},11.9`, '#15181d', 5))),

  // ход по стенам
  ...both(CURTAIN_OUT).map(parapet),
  ...both('8.85,11.1 9.25,13.05 10.85,12.45 11.2,13.35').map(parapet),
  ...both('9.6,13.95 10.8,17.35').map(parapet),
  ...both('11.2,13.35 12.05,15.6').map((p) => rail(UPPER, p)),

  // сторожка и оружейная
  inner(UPPER, '19,20.1 19,22.3 15.7,22.3', [[17.9, 22.3, 1.2, 'wood']]),
  stone(UPPER, GATE_NORTH, 34),
  stone(UPPER, '15.1,24.3 28.9,24.3', 34, { holes: [20.4, 21.2, 22, 22.8, 23.6].map((x) => [x, 24.3, 0.5, 'glass']) }),

  // башни наверху: бойницы наружу, двери на стены и в сторожку
  ring(UPPER, TOWERS.nw, [
    [78, 1.4, 'wood'],
    [180, 0.6, 'glass'],
    [270, 0.6, 'glass'],
  ]),
  ring(UPPER, TOWERS.ne, [
    [102, 1.4, 'wood'],
    [-3, 0.6, 'glass'],
    [270, 0.6, 'glass'],
  ]),
  ring(UPPER, TOWERS.sw, [
    [255, 1.4, 'wood'],
    [15, 1.4, 'wood'],
    [172, 0.6, 'glass'],
    [90, 0.6, 'glass'],
  ]),
  ring(UPPER, TOWERS.se, [
    [285, 1.4, 'wood'],
    [165, 1.4, 'wood'],
    [10, 0.6, 'glass'],
    [90, 0.6, 'glass'],
  ]),
]

const F = {
  snow: 'S:terrain/ch_snow_base',
  yard: 'S:terrain/ch_snow_stonepath',
  path: 'I:patterns/normal/cobbles_1c',
  flags: 'I:patterns/normal/stone_tiles_1b',
  slab: 'I:patterns/normal/stone_tiles_1e',
  planks: 'I:patterns/normal/wood_1b',
  dark: 'I:patterns/normal/wood_1c',
  parquet: 'I:patterns/normal/wood_5a',
  kitchen: 'I:patterns/normal/tiled_1c',
  mass: 'I:patterns/normal/stones_1c',
  burnt: 'I:patterns/normal/bricks_1e',
  water: 'A:terrain/ch_bluewater_dark',
  ice: 'W:terrain/ice_texture',
  mold: 'S:terrain/ch_dirtdark_detail',
  marble: 'I:patterns/normal/tiles_2a',
}

const open = (name: string, on: string, pts: Pts, floor: string): RoomRow => [name, on, pts, floor, 1, false]
const box = (x0: number, y0: number, x1: number, y1: number): Pts => `${x0},${y0} ${x1},${y0} ${x1},${y1} ${x0},${y1}`
const deep = (name: string, pts: Pts, floor: string, light: number): RoomRow => [name, DEEP, inCistern(pts), floor, light]
/** дорога с неровным краем: снег раскидали лопатами */
const road = (y0: number, y1: number, mid: number, half: number): Pts => {
  const n = Math.round((y1 - y0) * 5)
  const side = (d: number) =>
    Array.from(
      { length: n + 1 },
      (_, i) => `${(mid + d * (half + 0.18 * Math.sin(i * 0.36 + d) + 0.12 * Math.sin(i * 0.92 + d))).toFixed(2)},${y0 + (i * (y1 - y0)) / n}`,
    )
  return [...side(-1), ...side(1).reverse()].join(' ')
}

const outside = (on: string): RoomRow[] => [
  open('Снег', on, '-3,-4 47,-4 47,33 -3,33', F.snow),
  open('Дорога из города', on, road(24.3, 33, 22, 1.6), F.path),
  open(on === GROUND ? 'Заснеженный двор' : 'Двор внизу', on, YARD, F.yard),
  open(on === GROUND ? 'Заснеженный двор' : 'Двор внизу', on, road(11.8, 20.1, 22, 1.3), F.path),
]
const mass = (pts: Pts, on = GROUND): RoomRow => ['Толща стены', on, pts, F.mass, 0.35]

const ROOMS: RoomRow[] = [
  deep('Под замком', '0,6.9 5.2,6.9 5.2,9.1 0,9.1', F.flags, 0.35),
  deep('Ход', '2.6,5.2 4.4,5.2 4.4,6.9 2.6,6.9', F.flags, 0.25),
  deep('Холодная комната', '1.8,1.8 5.2,1.8 5.2,5.2 1.8,5.2', F.flags, 0.45),
  deep('Западная цистерна', '5.2,5.9 22.5,5.9 22.5,10.1 5.2,10.1', F.water, 0.6),
  deep('Ход', '8.6,4.2 10.4,4.2 10.4,5.9 8.6,5.9', F.flags, 0.25),
  deep('Хранилище', '7.8,0.8 11.2,0.8 11.2,4.2 7.8,4.2', F.flags, 0.45),
  deep('Ход', '15.6,10.1 17.4,10.1 17.4,11.8 15.6,11.8', F.flags, 0.25),
  deep('Храм Левистуса', '14.8,11.8 18.2,11.8 18.2,15.2 14.8,15.2', F.ice, 0.7),
  deep('Коричневая плесень', '15.5,15.2 15.6,14.4 16,14.1 16.6,14.2 17.1,14 17.5,14.5 17.6,15.2', F.mold, 0.7),
  deep('Ход', '13.2,12.6 14.8,12.6 14.8,14.4 13.2,14.4', F.flags, 0.25),
  deep('Ход', '18.2,12.6 19.8,12.6 19.8,14.4 18.2,14.4', F.flags, 0.25),
  deep('Комната Алчности', '9.8,11.8 13.2,11.8 13.2,15.2 9.8,15.2', F.flags, 0.45),
  deep('Комната с рычагом', '19.8,11.8 23.2,11.8 23.2,15.2 19.8,15.2', F.flags, 0.45),
  deep('Восточная цистерна', '22.5,5.9 31,5.9 31,10.1 22.5,10.1', F.water, 0.6),
  deep('Плита голубого мрамора', '22,7 23,7 23,9 22,9', F.ice, 0.6),
  deep('Ход', '25.6,4.2 27.4,4.2 27.4,5.9 25.6,5.9', F.flags, 0.25),
  deep('Темница слуг', '24.8,0.8 28.2,0.8 28.2,4.2 24.8,4.2', F.flags, 0.45),

  ...outside(GROUND),
  ...both(CURTAIN).map((p) => mass(p)),
  ...both(GATE_WEST).map((p) => mass(p)),
  mass(east('10.9,4.7 13,4.7 13,7 11,7')),
  ['Потайной ход', GROUND, '10.9,4.7 13,4.7 13,7 11,7', F.flags, 0.25],
  ['Уборная', GROUND, LATRINE, F.planks, 0.4],
  ...both(FLIGHT).map((p) => open('Обледеневшая лестница', GROUND, p, F.flags)),
  ...both(LANDING).map((p) => open('Обледеневшая лестница', GROUND, p, F.flags)),
  ['Главные ворота', GROUND, GATE, F.path, 0.5],
  ['Псарня и сани', GROUND, KENNEL, F.planks, 0.7],
  ...T.map((t): RoomRow => [t.name, GROUND, arc(t, R, 0, 353), F.slab, 0.35]),
  ['Кабинет спикера', GROUND, box(13, 2.3, 18.2, 7.1), F.parquet, 0.35],
  ['Гостиная спикера', GROUND, box(13, 7.1, 18.2, 11.55), F.parquet, 0.35],
  ['Большой зал', GROUND, box(18.2, 2.3, 25.8, 11.55), F.slab, 0.4],
  ['Кухня', GROUND, box(25.8, 2.3, 31, 7.1), F.kitchen, 0.35],
  ['Покои прислуги', GROUND, box(25.8, 7.1, 31, 11.55), F.planks, 0.35],

  ...outside(UPPER),
  open('Крыша псарни', UPPER, KENNEL_ROOF, 'D:patterns/normal/roof_blue'),
  ...both(CURTAIN).map((p) => open('Ход по стене', UPPER, p, F.slab)),
  ...both(LANDING).map((p) => open('Площадка лестницы', UPPER, p, F.slab)),
  ...both(FLIGHT).map((p) => open('Обледеневшая лестница', UPPER, p, F.flags)),
  mass('10.9,4.7 13,4.7 13,7 11,7', UPPER),
  mass(east('10.9,4.7 13,4.7 13,7 11,7'), UPPER),
  ['Сторожка', UPPER, `${GATE_NORTH} 28.9,24.3 15.1,24.3`, F.slab, 0.4],
  ['Оружейная', UPPER, '15.68,21.5 16.3,21.3 16.9,20.1 19,20.1 19,22.3 15.7,22.3', F.slab, 0.4],
  ...T.map((t): RoomRow => [`${t.name}, верх`, UPPER, arc(t, R, 0, 353), F.planks, 0.6]),
  ['Большой зал внизу', UPPER, box(18.2, 2.3, 25.8, 11.55), F.slab, 0.32],
  ['Западный балкон', UPPER, box(18.2, 6, 20.4, 11.55), F.dark, 0.45],
  ['Восточный балкон', UPPER, box(23.6, 6, 25.8, 11.55), F.dark, 0.45],
  ['Комната прорицательницы', UPPER, box(13, 2.3, 18.2, 6.2), F.planks, 0.35],
  ['Коридор', UPPER, box(13, 6.2, 18.2, 8.2), F.dark, 0.35],
  ['Спальня Кадрота', UPPER, box(13, 8.2, 18.2, 11.55), F.planks, 0.35],
  ['Старая библиотека', UPPER, box(25.8, 2.3, 31, 6.8), F.burnt, 0.3],
  ['Спальня спикера', UPPER, box(25.8, 6.8, 31, 11.55), F.parquet, 0.4],
]

const cultists = (t: Tower, n: number): Fighter[] =>
  (
    [
      [3.2, t.beds[3]],
      [1.7, t.beds[1]],
      [1.7, t.beds[4]],
    ] as const
  ).map(([r, a], i): Fighter => {
    const [x, y] = polar(t, r, a).split(',').map(Number)
    return [`Культист ${n * 3 + i + 1}`, x, y, 'enemies', { on: GROUND, sheet: 'Культист' }]
  })
const down = (label: string, u: number, v: number, side: Fighter[3], sheet: string): Fighter => {
  const [x, y] = inCistern(`${u},${v}`).split(',').map(Number)
  return [label, x, y, side, { on: DEEP, sheet }]
}

const FIGHTERS: Fighter[] = [
  ['Воин', 21.5, 29, 'party', { on: GROUND }],
  ['Плут', 22.5, 29, 'party', { on: GROUND }],
  ['Жрица', 21.5, 30.2, 'party', { on: GROUND }],
  ['Волшебник', 22.5, 30.2, 'party', { on: GROUND }],
  ...T.flatMap(cultists),
  ['Туб', 16.6, 8.2, 'enemies', { on: GROUND, sheet: 'Культист' }],
  ['Кадрот', 16.4, 4.2, 'enemies', { on: GROUND, sheet: 'Фанатик культа' }],
  ['Мере', 19.4, 8.6, 'neutral', { on: GROUND, sheet: 'Обыватель' }],
  ['Кароу, повар', 28.8, 4.6, 'neutral', { on: GROUND, sheet: 'Обыватель' }],
  ['Алассар', 28.5, 13.5, 'neutral', { on: GROUND, sheet: 'Обыватель' }],
  ...(
    [
      [25.7, 12.7],
      [26.7, 12.7],
      [27.7, 12.7],
      [28.9, 12.6],
      [27.7, 14.2],
      [29.1, 14.4],
    ] as const
  ).map(([x, y], i): Fighter => [`Собака ${i + 1}`, x, y, 'neutral', { on: GROUND, sheet: 'Волк' }]),
  ['Фел Супарра', 24.8, 23.1, 'enemies', { on: UPPER, sheet: 'Фанатик культа' }],
  ['Хуарвар', 25.7, 21.4, 'enemies', { on: UPPER, sheet: 'Фанатик культа' }],
  ['Хетил', 15.4, 4.9, 'neutral', { on: UPPER, sheet: 'Щитовой дварф обыватель' }],
  ['Яджат', 26.8, 8.2, 'enemies', { on: UPPER, sheet: 'Культист' }],
  ['Краннок Сивер', 26.5, 10.8, 'neutral', { on: UPPER, sheet: 'Обыватель' }],
  down('Алчность', 11.4, 12.6, 'neutral', 'Алчность'),
  down('Лантис', 25.5, 1.6, 'neutral', 'Обыватель'),
  down('Элпрект', 26.5, 1.5, 'neutral', 'Обыватель'),
  down('Милбара', 27.5, 1.6, 'neutral', 'Обыватель'),
  down('Тэм', 25.5, 2.9, 'neutral', 'Обыватель'),
  down('Дассир', 27.5, 2.9, 'neutral', 'Обыватель'),
]

const cut = (...p: string[]): Pts => p.join(' ')

const plan: BattlePlan = {
  title: 'Замок Каэр-Диневал',
  scene: { campaign: 'frost', act: 2 },
  cols: 50,
  rows: 37,
  offset: [3, 4],
  levels: [
    { id: DEEP, name: 'Цистерна', bottom_ft: -12, top_ft: 0 },
    { id: GROUND, name: 'Первый', bottom_ft: 0, top_ft: 10 },
    { id: UPPER, name: 'Второй', bottom_ft: 10, top_ft: 25 },
  ],
  darkness: 0.35,
  ground: ['W:terrain/ch_stone_detail', '#5d6675'],
  seed: 1489,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [DEEP]: CISTERN_ITEMS, [GROUND]: GROUND_ITEMS, [UPPER]: UPPER_ITEMS },
  fighters: FIGHTERS,
  sheets,
  stairs: [
    ...T.flatMap((t): BattlePlan['stairs'] => [
      ['Наверх башни', flight(t, 0.7, 1), GROUND, UPPER],
      ['Вниз, к казарме', flight(t, 0.4, 0.68), UPPER, GROUND],
    ]),
    ['Люк в цистерну', box(8.2, 4.3, 9.2, 5.3), GROUND, DEEP],
    ['Наверх, в башню', box(8.2, 4.3, 9.2, 5.3), DEEP, GROUND],
    ['На западный балкон', box(18.4, 5.2, 20.4, 6), GROUND, UPPER],
    ['Вниз, в зал', box(18.4, 4.1, 20.4, 5.1), UPPER, GROUND],
    ['На восточный балкон', box(23.6, 5.2, 25.6, 6), GROUND, UPPER],
    ['Вниз, в зал', box(23.6, 4.1, 25.6, 5.1), UPPER, GROUND],
    // дворовые лестницы: наверх у площадки, вниз ниже по маршу
    ['Наверх, на стену', cut('9.6,13.95', '11.2,13.35', '11.48,14.1', '9.88,14.7'), GROUND, UPPER],
    ['Вниз, во двор', cut('9.92,14.8', '11.52,14.2', '11.8,14.95', '10.2,15.55'), UPPER, GROUND],
    ['Наверх, на стену', east(cut('9.6,13.95', '11.2,13.35', '11.48,14.1', '9.88,14.7')), GROUND, UPPER],
    ['Вниз, во двор', east(cut('9.92,14.8', '11.52,14.2', '11.8,14.95', '10.2,15.55')), UPPER, GROUND],
  ],
  exits: [
    { on: GROUND, at: '22,32.3', label: 'В город', dir: 180 },
    { on: GROUND, at: '12,5.85', label: 'Потайной ход', dir: 90, secret: true },
    { on: UPPER, at: '22,23.5', label: 'Дыры-убийцы', dir: 180, secret: true },
    { on: DEEP, at: inCistern('21.4,8'), label: 'Рычаг в C22', dir: 180, secret: true },
  ],
  open: [
    { lower: GROUND, upper: UPPER, hole: box(20.4, 4, 23.6, 11.4), gallery: box(18.4, 6, 20.4, 11.4) },
    { lower: GROUND, upper: UPPER, hole: box(20.4, 4, 23.6, 11.4), gallery: box(23.6, 6, 25.6, 11.4) },
    { lower: GROUND, upper: UPPER, hole: YARD_SEEN, gallery: CURTAIN },
    { lower: GROUND, upper: UPPER, hole: YARD_SEEN, gallery: east(CURTAIN) },
    // сквозь дыры в полу сторожки виден проход ворот
    { lower: GROUND, upper: UPPER, hole: box(20, 21, 24, 23.4), gallery: box(20, 21, 24, 23.4) },
  ],
}
export default plan
