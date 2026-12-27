/** Камни, заросли и следы жильцов Долины. Места – в точках рисунка книги, поворот 0° – верх рисунка вверх. */
import { pointInPolygon } from '../../../maps/geometry'
import type { Item, Look } from '../plan'
import { BOTTOM, CAMP, NORTH_ROCK, PLATEAU, RIVER, SOUTH_ROCK, SPIRES, WATER, px, smooth } from './land'

const flat = (name: string): Look => ({ name, flat: true, z: 1 })
const put = (ref: string, x: number, y: number, rot: number, look: Look): Item => [ref, ...px(x, y), rot, look]
/** «x,y,число x,y,число» */
const list = (text: string) => text.split(' ').map((p) => p.split(',').map(Number))

const spires: Item[] = SPIRES.map(([x, y, r], i) =>
  put(`N:rock_stone_${[38, 39, 37, 36][i % 4]}`, x, y, (i * 73) % 360, {
    name: 'Каменный столб',
    size: [r / 9, r / 8],
    ft: 40,
    move: true,
    z: 4,
  }),
)

/** валуны, третье число – размер в клетках. Первые четыре – Мёртвые камни */
const BOULDERS =
  '530,420,1.6 610,440,1.3 660,330,1.2 440,370,1.4 420,560,1.2 855,590,2.6 905,585,1.6 840,330,1.6 350,120,1.6 520,170,1.3 1230,860,1.8 1270,1100,1.5 700,760,1.4 900,850,1.7 1010,900,1.3 600,800,1.2 420,1240,1.7 380,1330,1.3 470,1330,1.4 560,1240,1.2 450,1560,1.6 500,1650,1.3 980,1740,1.5 1125,1560,1.2 1010,1370,1.4 660,1730,1.5'
const boulders: Item[] = list(BOULDERS).map(([x, y, s], i) =>
  put(`N:rock_stone_${[33, 35, 40, 38, 31, 41][i % 6]}`, x, y, (i * 97) % 360, { name: 'Валун', size: [s * 0.85, s], ft: 3, move: true }),
)

const LEAF = ['7b', '8a', '6a', '9b', '8b', '6b']
const bush = (x: number, y: number, i: number, scale = 1, look: Look = {}): Item =>
  put(`N:bush_${LEAF[i % LEAF.length]}`, x, y, (i * 67) % 360, { name: 'Куст', ft: 3, scale, ...look })
/** зелень по берегам; в ущелье, у тоннеля и на тропе через реку пусто */
const BARE = [0, 1, 2, 3, 4, 12, 18, 19, 20, 21, 27, 30, 33, 34]
const area = (pts: string) => list(pts).map(([x, y]) => ({ x, y }))
const [EDGE, WET] = [area(BOTTOM), area(WATER)]
const dry = ([, x, y]: Item) => !pointInPolygon({ x, y }, WET)
const onFloor = ([, x, y]: Item) => pointInPolygon({ x, y }, EDGE)
const banks: Item[] = smooth(RIVER, 2).flatMap(([x, y, w], i, all): Item[] => {
  const next = all[i + 1]
  if (!next || BARE.includes(Math.floor(i / 2))) return []
  const k = ((i % 2 ? 1 : -1) * (w / 2 + 17 + (i % 3) * 5)) / Math.hypot(next[0] - x, next[1] - y)
  return [bush(x + (next[1] - y) * k, y - (next[0] - x) * k, i, 0.85 + (i % 4) * 0.12)].filter(onFloor)
})
const THICKET =
  '815,420 850,402 880,470 930,432 1010,445 840,490 735,1125 780,1118 825,1135 750,1155 780,1620 830,1560 890,1500 940,1450 1000,1400 880,1575 1010,1100 1100,1180 1110,1250 1030,1310'
