/**
 * Тупик, где прячется нимблрайт («Драконий Куш», акт 4, «Беглец с картой»). Плана в книге нет: место выбирает мастер.
 * Из текста: переулок кончается стеной, под ней куча мусора, после боя с улицы подходят шестеро ветеранов Дозора.
 * Над двором деревянная галерея: нимблрайт прыгает со стены на стену, но двери наверху заперты и бежать ему некуда.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import type { BattlePlan, Fighter, Pts, RoomRow, WallRow } from '../plan'
import { ALLEY_ITEMS, GALLERY_ITEMS } from './furniture'

const ALLEY = 'alley'
const UP = 'gallery'

const F = {
  street: 'I:patterns/normal/cobbles_1c',
  slabs: 'I:patterns/normal/stone_tiles_1b',
  planks: 'D:patterns/normal/planks_1d',
  floor: 'I:patterns/normal/wood_1c',
  under: 'S:terrain/ch_dirtdark_base',
}
/** дома вокруг: контур, черепица */
const HOUSES: [Pts, string][] = [
  ['0,0 11,0 11.2,5.2 8.4,5.4 8.2,11.2 10.9,11.6 14.6,12.8 14.2,20.4 0,20.6', 'D:patterns/normal/roof_blue'],
  ['11,0 22,0 22,6.2 19.4,6 19.2,4.8 11.2,5.2', 'D:patterns/normal/roof_red'],
  // за ним в комнате ждут NPC
  ['22,0 34,0 34,4 29.4,5.8 22,6.2', 'B:patterns/normal/Roof_Shingle_Blue'],
  ['29.2,11 34,12 34,20.6 29.4,20.4', 'D:patterns/normal/roof_blue'],
]
/** лавка старьёвщика: открыта внутри, сверху крыша */
const SHOP: Pts = '18.6,12.6 19.8,10.6 29.2,11 29.4,20.4 18.4,20.6'
const GALLERY: Pts = '8.4,5.4 11.2,5.2 19.2,4.8 19.4,6 22,6.2 29.4,5.8 29.3,7.3 18.2,7.4 18.2,6.2 11.2,6.6 11.2,7 9.65,7 9.65,11 8.2,11'
/** двор и тупик, видимые с галереи */
const YARD: Pts =
  '9.65,7 11.2,7 11.2,6.6 18.2,6.2 18.2,7.4 29.3,7.3 29.2,11 19.8,10.6 18.6,12.6 18.4,20.6 18.4,26 14.2,26 14.2,20.4 14.6,12.8 10.9,11.6 9.65,11.4'

const brick = (on: string, pts: Pts, holes?: WallRow['holes'], closed = true): WallRow => ({ on, tex: 'I:walls/bricks1e', w: 24, closed, pts, holes })
const rail = (on: string, pts: Pts): WallRow => ({ on, tex: null, tint: '#4a3524', w: 8, ft: 3, see: true, pts })

const WALLS: WallRow[] = [
  ...[ALLEY, UP].flatMap((on) => HOUSES.map(([pts]): WallRow => ({ on, tex: 'I:walls/bricks1c', w: 14, closed: true, pts }))),
  brick(ALLEY, SHOP, [
    [24, 10.78, 0.9, 'wood'],
    [21.4, 10.67, 0.8, 'glass'],
    [23.2, 20.5, 1.6, 'double'],
    [20.4, 20.56, 1.2, 'glass'],
    [26.4, 20.47, 1.2, 'glass'],
    [18.5, 16.8, 0.9, 'glass'],
  ]),
  { on: ALLEY, tex: 'I:walls/bricks1e', pts: '18.52,15.4 29.3,15.4', holes: [[22.4, 15.4, 0.9, 'wood']] },
  { on: UP, tex: 'I:walls/bricks1c', w: 14, closed: true, pts: SHOP },
  // глухая стена тупика, за ней чужой сад; с галереи до её верха рукой подать
  brick(ALLEY, '29.4,5.8 29.2,11', undefined, false),
  { on: UP, tex: 'I:walls/bricks1e', w: 24, ft: 2, see: true, pts: '29.4,5.8 29.2,11' },
  // лестница: вход снизу, с юга; перила до самого верха
  rail(ALLEY, '9.65,11 9.65,7 8.35,7'),
  rail(UP, '8.2,11 9.65,11 9.65,7 11.2,7 11.2,6.6 18.2,6.2 18.2,7.4 29.3,7.3'),
]

