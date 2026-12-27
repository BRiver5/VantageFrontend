/**
 * «Синяя Вода» вечером («Проклятие Страда», N2): полный зал внизу, гостевые комнаты и половина хозяев наверху, над ней тайный чердак.
 * На сеновале четыре роя воронов: нападут на того, кто возьмётся за сундук. План – place.ts, обстановка – furniture.ts.
 */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import type { BattlePlan, Fighter } from '../plan'
import { box } from '../strahd-village/kit'
import { ATTIC_ITEMS, GROUND_ITEMS, UPPER_ITEMS } from './furniture'
import { ATTIC, BALCONIES, GROUND, GUEST, LOFT, PIT, ROOMS, UPPER, VOID, WALLS } from './place'

const local = (label: string, x: number, y: number, sheet = 'Обыватель Баровии'): Fighter => [label, x, y, 'neutral', { on: GROUND, sheet }]
const ravens = (n: number, x: number, y: number): Fighter => [`Рой воронов ${n}`, x, y, 'enemies', { on: UPPER, sheet: 'Рой воронов', hidden: true }]
const LADDER = box(3.05, 5.05, 0.9, 0.9)
const SECRET = box(5.05, 4.1, 0.9, 0.8)
const HATCHES = [box(7.05, 3.05, 0.9, 0.9), box(7.05, 6.05, 0.9, 0.9)]

const plan: BattlePlan = {
  title: 'Постоялый двор «Синяя Вода»',
  scene: { campaign: 'strahd', act: 4 },
  cols: 26,
  rows: 18,
  offset: [4, 4],
  levels: [
    { id: GROUND, name: 'Первый этаж', bottom_ft: 0, top_ft: 15 },
    { id: UPPER, name: 'Верхний этаж', bottom_ft: 15, top_ft: 25 },
    { id: ATTIC, name: 'Чердак', bottom_ft: 25, top_ft: 40 },
  ],
  darkness: 0.55,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [GROUND]: GROUND_ITEMS, [UPPER]: UPPER_ITEMS, [ATTIC]: ATTIC_ITEMS },
  fighters: [
    ['Воин', 17.8, 5.4, 'party'],
    ['Плут', 17.8, 6.6, 'party'],
    ['Жрица', 19, 5.4, 'party'],
    ['Волшебник', 19, 6.6, 'party'],
    local('Урвин Мартиков', 8.5, 5.6),
    local('Даника', 7.9, 2.35),
    local('Бром', 12.4, 1.5),
    local('Брэй', 6.1, 2.3),
    // сидят на своих местах: охотники за круглым столом, братья в эркере, Риктавио рассказывает от стойки
    local('Риктавио', 9.75, 6.2, 'Риктавио'),
    local('Шольдар', 11.85, 4.15, 'Разведчик Баровии'),
    local('Евгений Крушкин', 11, 3.15, 'Разведчик Баровии'),
    local('Николай Вахтер', 10.25, 8, 'Дворянин'),
    local('Карл Вахтер', 11.75, 8, 'Дворянин'),
    local('Горожанин 1', 11, 6.75),
    local('Горожанин 2', 10.2, 4.5),
    local('Горожанин 3', 10.2, 1.5),
    local('Горожанин 4', 12.55, 6.6),
    ravens(1, 1.2, 3.5),
    ravens(2, 3.6, 3.6),
    ravens(3, 1.4, 6.5),
    ravens(4, 3.6, 6.5),
    ['Верворон', 6.55, 4.55, 'neutral', { on: ATTIC, sheet: 'Верворон', hidden: true }],
  ],
  sheets,
  stairs: [
    ['На балкон', box(9.05, 0.05, 0.95, 0.9), GROUND, UPPER],
    ['Вниз, в зал', box(11.05, 0.05, 0.9, 0.9), UPPER, GROUND],
    ['К гостевым комнатам', box(13.05, 3.05, 0.9, 0.9), GROUND, UPPER],
    ['Вниз, во двор', box(13.05, 0.05, 0.9, 0.9), UPPER, GROUND],
    ['На сеновал', LADDER, GROUND, UPPER],
    ['В конюшню', LADDER, UPPER, GROUND],
    ['Наверх, в тайный коридор', SECRET, GROUND, UPPER, true],
    ['Вниз, к кухне', SECRET, UPPER, GROUND, true],
    ...HATCHES.flatMap((h): BattlePlan['stairs'] => [
      ['На тайный чердак', h, UPPER, ATTIC, true],
      ['Вниз, в спальню', h, ATTIC, UPPER],
    ]),
  ],
  exits: [
    { on: GROUND, at: '20.8,6.4', label: 'На улицу', dir: 90 },
    { on: GROUND, at: '-3,5.2', label: 'Проулок', dir: 270 },
    { on: GROUND, at: '3,12.8', label: 'К площади', dir: 180 },
  ],
  open: [
    { lower: GROUND, upper: UPPER, hole: VOID, gallery: BALCONIES },
    { lower: GROUND, upper: UPPER, hole: VOID, gallery: GUEST },
    { lower: GROUND, upper: UPPER, hole: PIT, gallery: LOFT },
  ],
}
export default plan