/** папоротник россыпью вокруг середины заросли: x, y, радиус, сколько */
const FERNS = '900,445,90,16 1000,440,60,9 790,1130,75,12 900,1500,80,14 820,1620,70,13 990,1400,60,9 330,560,70,7 1230,1120,45,6 1010,1160,60,6'
const ferns: Item[] = list(FERNS).flatMap(([x, y, r, n]) =>
  Array.from({ length: n }, (_, i) => {
    const [a, d] = [i * 2.4, r * Math.sqrt((i + 0.5) / n)]
    return put(`N:fern_${['9a', '1a', '5a', '14a'][i % 4]}`, x + d * Math.cos(a) * 1.25, y + d * Math.sin(a) * 0.8, i * 77, {
      name: 'Папоротник',
      z: 2,
      scale: 0.9,
    })
  }).filter(dry),
)
const TREES: [ref: string, x: number, y: number, scale: number][] = [
  ['1a', 905, 400, 0.9],
  ['7a', 1035, 480, 0.8],
  ['4a', 800, 1590, 0.9],
  ['1a', 960, 1500, 0.9],
  ['7a', 1240, 1010, 0.8],
  ['4a', 150, 640, 0.8],
  ['1a', 610, 1290, 0.8],
]
const trees: Item[] = TREES.map(([kind, x, y, scale], i) => put(`N:trees_${kind}`, x, y, i * 50, { name: 'Дерево', ft: 15, scale, z: 5 }))

/** Мёртвые камни: сюда падают сброшенные со Шпиля */
const stain = (n: string, x: number, y: number, rot: number, scale: number): Item =>
  put(`B:Blood_${n}`, x, y, rot, { ...flat('Высохшая кровь'), scale, tint: '#7a5a4c' })
const bones = (n: string, x: number, y: number, rot: number, scale = 0.8, name = 'Расколотые кости'): Item =>
  put(`B:Skeleton_${n}`, x, y, rot, { name, flat: true, z: 2, scale })
const dead: Item[] = [
  stain('05', 575, 392, 30, 1.1),
  stain('07', 545, 375, 100, 0.9),
  stain('08', 610, 385, 220, 0.9),
  bones('16', 590, 372, 40),
  bones('19', 548, 398, 0),
  bones('03', 620, 405, 30, 1),
  bones('04', 520, 362, 80, 1),
  bones('20', 640, 385, 140),
]

/** ущелье: бледный кустарник и карликовые деревья */
const pale: Look = { tint: '#b9b89a', name: 'Бледный куст' }
const dwarf = (n: string, x: number, y: number, rot: number): Item => put(`N:dead_tree_${n}`, x, y, rot, { name: 'Карликовое дерево', ft: 6, scale: 0.8 })
const gorge: Item[] = [
  dwarf('04', 1275, 248, 20),
  dwarf('06', 1330, 312, 130),
  dwarf('01', 1318, 208, 250),
  bush(1300, 335, 1, 0.8, pale),
  bush(1268, 285, 0, 0.7, pale),
  bush(1345, 205, 2, 0.75, pale),
  bush(1385, 280, 4, 0.7, pale),
]

/** лагерь ааракокр: ложбина в кольце кустов, вход с юго-востока */
const feather = (n: number, x: number, y: number, rot: number): Item => put(`D:feather_${n}a`, x, y, rot, { name: 'Перо', flat: true, z: 2 })
const camp: Item[] = [
  ...Array.from({ length: 13 }, (_, i): Item => {
    const a = ((60 + (i + 0.5) * 23) * Math.PI) / 180
    return bush(CAMP[0] + 74 * Math.cos(a), CAMP[1] + 74 * Math.sin(a), i * 2, 1.25, { name: 'Густой куст: прячет лагерь', ft: 6 })
  }),
  ...list('612,1402 690,1398 618,1468').map(([x, y]) => put('D:nest_2', x, y, x, { name: 'Гнездо из веток', scale: 1.4, z: 2 })),
  feather(1, 660, 1405, 40),
  feather(2, 640, 1472, 200),
]