const ROOMS: RoomRow[] = [
  ...[ALLEY, UP].map((on): RoomRow => ['Улица', on, '0,0 34,0 34,26 0,26', F.street, 1, false]),
  ['Двор', ALLEY, '8.2,5 22,4.6 29.4,5.8 29.2,11 19.8,10.6 18.6,12.6 18.4,14 14.4,14 14.6,12.8 8.2,11.2', F.slabs, 1, false],
  // с галереи мостовая темнее: она на 15 футов ниже
  ['Улица', UP, '0,0 34,0 34,26 0,26', 'S:terrain/ch_dirtdark_detail', 1, false],
  ...[ALLEY, UP].flatMap((on): RoomRow[] => [
    ['Чужой сад', on, '29.4,5.8 34,4 34,12 29.2,11', 'N:terrain/ch_grass_base', 1, false],
    ...HOUSES.flatMap(([pts, roof]) => [F.under, roof].map((f): RoomRow => ['Дом', on, pts, f, 1, false])),
  ]),
  ['Склад старьёвщика', ALLEY, '18.6,12.6 19.8,10.6 29.2,11 29.3,15.4 18.52,15.4', F.floor, 0.35],
  ['Лавка старьёвщика', ALLEY, '18.52,15.4 29.3,15.4 29.4,20.4 18.4,20.6', F.planks, 0.45],
  ...[F.under, 'B:patterns/normal/Roof_Tiles_01'].map((f): RoomRow => ['Крыша лавки', UP, SHOP, f, 1, false]),
  ['Галерея', UP, GALLERY, F.planks, 1, false],
]

/** подходят после боя: до тех пор их закрывает угол дома */
const PATROL: Fighter[] = [1, 2, 3, 4, 5, 6].map((n) => [
  `Дозорный ${n}`,
  1.5 + ((n - 1) % 3) * 1.2,
  21.3 + Math.floor((n - 1) / 3) * 0.95,
  'neutral',
  { sheet: 'Ветеран' },
])

const plan: BattlePlan = {
  title: 'Беглец с картой',
  scene: { campaign: 'heist', act: 4 },
  cols: 34,
  rows: 26,
  offset: [0, 0],
  levels: [
    { id: ALLEY, name: 'Переулок', bottom_ft: 0, top_ft: 15 },
    { id: UP, name: 'Галерея', bottom_ft: 15, top_ft: 30 },
  ],
  darkness: 0.6,
  ground: [F.street, '#8d8880'],
  seed: 1492,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [ALLEY]: ALLEY_ITEMS, [UP]: GALLERY_ITEMS },
  fighters: [
    ['Воин', 15.6, 18.6, 'party'],
    ['Плут', 17, 18.6, 'party'],
    ['Жрица', 15.6, 19.8, 'party'],
    ['Волшебник', 17, 19.8, 'party'],
    ['Нимблрайт', 27.7, 9, 'enemies', { sheet: 'Нимблрайт', hidden: true }],
    ...PATROL,
  ],
  sheets,
  stairs: [
    ['Наверх, на галерею', '8.45,7.15 9.55,7.15 9.55,8 8.45,8', ALLEY, UP],
    ['Вниз, во двор', '8.4,10.05 9.55,10.05 9.55,10.9 8.35,10.9', UP, ALLEY],
  ],
  exits: [
    { on: ALLEY, at: '0.9,24.6', label: 'Улица', dir: 270 },
    { on: ALLEY, at: '33.1,23', label: 'Улица', dir: 90 },
  ],
  open: [{ lower: ALLEY, upper: UP, hole: YARD, gallery: GALLERY }],
}
export default plan
