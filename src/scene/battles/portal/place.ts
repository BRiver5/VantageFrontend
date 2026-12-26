/**
 * «Зияющий портал» («Драконий Куш», акт 1): общий зал с колодцем в Подгорье и две галереи над ним.
 * Плана в книге нет, дом собран по рисунку на с. 20–21 и описанию: колодец 40 футов шириной и 140 глубиной.
 * index.ts — драка с людьми Занатара, troll.ts — тролль из колодца.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import type { BattlePlan, Fighter, Item } from '../plan'
import { HALL_BASE, SECOND_ITEMS, THIRD_ITEMS } from './furniture'
import { EAST, GALLERY, HALL, HOLE, rooms, SECOND, step, THIRD, walls, WEST } from './walls'

const PARTY: Fighter[] = [
  ['Воин', 14.5, 17.4, 'party'],
  ['Плут', 16.7, 17.4, 'party'],
  ['Жрица', 14.5, 19.8, 'party'],
  ['Волшебник', 16.7, 19.8, 'party'],
]
/** завсегдатаи со с. 22, которым драка не указ */
const REGULARS: Fighter[] = [
  ['Матрим', 26, 10.4, 'neutral', { sheet: 'Бард' }],
  ['Джалестер', 26.6, 19.05, 'neutral', { sheet: 'Джалестр Сильвермейн' }],
  ['Мелун Вардрагон', 23, 13.9, 'neutral', { sheet: 'Мейлун Вардрагон' }],
  ['Обайя Удэй', 20.2, 5.8, 'neutral', { on: SECOND, sheet: 'Обайя Удэй' }],
  ['Дэвил Старсонг', 22.6, 8.2, 'neutral', { on: SECOND, sheet: 'Давил Старсонг' }],
]

export const portal = (title: string, items: Item[], fighters: Fighter[]): BattlePlan => ({
  title,
  scene: { campaign: 'heist', act: 1 },
  cols: 32,
  rows: 28,
  offset: [2, 2],
  levels: [
    { id: HALL, name: 'Общий зал', bottom_ft: 0, top_ft: 15 },
    { id: SECOND, name: 'Нижняя галерея', bottom_ft: 15, top_ft: 30 },
    { id: THIRD, name: 'Верхняя галерея', bottom_ft: 30, top_ft: 45 },
  ],
  darkness: 0.4,
  ground: ['I:patterns/normal/cobbles_1c', '#8d8880'],
  seed: 1492,
  walls,
  rooms,
  paths: [],
  trees: '',
  bushes: '',
  items: { [HALL]: [...HALL_BASE, ...items], [SECOND]: SECOND_ITEMS, [THIRD]: THIRD_ITEMS },
  fighters: [...PARTY, ...fighters, ...REGULARS],
  sheets,
  stairs: [
    ['Наверх', step(WEST), HALL, SECOND],
    ['Вниз, в зал', step(WEST), SECOND, HALL],
    ['Наверх', step(EAST), SECOND, THIRD],
    ['Вниз', step(EAST), THIRD, SECOND],
  ],
  exits: [
    { on: HALL, at: '12,23.6', label: 'Улица', dir: 180 },
    { on: HALL, at: '-1.1,14', label: 'Проулок', dir: 270 },
    { on: HALL, at: '2.4,-1.1', label: 'Задний двор', dir: 0 },
    { on: HALL, at: '12,13.4', label: 'Подгорье', dir: 180 },
  ],
  open: [
    { lower: HALL, upper: SECOND, hole: HOLE, gallery: GALLERY },
    { lower: HALL, upper: THIRD, hole: HOLE, gallery: GALLERY },
    { lower: SECOND, upper: THIRD, hole: HOLE, gallery: GALLERY },
  ],
})
export const crowd = (at: string, name = 'Зевака'): Fighter[] =>
  at.split(' ').map((p, i) => {
    const [x, y] = p.split(',').map(Number)
    return [`${name} ${i + 1}`, x, y, 'neutral', { sheet: 'Обыватель' }]
  })
