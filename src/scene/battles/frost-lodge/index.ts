/**
 * Дом ледяного великана («Иней Морозной Девы», акт 2): купол изо льда с тремя входами, тронный зал мамонта Норсу
 * и ход ремораза под южной стеной. Клетка книги 10 футов, поэтому всё вдвое крупнее обычного дома.
 */
import sheets from '../../../tools/quests/official/frost.sheets.json'
import type { BattlePlan, Fighter, Pts, RoomRow, WallRow } from '../plan'
import { BURROW_ITEMS, HOUSE_ITEMS } from './furniture'
import * as P from './place'

const ON = 'house'
const LOW = 'burrow'
const { back, blob, box, join, smooth } = P

const ice = (pts: Pts, w = 64, more: Partial<WallRow> = {}): WallRow => ({ on: ON, tex: 'E:paths/ice_edge', w, ft: 30, tint: '#dcefff', pts, ...more })
const line = (pts: Pts, tint: string, w = 3, closed = false): WallRow => ({ on: ON, tex: null, tint, w, ft: 0, see: true, pass: true, closed, pts })
const trim = (tex: string, pts: Pts, w: number, tint?: string, closed = false): WallRow => ({ ...line(pts, '#fff', w, closed), tex, tint })

const F = {
  snow: 'S:terrain/ch_snow_base',
  floor: 'S:terrain/ch_snow_detail',
  ice: 'W:terrain/ice_texture',
  stone: 'W:terrain/ch_stone_detail',
}
const room = (name: string, pts: Pts, light = 0.8): RoomRow => [name, ON, pts, F.floor, light]

const GRAVE = blob(27.8, 20, 3.4, 2.1, 2)
const STAND: [number, number, number] = [22, 17.9, 1.95]
const ring = ([x, y, r]: [number, number, number]): Pts =>
  P.write(Array.from({ length: 24 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 12), y + r * Math.sin((i * Math.PI) / 12)]))

const [CAP_N, CAP_S] = ['22.3,28.4 22.7,27.3 24,27.1 25,27.8 25,28.8', '20.1,37.2 20.3,38.5 21.4,39 22.6,38.7 22.9,37.8']
const TUNNEL = join(back(P.BURROW_W), CAP_N, P.BURROW_E, back(CAP_S))

const ROOMS: RoomRow[] = [
  room('Командный центр', P.ROOMS.kitchen),
  room('Разделочная', P.ROOMS.north),
  room('Зал с клеткой', P.ROOMS.prison),
  room('Спальня и склад жира', P.ROOMS.bedroom),
  room('Западный коридор', P.ROOMS.west),
  room('Главный коридор', P.ROOMS.corridor),
  room('Гробница Гарагая', P.ROOMS.oval),
  ['Лёд над телом', ON, GRAVE, F.ice, 1],
  ['Возвышение трона', ON, ring(STAND), F.ice, 1],
  ['Мёрзлая земля', LOW, box(-2, -3, 63, 42), F.stone, 0.12],
  ['Нора ремораза', LOW, TUNNEL, F.floor, 0.5],
  // трим: пять футов замёрзшей белой слизи на стене
  ['Трим', LOW, smooth('23.8,31.4 23.35,31.7 23.4,32.1 23.1,32.45 23.35,32.8 23.25,33.2 23.65,33.5'), F.snow, 1],
]

