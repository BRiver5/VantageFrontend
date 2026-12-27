/**
 * Рельеф Долины Вздохов. Точки сняты с карты книги, 18 точек её рисунка – одна клетка.
 * В книге долина шириной в полмили, поэтому расстояния сжаты примерно в восемь раз, а проходы и пещеры взяты в рост героев.
 */
import type { Pts, RoomRow, WallRow } from '../plan'

export const FLOOR = 'floor'
export const HEIGHTS = 'heights'

export type XY = [number, number]
const r2 = (v: number) => Math.round(v * 100) / 100
const read = (pts: Pts) => pts.split(' ').map((p) => p.split(',').map(Number) as XY)
const show = (all: XY[]): Pts => all.map(([x, y]) => `${r2(x)},${r2(y)}`).join(' ')
/** точка рисунка книги → клетки */
export const px = (x: number, y: number): XY => [r2(x / 18), r2(y / 18)]
export const cells = (pts: Pts): Pts => show(read(pts).map(([x, y]) => px(x, y)))
const back = (pts: Pts): Pts => pts.split(' ').reverse().join(' ')
const join = (...parts: Pts[]): Pts => parts.join(' ')
const ring = (x: number, y: number, r: number, n = 24): Pts =>
  show(Array.from({ length: n }, (_, i) => px(x + r * Math.cos((i * 2 * Math.PI) / n), y + r * Math.sin((i * 2 * Math.PI) / n))))

/** ломаная, сдвинутая влево по ходу на d клеток */
const beside = (pts: Pts, d: number): Pts => {
  const all = read(pts)
  const normal = (i: number) => {
    const [a, b] = [all[i], all[i + 1]]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [(b[1] - a[1]) / len, (a[0] - b[0]) / len]
  }
  return show(
    all.map(([x, y], i) => {
      const [p, q] = [normal(Math.max(0, i - 1)), normal(Math.min(all.length - 2, i))]
      const k = d / Math.max(0.6, 1 + p[0] * q[0] + p[1] * q[1])
      return [x + (p[0] + q[0]) * k, y + (p[1] + q[1]) * k]
    }),
  )
}

