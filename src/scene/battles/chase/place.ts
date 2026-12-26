/**
 * Уличная погоня («Драконий Куш», акт 4). Плана в книге нет: погоню советуют вести без карты. Место собрано из правил
 * погони в городе: телега, толпа, бочки, псы, драка, скользкое место, дозорный. Бегут с запада на восток.
 * Место одно на три сезона: index.ts (весна), summer.ts, winter.ts.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import type { BattlePlan, Fighter, Item, Pts, RoomRow, WallRow } from '../plan'
import { ROOF_ITEMS, STREET_ITEMS } from './furniture'
import { houseRooms, houseWalls, LADDERS, OPEN, ROOFS, STREET } from './houses'

export { ROOFS, STREET }
export const TUNNEL = 'tunnel'

export interface Season {
  title: string
  darkness: number
  /** мостовая снизу вверх и чем притушить её при взгляде с крыш */
  street: string[]
  far?: string
  roofs: string[][]
  /** чем залита скользкая мостовая и как это назвать мастеру (до 14 букв) */
  slick: string[]
  slippery: string
  /** где большое пятно; без него – на изгибе */
  slickAt?: Pts
  /** куда бегут и откуда выбежали */
  goal: string
  start: string
  crowdAt: Pts
  /** открытая решётка на площади и ход под ней */
  tunnel?: boolean
  walls?: WallRow[]
  items: Item[]
  /** видно и с улицы, и с крыш */
  above?: Item[]
  below?: Item[]
  party: Pts
  fighters: Fighter[]
}

const MAP: Pts = '0,0 66,0 66,26 0,26'
const NONE: Pts = '0,0 0,0 0,0'
const GRATE: Pts = '40.2,17.2 41,17.2 41,18 40.2,18'
const CANAL: Pts = '37,18.1 66,18.1 66,18.75 37,18.75'
const TUNNEL_FLOOR: Pts = '37,16.5 66,16.5 66,19 37,19'

const blob = (x: number, y: number, r: number): Pts =>
  Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2
    const k = r * (1 + 0.12 * Math.sin(3 * a + x) + 0.07 * Math.cos(5 * a + y))
    return `${(x + k * Math.cos(a)).toFixed(2)},${(y + k * 0.7 * Math.sin(a)).toFixed(2)}`
  }).join(' ')
const slickAt = (s: Season): Pts => s.slickAt ?? '26.4,14.9'
/** мелкие пятна в стороне от большого */
const SLICK: [x: number, y: number, r: number][] = [
  [39.8, 9.9, 0.8],
  [57.2, 11.6, 0.7],
  [52.8, 20.8, 0.6],
]
const danger = (at: Pts, label: string, dir = 90, on = STREET) => ({ on, at, label, dir, secret: true })
const pair = (p: string) => p.split(',').map(Number) as [number, number]