const WALLS: WallRow[] = [
  // сугробы вокруг купола
  ...[
    '50.6,8.8 48.4,4.6 45,1.6 40,-0.6 34,-1.6 26,-1.9 18,-1.5 11,0.6 4.6,4.4 0.6,9.4 -1.2,14.6',
    '-1.2,21.6 0.2,26.6 3.6,31 9,34.2 15,36.4 18.8,36.9',
    '24.4,37.4 32,37.5 39,36.4 45,33.8 48.6,30.4 50.4,27.4',
    '54,2 57,6.6 58,11.6 61,13.6',
    '54.6,37 57.6,31 59.2,26.6 61.4,25.2',
    '4,38.4 10,39.4 15,38.8',
  ].map((pts) => trim('S:paths/terrain_snow_edge', smooth(pts), 22)),
  // снег намело через пороги
  ...P.DRIFTS.map((edge) => trim('S:paths/terrain_snow_edge', edge, 14)),
  trim('S:paths/terrain_snow_edge', GRAVE, 18, undefined, true),
  line(ring(STAND), '#4f86a8', 7, true),
  line(ring([22, 17.9, 1.62]), '#8cc3dd', 4, true),

  ice(P.DOME, 112),
  ice(P.WING_N, 62),
  ice(P.WING_S, 62),
  ice(P.HALL_NW),
  ice(P.HALL_NE),
  ice(P.HALL_S),
  ice('1.4,20.5 4,20.5'),
  // толстые торцы главного входа
  ice('48.7,15.5 48.5,13.8', 90),
  ice('48.7,20.5 48.4,22.5', 90),
  // перегородки
  ice('23.5,1 23.5,6'),
  ice('28.5,1 28.5,4'),
  ice('28.5,24.1 28.5,34.6'),
  ice('31.6,12.7 32.3,8.7', 56),
  ice('34.2,14.1 36.9,11', 56),
  ice('22,23.2 20.9,26', 56),
  ice('18.9,29.6 17.7,33.9', 56),
  // клетка из прутьев
  {
    on: ON,
    tex: null,
    tint: '#1d2127',
    w: 9,
    ft: 10,
    see: true,
    closed: true,
    pts: box(29.85, 25.7, 35.85, 31.7),
    holes: [[35.85, 28.7, 1.8, 'bars']],
  },

  // нора: ход во льду и мёрзлой земле
  ...[P.BURROW_W, P.BURROW_E, CAP_N, CAP_S].map((pts): WallRow => ({
    on: LOW,
    tex: 'S:walls/rocks02',
    w: 30,
    tint: '#a9c4d8',
    pts,
  })),
]

const at = (label: string, x: number, y: number, side: Fighter[3], sheet?: string, more: Partial<Fighter[4]> = {}): Fighter => [
  label,
  x,
  y,
  side,
  { on: ON, sheet, ...more },
]

const plan: BattlePlan = {
  title: 'Дом ледяного великана',
  scene: { campaign: 'frost', act: 2 },
  cols: 65,
  rows: 45,
  offset: [2, 3],
  levels: [
    { id: LOW, name: 'Нора', bottom_ft: -15, top_ft: -5 },
    { id: ON, name: 'Дом', bottom_ft: 0, top_ft: 30 },
  ],
  darkness: 0.3,
  ground: [F.snow, '#ffffff'],
  seed: 1489,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [ON]: HOUSE_ITEMS, [LOW]: BURROW_ITEMS },
  fighters: [
    at('Воин', 57.5, 17.2, 'party'),
    at('Плут', 57.5, 19, 'party'),
    at('Жрица', 59, 17.2, 'party'),
    at('Волшебник', 59, 19, 'party'),
    at('Норсу', 28.4, 15.9, 'enemies', 'Мамонт', { size: 3 }),
    at('Коран', 53, 14.6, 'enemies', 'Полярный волк', { size: 2 }),
    at('Канан', 53, 21.8, 'enemies', 'Полярный волк', { size: 2 }),
    at('Силья Дежарр', 33.4, 28.2, 'neutral', 'Обыватель'),
    at('Финн Дежарр', 32.2, 29.6, 'neutral', 'Обыватель'),
    at('Хольги', 10.4, 6.6, 'neutral', 'Кобольд долины Ледяного Ветра', { hidden: true }),
    at('Снорп', 7.6, 12, 'neutral', 'Кобольд долины Ледяного Ветра', { hidden: true }),
    at('Зильбо', 12.9, 14.4, 'neutral', 'Кобольд долины Ледяного Ветра', { hidden: true }),
  ],
  sheets,
  stairs: [
    ['Нора ремораза', box(P.HOLE_IN[0] - 0.8, P.HOLE_IN[1] - 0.8, P.HOLE_IN[0] + 0.8, P.HOLE_IN[1] + 0.8), ON, LOW],
    ['Наверх, на склад', box(P.HOLE_IN[0] - 0.8, P.HOLE_IN[1] - 0.8, P.HOLE_IN[0] + 0.8, P.HOLE_IN[1] + 0.8), LOW, ON],
    ['Нора ремораза', box(P.HOLE_OUT[0] - 0.8, P.HOLE_OUT[1] - 0.8, P.HOLE_OUT[0] + 0.8, P.HOLE_OUT[1] + 0.8), ON, LOW],
    ['Наружу, в снег', box(P.HOLE_OUT[0] - 0.8, P.HOLE_OUT[1] - 0.8, P.HOLE_OUT[0] + 0.8, P.HOLE_OUT[1] + 0.8), LOW, ON],
  ],
  exits: [
    { on: ON, at: '61.4,18.2', label: 'В тундру', dir: 90 },
    { on: ON, at: '21.5,40.6', label: 'Мимо волков', dir: 180, secret: true },
  ],
}
export default plan
