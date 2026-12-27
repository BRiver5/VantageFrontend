/** Лагерь вистани у озера Тсер («Проклятие Страда», область G): костёр, пять шатров, четыре фургона, шатёр Мадам Евы. */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import type { BattlePlan, Fighter } from '../plan'
import { CAMP_ITEMS } from './furniture'
import { CAMP, inWagon, ROOMS, WAGONS, WALLS } from './place'

/** двенадцать пьяных у костра */
const DRUNK: [number, number][] = [
  [13.3, 7.3],
  [14.4, 7.4],
  [15.7, 8.1],
  [16.1, 9.2],
  [15.8, 10.4],
  [14.4, 11.6],
  [13.1, 11.5],
  [12, 10.3],
  [12.1, 8.4],
  [12.3, 7],
  [15.7, 6.9],
  [17.4, 9],
]
const plan: BattlePlan = {
  title: 'Лагерь у озера Тсер',
  scene: { campaign: 'strahd', act: 3 },
  cols: 30,
  rows: 21,
  offset: [1, 3],
  levels: [{ id: CAMP, name: 'Лагерь', bottom_ft: 0, top_ft: 20 }],
  darkness: 0.45,
  seed: 37,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [CAMP]: CAMP_ITEMS },
  fighters: [
    ['Воин', 10.2, 13.5, 'party'],
    ['Плут', 9.5, 14.4, 'party'],
    ['Жрица', 10.9, 14.6, 'party'],
    ['Волшебник', 10.4, 15.6, 'party'],
    ...DRUNK.map(([x, y], i): Fighter => [i ? `Вистани ${i + 1}` : 'Рассказчик', x, y, 'neutral', { sheet: 'Разбойник Вистани' }]),
    ...WAGONS.slice(0, 3).map((w, i): Fighter => [`Капитан ${i + 1}`, ...inWagon(w, 0, -0.45), 'neutral', { sheet: 'Капитан разбойников Вистани' }]),
    ['Мадам Ева', 22.8, 6.3, 'neutral', { sheet: 'Мадам Ева' }],
  ],
  sheets,
  stairs: [],
  exits: [
    { on: CAMP, at: '11.9,17.2', label: 'На дорогу', dir: 180 },
    { on: CAMP, at: '-0.4,9.4', label: 'К водопаду', dir: 270 },
  ],
}
export default plan