export const chase = (s: Season): BattlePlan => ({
  title: s.title,
  scene: { campaign: 'heist', act: 4 },
  cols: 66,
  rows: 26,
  offset: [0, 0],
  levels: [
    ...(s.tunnel ? [{ id: TUNNEL, name: 'Стоки', bottom_ft: -10, top_ft: 0 }] : []),
    { id: STREET, name: 'Улица', bottom_ft: 0, top_ft: 25 },
    { id: ROOFS, name: 'Крыши', bottom_ft: 25, top_ft: 40 },
  ],
  darkness: s.darkness,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: [
    ...houseWalls,
    ...(s.walls ?? []),
    ...(s.tunnel
      ? [
          { on: TUNNEL, tex: 'I:walls/stones1c', w: 22, pts: '66,16.5 37,16.5 37,19 66,19' },
          { on: TUNNEL, tex: null, tint: '#4d4a44', w: 7, ft: 0, see: true, pass: true, closed: true, pts: CANAL },
        ]
      : []),
  ],
  rooms: [
    ...[STREET, ROOFS].flatMap((on) => s.street.map((f): RoomRow => ['Улица', on, MAP, f, 1, false])),
    ...[[...pair(slickAt(s)), 1.5], ...SLICK].flatMap(([x, y, r]) => s.slick.map((f): RoomRow => [s.slippery, STREET, blob(x, y, r), f, 1, false])),
    // с крыш мостовая темнее: она на 25 футов ниже
    ['Улица', ROOFS, MAP, s.far ?? 'S:terrain/ch_dirtdark_detail', 1, false],
    ...houseRooms(s.roofs),
    ...(s.tunnel
      ? [
          ['Туннель', TUNNEL, TUNNEL_FLOOR, 'I:patterns/normal/stone_tiles_1c', 0.35] as RoomRow,
          ...['I:patterns/normal/rocks_4a', 'B:terrain/ch_greenwater'].map((f): RoomRow => ['Сток', TUNNEL, CANAL, f, 0.35]),
        ]
      : []),
  ],
  paths: [],
  trees: '',
  bushes: '',
  items: {
    [STREET]: [...STREET_ITEMS, ...(s.above ?? []), ...s.items],
    [ROOFS]: [...ROOF_ITEMS, ...(s.above ?? [])],
    ...(s.tunnel ? { [TUNNEL]: s.below ?? [] } : {}),
  },
  fighters: [
    ...s.party.split(' ').map((p, i): Fighter => [['Воин', 'Плут', 'Жрица', 'Волшебник'][i], ...pair(p), 'party']),
    ...s.fighters,
    // осложнения, которые ходят сами
    ['Нищий', 14.6, 13.4, 'neutral', { sheet: 'Обыватель' }],
    ['Уличный пёс 1', 46.2, 20.6, 'neutral', { sheet: 'Мастиф' }],
    ['Уличный пёс 2', 47.5, 21.3, 'neutral', { sheet: 'Мастиф' }],
    ['Забияка 1', 52.6, 11.5, 'neutral', { sheet: 'Головорез' }],
    ['Забияка 2', 53.6, 12, 'neutral', { sheet: 'Головорез' }],
    ['Дозорный', 60.6, 12.4, 'neutral', { sheet: 'Ветеран' }],
  ],
  sheets,
  stairs: [
    ...LADDERS.flatMap(({ zone }): BattlePlan['stairs'] => [
      ['Наверх, на крыши', zone, STREET, ROOFS],
      ['Вниз, на улицу', zone, ROOFS, STREET],
    ]),
    ...(s.tunnel
      ? ([
          // решётку находят проверкой Внимательности
          ['Вниз, под решётку', GRATE, STREET, TUNNEL, true],
          ['Наверх, на площадь', GRATE, TUNNEL, STREET],
        ] as BattlePlan['stairs'])
      : []),
  ],
  exits: [
    { on: STREET, at: '0.9,11', label: s.start, dir: 270 },
    { on: STREET, at: '65.1,12.2', label: s.goal, dir: 90 },
    { on: STREET, at: '46.2,0.8', label: 'Улица', dir: 0 },
    { on: STREET, at: '25,25.1', label: 'Улица', dir: 180 },
    ...(s.tunnel ? [{ on: TUNNEL, at: '65.1,17.3', label: 'Стоки', dir: 90 }] : []),
    danger('18.2,12.1', 'Телега поперёк'),
    danger('22.6,15', 'Крутой поворот'),
    danger(slickAt(s), s.slippery),
    danger(s.crowdAt, 'Толпа'),
    danger('18.2,5', 'Бочки'),
    danger('45,21', 'Псы дерутся'),
    danger('51.6,10.6', 'Драка'),
    danger('59.4,11.2', 'Дозор задержит'),
    danger('11,3.3', 'Разрыв 10 фт', 180, ROOFS),
    danger('30.4,3.2', 'Разрыв 10 фт', 180, ROOFS),
    danger('44.3,2', 'Разрыв 12 фт', 90, ROOFS),
    danger('36.6,6.6', 'Скользко', 90, ROOFS),
    danger('54.6,5', 'Скользко', 90, ROOFS),
    danger('46.4,19.2', 'Разрыв 10 фт', 180, ROOFS),
  ],
  open: OPEN.map((hole, i) => ({ lower: STREET, upper: ROOFS, hole, gallery: i ? NONE : MAP })),
})

/** прохожие: по точке на каждого */
export const people = (label: string, at: Pts): Fighter[] => at.split(' ').map((p, i) => [`${label} ${i + 1}`, ...pair(p), 'neutral', { sheet: 'Обыватель' }])
