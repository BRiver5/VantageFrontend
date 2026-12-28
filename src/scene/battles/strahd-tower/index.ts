/**
 * Башня ван Рихтена («Проклятие Страда», V1–V7) на островке озера Баратак: фургон Эсмеральды, големы у подъёмника, комната охотника.
 * План – place.ts, обстановка – furniture.ts, волки на насыпи – pack.ts.
 */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import type { BattlePlan, Fighter } from '../plan'
import { box } from '../strahd-village/kit'
import { ITEMS } from './furniture'
import { COLS, FOURTH, GROUND, NORTH, OPEN, ROOMS, ROWS, SECOND, THIRD, WALLS, WEST } from './place'

const golem = (n: number, x: number, y: number): Fighter => [`Глиняный голем ${n}`, x, y, 'neutral', { on: GROUND, sheet: 'Глиняный голем', size: 2 }]
/** стоят в башне в любой сцене */
export const KEEPERS: Fighter[] = [
  golem(1, -1.95, -1.95),
  golem(2, 1.95, -1.95),
  golem(3, -1.95, 1.95),
  golem(4, 1.95, 1.95),
  ['Оживлённый доспех', -1.95, -4.5, 'neutral', { on: FOURTH, sheet: 'Оживлённый доспех' }],
]
// в шахте вызывают платформу: северная половина и южная чередуются, чтобы «вверх» и «вниз» не спорили за одно место
const [NORTH_HALF, SOUTH_HALF] = [box(-1, -1, 2, 1), box(-1, 0, 2, 1)]
const LADDER = box(-6.9, 1.4, 1.75, 1.8)
const LADDER_UP = box(-3.6, -6.9, 1.75, 1.75)

export const tower = (own: Pick<BattlePlan, 'title' | 'darkness' | 'fighters'>): BattlePlan => ({
  ...own,
  scene: { campaign: 'strahd', act: 6 },
  cols: COLS,
  rows: ROWS,
  offset: [-WEST, -NORTH],
  levels: [
    { id: GROUND, name: 'Остров и первый этаж', bottom_ft: 0, top_ft: 20 },
    { id: SECOND, name: 'Второй этаж', bottom_ft: 20, top_ft: 40 },
    { id: THIRD, name: 'Третий этаж', bottom_ft: 40, top_ft: 60 },
    { id: FOURTH, name: 'Комната охотника', bottom_ft: 60, top_ft: 80 },
  ],
  ground: ['I:patterns/normal/rock_3a', '#3f4a48'],
  seed: 166,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: ITEMS,
  sheets,
  stairs: [
    ['Подъёмник: на второй этаж', NORTH_HALF, GROUND, SECOND],
    ['Подъёмник: вниз, на первый', NORTH_HALF, SECOND, GROUND],
    ['Подъёмник: на третий этаж', SOUTH_HALF, SECOND, THIRD],
    ['Подъёмник: вниз, на второй', SOUTH_HALF, THIRD, SECOND],
    ['Подъёмник: на четвёртый этаж', NORTH_HALF, THIRD, FOURTH],
    ['Подъёмник: вниз, на третий', NORTH_HALF, FOURTH, THIRD],
    ['Наверх, на леса', LADDER, GROUND, SECOND],
    ['Вниз, во двор', LADDER, SECOND, GROUND],
    ['Наверх, к пролому', LADDER_UP, SECOND, THIRD],
    ['Вниз, на нижние леса', LADDER_UP, THIRD, SECOND],
  ],
  exits: [{ on: GROUND, at: '58,14.4', label: 'К развилке', dir: 90 }],
  open: OPEN,
})

export default tower({
  title: 'Башня ван Рихтена',
  darkness: 0.2,
  fighters: [
    ['Воин', 16.4, 16.4, 'party'],
    ['Плут', 17.6, 17.8, 'party'],
    ['Жрица', 18.2, 16.6, 'party'],
    ['Волшебник', 19.4, 17.7, 'party'],
    ...KEEPERS,
    // появляется, если ошибиться с дверью; Эсмеральда – когда вернётся
    ['Молодой синий дракон', -4.6, 11, 'enemies', { on: GROUND, sheet: 'Молодой синий дракон', size: 2, hidden: true }],
    ['Эсмеральда д’Авенир', 40, 13.6, 'neutral', { on: GROUND, sheet: 'Эсмеральда д’Авенир', hidden: true }],
  ],
})
