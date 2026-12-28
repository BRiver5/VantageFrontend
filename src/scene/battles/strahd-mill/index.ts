/**
 * Старая Костедробилка («Проклятие Страда», O1–O4): Морганта метёт пол у жёрнова, дочери пляшут в спальне.
 * План – place.ts, обстановка – furniture.ts.
 */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import type { BattlePlan } from '../plan'
import { ITEMS } from './furniture'
import { BEDROOM, COLS, DOME, HATCH, HIGH, KITCHEN, LOW, NORTH, ROOMS, ROWS, STONE, WALLS, WEST, zone } from './place'

const plan: BattlePlan = {
  title: 'Старая Костедробилка',
  scene: { campaign: 'strahd', act: 5 },
  cols: COLS,
  rows: ROWS,
  offset: [-WEST, -NORTH],
  levels: [
    { id: KITCHEN, name: 'Кухня', bottom_ft: 0, top_ft: 8 },
    { id: STONE, name: 'Жёрнов', bottom_ft: 8, top_ft: 16 },
    { id: BEDROOM, name: 'Спальня', bottom_ft: 16, top_ft: 25 },
    { id: DOME, name: 'Чердак', bottom_ft: 25, top_ft: 40 },
  ],
  darkness: 0.3,
  seed: 124,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: ITEMS,
  fighters: [
    ['Воин', 4.6, 4.1, 'party'],
    ['Плут', 4.4, 5.6, 'party'],
    ['Жрица', 6, 5.2, 'party'],
    ['Волшебник', 6.3, 6.6, 'party'],
    ['Морганта', -2, -1.8, 'enemies', { on: STONE, sheet: 'Морганта' }],
    ['Бэлла', 0.65, 0.95, 'enemies', { on: BEDROOM, sheet: 'Ночная карга' }],
    ['Оффалия', -1.05, 0.25, 'enemies', { on: BEDROOM, sheet: 'Ночная карга' }],
    // вылезут из бочки, если Морганта трижды по ней стукнет
    ['Дретч 1', 0.75, -0.75, 'enemies', { sheet: 'Дретч', hidden: true }],
    ['Дретч 2', -0.55, 1.05, 'enemies', { sheet: 'Дретч', hidden: true }],
    ['Дретч 3', -0.95, -1.15, 'enemies', { sheet: 'Дретч', hidden: true }],
  ],
  sheets,
  stairs: [
    ['Наверх, к жёрнову', zone(LOW, -72, -89), KITCHEN, STONE],
    ['Вниз, на кухню', zone(LOW, -2, -19), STONE, KITCHEN],
    ['Наверх, в спальню', zone(HIGH, 112, 92), STONE, BEDROOM],
    ['Вниз, к жёрнову', zone(HIGH, 178, 158), BEDROOM, STONE],
    ['Наверх, на чердак', HATCH, BEDROOM, DOME],
    ['Вниз, в спальню', HATCH, DOME, BEDROOM],
  ],
  exits: [
    { on: KITCHEN, at: '13,7', label: 'К дороге', dir: 90 },
    { on: KITCHEN, at: '-6,-15', label: 'Лес', dir: 0 },
    { on: KITCHEN, at: '-13,8', label: 'Обрыв', dir: 225, secret: true },
  ],
}
export default plan
