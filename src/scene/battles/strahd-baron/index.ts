/**
 * Особняк барона («Проклятие Страда», N3): приём внизу, барон с мастифами в библиотеке, пленник в чулане, Виктор на чердаке.
 * В саду ждёт засада на случай ареста: двенадцать стражников и Айзек. План – place.ts, обстановка – furniture.ts.
 */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import type { BattlePlan, Fighter } from '../plan'
import { box } from '../strahd-village/kit'
import { ATTIC_ITEMS, GROUND_ITEMS, UPPER_ITEMS } from './furniture'
import { ATTIC, GALLERY, GROUND, ROOMS, UPPER, VOID, WALLS } from './place'

const who = (on: string, label: string, x: number, y: number, sheet = 'Обыватель Баровии', side: Fighter[3] = 'neutral', hidden = false): Fighter => [
  label,
  x,
  y,
  side,
  { on, sheet, ...(hidden && { hidden }) },
]
const HATCH = box(3.05, 2.1, 0.9, 0.9)
const GUESTS = [
  [9, 7.05],
  [10.1, 7.05],
  [11.2, 7.05],
  [9, 8.85],
  [10.1, 8.85],
  [11.2, 8.85],
  [8.1, 7.95],
  [12.15, 7.95],
]
const CATS = [
  [13.6, 4.6],
  [14.7, 5.2],
  [14.3, 6.9],
  [16.5, 6.6],
  [16.4, 4.1],
  [13.6, 2.6],
]
const plan: BattlePlan = {
  title: 'Особняк барона Валлаковича',
  scene: { campaign: 'strahd', act: 4 },
  cols: 29,
  rows: 18,
  offset: [5, 4],
  levels: [
    { id: GROUND, name: 'Первый этаж', bottom_ft: 0, top_ft: 20 },
    { id: UPPER, name: 'Верхний этаж', bottom_ft: 20, top_ft: 30 },
    { id: ATTIC, name: 'Чердак', bottom_ft: 30, top_ft: 50 },
  ],
  darkness: 0.35,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [GROUND]: GROUND_ITEMS, [UPPER]: UPPER_ITEMS, [ATTIC]: ATTIC_ITEMS },
  fighters: [
    ['Воин', 19.6, 4.5, 'party'],
    ['Плут', 19.6, 5.6, 'party'],
    ['Жрица', 20.8, 4.5, 'party'],
    ['Волшебник', 20.8, 5.6, 'party'],
    who(GROUND, 'Служанка', 15.7, 5),
    who(GROUND, 'Повар', 1.6, 5.5),
    who(GROUND, 'Баронесса Лидия', 12.3, 9.3, 'Лидия Петровна'),
    ...GUESTS.map(([x, y], i) => who(GROUND, `Гостья ${i + 1}`, x, y)),
    ...Array.from({ length: 12 }, (_, i) => who(GROUND, `Стражник ${i + 1}`, 6.6 + (i % 6) * 1.3, 11.8 + Math.floor(i / 6) * 1.1, 'Страж', 'enemies', true)),
    who(GROUND, 'Айзек Стражни', 15, 12.3, 'Гладиатор', 'enemies', true),
    who(UPPER, 'Барон Варгас', 6.35, 5, 'Барон Варгас Валлакович', 'enemies'),
    who(UPPER, 'Мастиф 1', 6.4, 3.65, 'Мастиф', 'enemies'),
    who(UPPER, 'Мастиф 2', 6.4, 6.35, 'Мастиф', 'enemies'),
    who(UPPER, 'Удо Лукович', 7.6, 0.95),
    who(UPPER, 'Дух из зеркала', 0.75, 5.1, 'Привидение', 'enemies', true),
    who(ATTIC, 'Виктор', 15.15, 3.6, 'Виктор Валлакович'),
    ...CATS.map(([x, y], i) => who(ATTIC, `Скелет кошки ${i + 1}`, x, y, 'Кошка', 'enemies')),
  ],
  sheets,
  stairs: [
    ['Наверх, на галерею', box(13.1, 2.05, 1.8, 0.9), GROUND, UPPER],
    ['Вниз, в прихожую', box(13.1, 3.05, 1.8, 0.9), UPPER, GROUND],
    ['Наверх, на галерею', box(2.05, 9.05, 0.9, 0.9), GROUND, UPPER],
    ['Вниз, на кухню', box(1.05, 9.05, 0.9, 0.9), UPPER, GROUND],
    ['На чердак', HATCH, UPPER, ATTIC],
    ['Вниз, в спальню', HATCH, ATTIC, UPPER],
  ],
  exits: [
    { on: GROUND, at: '23,5.1', label: 'К площади', dir: 90 },
    { on: GROUND, at: '-1.9,13.2', label: 'Улица', dir: 180 },
  ],
  open: [{ lower: GROUND, upper: UPPER, hole: VOID, gallery: GALLERY }],
}
export default plan