/** полоса переменной ширины вдоль плавной линии: x, y, ширина – всё в точках рисунка */
type Flow = [x: number, y: number, w: number][]
const flow = (text: string): Flow => text.split(' ').map((p) => p.split(',').map(Number) as Flow[number])
export const smooth = (way: Flow, n = 4): Flow =>
  way.flatMap((p, i): Flow => {
    const [a, c, d] = [way[Math.max(0, i - 1)], way[i + 1], way[Math.min(way.length - 1, i + 2)]]
    if (!c) return [p]
    return Array.from({ length: n }, (_, k) => {
      const t = k / n
      const mix = (j: 0 | 1 | 2) =>
        0.5 * (2 * p[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * p[j] + 4 * c[j] - d[j]) * t * t + (3 * p[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)
      return [mix(0), mix(1), mix(2)]
    })
  })
const ribbon = (way: Flow, more = 0): Pts => {
  const line = smooth(way)
  const side = (s: 1 | -1) =>
    line.map(([x, y, w], i): XY => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
      const k = (s * (w / 2 + more)) / Math.hypot(b[0] - a[0], b[1] - a[1])
      return px(x + (b[1] - a[1]) * k, y - (b[0] - a[0]) * k)
    })
  return show([...side(1), ...side(-1).reverse()])
}

/** западный край каньона с севера на юг; на его выступе стоит башня */
const WEST_TOP = cells(
  '237,54 230,130 262,190 298,228 312,186 345,162 392,164 428,192 442,238 430,286 396,318 345,324 260,290 150,322 100,362 92,450 108,540 118,610 108,680 94,760 95,850 110,920 150,985 205,1032 245,1085 254,1132',
)
const WEST_LOW = cells('285,1400 292,1450 332,1520 372,1590 385,1645 422,1700 440,1760 440,1800')
/** подножие уступа грифонов, над ним – пещера с гнездом */
const NEST_FOOT = cells('285,1150 312,1195 322,1250 308,1310 304,1340 268,1354')
const NEST_CAVE = cells('232,1178 205,1200 178,1172 130,1152 85,1165 58,1210 60,1270 90,1315 140,1330 180,1312 200,1290 225,1330 262,1356')
const EAST_TOP = cells('838,54 855,90 890,130 900,200 935,255 955,290 1010,300 1040,338 1085,352')
const GORGE = cells('1150,338 1222,322 1252,262 1290,212 1350,182 1424,184 1428,240 1395,290 1340,332 1290,352 1235,361 1160,374 1095,390')
const EAST_MID = cells(
  '1108,420 1120,470 1112,520 1132,570 1190,602 1188,690 1240,740 1305,805 1322,880 1300,940 1312,1000 1332,1060 1330,1180 1290,1240 1250,1282 1195,1330 1165,1400 1160,1480 1178,1555 1190,1592',
)
const LAIR = cells('1230,1572 1240,1510 1290,1470 1350,1462 1405,1490 1432,1550 1425,1620 1395,1680 1330,1712 1270,1705 1235,1672 1192,1650')
const EAST_LOW = cells('1175,1690 1120,1725 1040,1745 960,1762 925,1800')

const WEST = join(WEST_TOP, NEST_FOOT, WEST_LOW)
const WEST_HIGH = join(WEST_TOP, NEST_CAVE, WEST_LOW)
const EAST = join(EAST_TOP, GORGE, EAST_MID, LAIR, EAST_LOW)
/** сверху логово под скалой не видно */
const EAST_HIGH = join(EAST_TOP, GORGE, EAST_MID, EAST_LOW)

const LEDGE = cells('205,1200 232,1178 254,1132 285,1150 312,1195 322,1250 308,1310 304,1340 268,1354 225,1330 200,1290')
const LEDGE_RIM = cells('254,1132 285,1150 312,1195 322,1250 308,1310 304,1340')
const NEST = cells('205,1200 178,1172 130,1152 85,1165 58,1210 60,1270 90,1315 140,1330 180,1312 200,1290')
const DEN = join(cells('1190,1592'), LAIR)
const POOL = cells('1285,1552 1328,1528 1374,1545 1388,1595 1356,1640 1306,1640 1275,1600')

/** Воющее плато: река прорезала его насквозь, внизу это две скалы с тоннелем между ними */
export const PLATEAU = cells('655,900 672,868 705,848 735,846 790,868 826,900 842,950 848,1010 836,1046 770,1064 706,1058 672,1024 646,996 640,940')
export const NORTH_ROCK = cells('640,934 655,900 672,868 705,848 735,846 790,868 826,900 840,936 760,926 700,918')
export const SOUTH_ROCK = cells('646,1006 672,1024 706,1058 770,1064 836,1046 848,1014 760,1012 700,1008')
const TUNNEL = cells('640,930 700,918 760,926 842,930 850,1016 760,1012 700,1008 644,1008')

export const RIVER = flow(
  '1378,250,13 1330,275,13 1262,322,13 1200,346,13 1100,370,14 1062,425,18 980,465,20 900,520,24 810,548,30 740,580,36 640,600,44 540,612,60 440,640,80 360,690,95 318,760,100 330,840,95 390,900,85 480,935,75 580,955,64 660,965,56 750,968,56 840,974,56 940,990,70 1040,1030,85 1130,1100,95 1190,1180,95 1195,1250,92 1145,1310,86 1095,1375,90 1066,1450,104 1050,1530,118 1010,1600,135 930,1660,150 850,1715,165 790,1800,190 760,1850,200',
)
const BROOK = flow('1290,1610,14 1230,1618,12 1170,1622,13 1090,1600,20')
/** тропы: к ущелью ходят паломники, вдоль реки – гноллы. Начало широкое, там встают герои */
const PATHS = [
  flow('150,350,50 215,392,90 310,435,50 430,478,24 570,492,22 700,470,22 830,440,24 970,402,24 1085,372,26 1150,357,24'),
  flow(
    '225,385,24 195,480,24 185,600,24 172,720,26 218,850,24 292,965,26 420,1022,24 560,1088,24 700,1118,26 790,1200,24 830,1340,24 770,1480,26 640,1610,26 560,1700,28 540,1800,28',
  ),
]
/** низкая гряда, под ней ложбина ааракокр */
const RIDGE = cells('400,1090 470,1122 560,1140 636,1195 690,1262 650,1302 585,1345 530,1405 505,1450')
export const CAMP: XY = [650, 1430]
const HEDGE = show(
  Array.from({ length: 25 }, (_, i) => {
    const a = ((72 + i * 11.5) * Math.PI) / 180
    return px(CAMP[0] + 78 * Math.cos(a), CAMP[1] + 78 * Math.sin(a))
  }),
)

/** каменные столбы: за ними прячутся, ветер на них играет. Третье число – радиус. Первые три – засада гноллов на западном берегу */
export const SPIRES = flow(
  '150,850,19 190,925,18 232,985,18 485,330,19 560,312,22 632,345,18 465,415,13 370,525,18 452,540,13 700,205,24 772,245,18 722,292,15 468,700,20 455,772,24 532,748,17 620,690,15 345,1072,21 510,1052,15 578,1040,14 955,1097,18 858,1168,18 935,1172,20 1065,1222,20 962,1290,18 880,1275,16 1180,930,18 1090,800,22 1000,700,17 1175,870,14',
)

/** подъёмы: нижняя и верхняя половины */
const RAMPS: [Pts, Pts][] = [
  [cells('322,1450 312,1400'), cells('300,1366 288,1346')],
  [cells('728,756 734,790'), cells('740,828 744,850')],
]
const STEPS = 'B:paths/stairslight2'
/** зона на конце подъёма */
const pad = (pts: Pts): Pts => {
  const [a, b] = read(pts)
  const n = 1.05 / Math.hypot(b[0] - a[0], b[1] - a[1])
  const [u, v] = [(b[1] - a[1]) * n, (a[0] - b[0]) * n]
  return show([
    [a[0] + u, a[1] + v],
    [b[0] + u, b[1] + v],
    [b[0] - u, b[1] - v],
    [a[0] - u, a[1] - v],
  ])
}
export const STAIRS: [string, Pts, string, string][] = RAMPS.flatMap(([low, top], i): [string, Pts, string, string][] => [
  [i ? 'Козья тропа на плато' : 'Козья тропа к гнезду', pad(top), FLOOR, HEIGHTS],
  ['Вниз, на дно каньона', pad(low), HEIGHTS, FLOOR],
])

const ROCK = 'N:paths/SEASON_rock_3'
const CLIFF = 'N:paths/SEASON_rock_4'
const SAND = '#cbbba0'
const drawn = (on: string, pts: Pts, tex: string | null, w: number, tint?: string): WallRow => ({ on, tex, w, tint, ft: 0, see: true, pass: true, pts })
const cliff = (on: string, pts: Pts): WallRow[] => [drawn(on, beside(pts, 0.72), CLIFF, 120, SAND), { on, tex: ROCK, w: 44, tint: SAND, pts }]
const butte = (pts: Pts): WallRow => ({ on: FLOOR, tex: ROCK, w: 44, tint: SAND, closed: true, pts })
/** край обрыва: падать не мешает, видно всё */
const brink = (pts: Pts, closed = false, on = HEIGHTS): WallRow => ({
  on,
  tex: CLIFF,
  w: 46,
  tint: SAND,
  ft: 1,
  see: true,
  pass: true,
  closed,
  pts,
})
const BOTH = [FLOOR, HEIGHTS]

export const WALLS: WallRow[] = [
  // небо открыто: уступ грифонов на обоих ярусах нарисован одинаково, но со дна на него ведёт только тропа
  ...BOTH.flatMap((on) => [...cliff(on, back(WEST_HIGH)), brink(LEDGE_RIM, false, on)]),
  { on: FLOOR, tex: null, tint: '#8f8a78', w: 1, see: true, pts: NEST_FOOT },
  ...cliff(FLOOR, EAST),
  ...cliff(HEIGHTS, EAST_HIGH),
  butte(NORTH_ROCK),
  butte(SOUTH_ROCK),
  // столбы закрывают обзор своей серединой, чтобы рисунок камня был виден и игрокам
  // сверху от них только тень
  ...BOTH.flatMap((on) =>
    SPIRES.map(([x, y, w]): WallRow => ({
      on,
      tex: null,
      tint: '#8f8a78',
      w: 1,
      ft: 40,
      see: on === HEIGHTS,
      pass: on === HEIGHTS,
      closed: true,
      pts: ring(x, y, w * 0.6, 8),
    })),
  ),
  // кусты вокруг ложбины: видно только от входа, пройти можно везде
  { on: FLOOR, tex: null, tint: '#143420', w: 1, ft: 6, pass: true, pts: HEDGE },
  // столб посреди пруда
  { on: FLOOR, tex: null, tint: '#8d8674', w: 1, closed: true, pts: ring(1332, 1588, 8, 8) },
  ...BOTH.map((on) => drawn(on, RIDGE, CLIFF, 70, SAND)),
  brink(PLATEAU, true),
  // ступени видны с обоих ярусов
  ...BOTH.flatMap((on) => RAMPS.map(([low, top]) => drawn(on, join(low, top), STEPS, 140, '#c9b899'))),
  // провал с лестницей в храм
  ...BOTH.map((on) => drawn(on, cells('1403,198 1403,238'), 'B:paths/stairsdark2', 130, '#6a645f')),
  // башня на краю
  ...BOTH.map((on): WallRow => ({ ...drawn(on, ring(374, 242, 42), 'I:walls/bricks1a', 20), closed: true })),
]

const F = {
  ground: 'N:terrain/ch_grass_to_stone',
  dirt: 'N:terrain/ch_dirty',
  shore: 'N:terrain/ch_dirt_to_stone',
  water: 'B:terrain/ch_greenwater',
  deep: 'B:terrain/ch_greenwater_dark',
  rock: 'N:terrain/ch_stone_base',
  gravel: 'N:terrain/ch_stone_detail',
  roof: 'I:patterns/normal/stone_tiles_1e',
}
const sky = (name: string, on: string, pts: Pts, floor: string): RoomRow => [name, on, pts, floor, 1, false]
export const BOTTOM = join(back(WEST), EAST)
export const WATER = ribbon(RIVER)
const FAR = join(back(WEST), EAST_HIGH)
const land = (on: string): RoomRow[] => [
  sky('Дно каньона', on, on === FLOOR ? BOTTOM : FAR, F.ground),
  ...PATHS.map((way) => sky('Тропа', on, ribbon(way), F.dirt)).reverse(),
  sky('Берег', on, ribbon(RIVER, 7), F.shore),
  sky('Затерянная река', on, WATER, F.water),
  sky('Стремнина', on, ribbon(RIVER.map(([x, y, w]) => [x, y, w * 0.7])), F.water),
  sky('Ложбина', on, ring(...CAMP, 62, 14), F.dirt),
  sky('Шпиль Бури Перьев', on, ring(374, 242, 42), F.roof),
  sky('Уступ', on, LEDGE, F.rock),
  ['Насест грифонов', on, NEST, F.gravel, 0.7],
]

export const ROOMS: RoomRow[] = [
  ...land(FLOOR),
  ['Тоннель реки', FLOOR, TUNNEL, F.gravel, 0.6],
  ['Затерянная река под плато', FLOOR, cells('640,936 700,938 760,940 850,946 850,1002 760,996 700,994 640,993'), F.deep, 0.6],
  // вершина плато, разрезанная тоннелем
  ...[NORTH_ROCK, SOUTH_ROCK].flatMap((pts) => [F.rock, F.ground].map((floor) => sky('Скала', FLOOR, pts, floor))),
  ['Логово мантикоры', FLOOR, DEN, F.gravel, 0.6],
  ['Пруд', FLOOR, POOL, F.deep, 0.6],
  ['Пруд', FLOOR, POOL, F.water, 0.6],
  ['Родник', FLOOR, ribbon(BROOK.slice(0, 3)), F.deep, 0.7],
  sky('Ручей', FLOOR, ribbon(BROOK.slice(2)), F.water),

  ...land(HEIGHTS),
  ...[F.rock, F.rock, F.ground].map((floor) => sky('Воющее плато', HEIGHTS, PLATEAU, floor)),
]

/** что видно с другого яруса: сверху – всё дно, кроме тоннеля под плато, снизу – гнездо с уступом и вершина плато */
const NEAR_PLATEAU = join(FAR, FAR.split(' ')[0], PLATEAU, PLATEAU.split(' ')[0])
export const OPEN: { lower: string; upper: string; hole: Pts; gallery: Pts }[] = [
  { lower: FLOOR, upper: HEIGHTS, hole: NEAR_PLATEAU, gallery: join(LEDGE_RIM, back(NEST_CAVE)) },
  { lower: FLOOR, upper: HEIGHTS, hole: '0,0 0,0 0,0', gallery: PLATEAU },
]