/** логово мантикоры: остатки орочьего лагеря вокруг пруда */
const STALACTITES = '1290,1540 1322,1516 1362,1520 1396,1555 1398,1605 1372,1650 1322,1656 1280,1640'
const ORCS: [string, number, number, number][] = [
  ['02', 1310, 1490, 10],
  ['06', 1350, 1486, 80],
  ['11', 1405, 1525, 200],
  ['16', 1412, 1590, 0],
  ['10', 1392, 1650, 60],
  ['18', 1335, 1690, 160],
]
const den: Item[] = [
  put('N:rock_stone_38', 1332, 1588, 0, { name: 'Каменный столб от пола до свода', size: [1.7, 1.8], z: 4 }),
  ...list(STALACTITES).map(([x, y], i) =>
    put(`N:rock_stone_${[27, 32, 28][i % 3]}`, x, y, i * 45, { name: 'Сталактит над головой', z: 6, scale: 0.85, tint: '#a59a8c' }),
  ),
  ...list('1260,1540,20 1272,1512,70 1262,1672,10 1290,1690,50').map(([x, y, rot]) =>
    put('B:Crate_Mid_Open_02', x, y, rot, { name: 'Старый ящик: приборы, подсвечники, шелка', ft: 2, scale: 1.2 }),
  ),
  ...ORCS.map(([n, x, y, rot]) => bones(n, x, y, rot, 0.72, 'Кости орка')),
  ...list('1300,1575 1360,1615 1310,1620').map(([x, y]) => put('D:coin_1a', x, y, x, { ...flat('Монеты на дне пруда'), z: 2 })),
]

const VALLEY: Item[] = [
  ...spires,
  ...boulders,
  ...banks,
  ...list(THICKET).map(([x, y], i) => bush(x, y, i, 1 + (i % 3) * 0.15)),
  ...ferns,
  ...trees,
  ...dead,
  ...gorge,
  ...camp,
]

const stone = (n: number, x: number, y: number, rot: number, size: [number, number], tall = false): Item =>
  put(`N:rock_stone_${n}`, x, y, rot, { name: tall ? 'Каменный столб' : 'Валун', size, ft: tall ? 12 : 3, move: true, sight: tall })
const egg = (x: number, y: number, rot: number): Item => put('B:Egg_01', x, y, rot, { name: 'Яйцо грифона, 2000 зм', scale: 3.2, z: 3 })
const nest: Item[] = [
  // гнездо по форме пещеры: солома, ветки и два яйца
  put('D:nest_1', 112, 1245, 0, { name: 'Гнездо грифонов', size: [5.2, 6], z: 1, flat: true }),
  egg(104, 1232, 20),
  egg(122, 1252, 330),
  bones('19', 170, 1292, 20, 0.7, 'Кости лошади'),
  bones('04', 188, 1215, 60, 1, 'Кость'),
  feather(1, 235, 1290, 120),
  stone(38, 290, 1185, 40, [1, 1.2]),
]
/** плато: голый камень и пригнутая ветром трава */
const top: Item[] = [
  stone(38, 690, 915, 30, [1.7, 2], true),
  stone(36, 800, 1010, 80, [1.6, 2.1], true),
  stone(40, 700, 1010, 10, [1.2, 1.5]),
  stone(33, 800, 920, 200, [1, 1.2]),
  bush(752, 1035, 0, 0.7),
  bush(675, 965, 2, 0.6),
  bush(815, 965, 5, 0.6),
]

const within = (pts: string) => {
  const poly = area(pts)
  return ([, x, y]: Item) => pointInPolygon({ x, y }, poly)
}
const [ON_PLATEAU, ON_NORTH, ON_SOUTH] = [PLATEAU, NORTH_ROCK, SOUTH_ROCK].map(within)
/** каньон открыт небу: каждый ярус виден с другого, но вещи чужого яруса ходить не мешают */
const afar = (all: Item[]): Item[] => all.map(([ref, x, y, rot, look]) => [ref, x, y, rot, { ...look, move: false, sight: false }])
export const BELOW: Item[] = [...VALLEY, ...den, ...afar([...nest, ...top.filter((it) => ON_NORTH(it) || ON_SOUTH(it))])]
export const ABOVE: Item[] = [...afar(VALLEY.filter((it) => !ON_PLATEAU(it))), ...nest, ...top]
