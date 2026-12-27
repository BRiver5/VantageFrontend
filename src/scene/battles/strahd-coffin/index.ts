/**
 * Лавка гробовщика («Проклятие Страда», N6): днём. Хенрик у себя в мастерской, шесть вампиров спят наверху в ящиках с землёй.
 * План – place.ts, обстановка – furniture.ts.
 */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import type { BattlePlan, Fighter } from '../plan'
import { box } from '../strahd-village/kit'
import { CRATES, GROUND_ITEMS, UPPER_ITEMS } from './furniture'
import { GROUND, ROOMS, UPPER, WALLS } from './place'

const plan: BattlePlan = {
  title: 'Лавка гробовщика',
  scene: { campaign: 'strahd', act: 4 },
  cols: 15,
  rows: 18,
  offset: [4, 4],
  levels: [
    { id: GROUND, name: 'Первый этаж', bottom_ft: 0, top_ft: 15 },
    { id: UPPER, name: 'Верхний этаж', bottom_ft: 15, top_ft: 30 },
  ],
  darkness: 0.35,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [GROUND]: GROUND_ITEMS, [UPPER]: UPPER_ITEMS },
  fighters: [
    ['Воин', 8.4, 1, 'party'],
    ['Плут', 8.4, 2.1, 'party'],
    ['Жрица', 9.5, 1, 'party'],
    ['Волшебник', 9.5, 2.1, 'party'],
    ['Хенрик', 1.7, 7.3, 'neutral', { on: GROUND, sheet: 'Хенрик ван дер Вурт' }],
    // спят в ящиках с землёй: откроют один, выскочат все
    ...CRATES.map(([x, y], i): Fighter => [`Вампир ${i + 1}`, x, y, 'enemies', { on: UPPER, sheet: 'Порождение вампира', hidden: true }]),
  ],
  sheets,
  stairs: [
    ['Наверх', box(3.05, 9.05, 0.9, 0.9), GROUND, UPPER],
    ['Вниз, на склад', box(3.05, 8.05, 0.9, 0.9), UPPER, GROUND],
  ],
  exits: [
    { on: GROUND, at: '10.5,1.5', label: 'Улица', dir: 90 },
    { on: GROUND, at: '1.45,13.3', label: 'Улица', dir: 180 },
  ],
}
export default plan
