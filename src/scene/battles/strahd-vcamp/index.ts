/**
 * Лагерь вистани под Валлаки («Проклятие Страда», N9): половина людей ищет в лесу Арабэлль, в шатре Луваш бьёт кнутом Алексея.
 * План – place.ts, обстановка – furniture.ts.
 */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import { put } from '../frost-dougan/place'
import type { BattlePlan, Fighter } from '../plan'
import { ITEMS } from './furniture'
import { CAMP, DUGOUTS, inWagon, KASIMIR, ROOMS, WAGONS, WALLS, type Wagon } from './place'

const BANDIT = 'Разбойник Вистани'
const wagons = (kind: Wagon['kind']) => WAGONS.filter((w) => w.kind === kind)
/** спят у костров в шатре */
const DRUNK: [number, number][] = [
  [-2.1, -2.7],
  [-0.4, -3.1],
  [2.9, -1.6],
  [1.4, 2.9],
  [-2, 2.6],
  [-3, 0.9],
]
const plan: BattlePlan = {
  title: 'Лагерь под Валлаки',
  scene: { campaign: 'strahd', act: 4 },
  cols: 60,
  rows: 55,
  offset: [30, 25],
  levels: [{ id: CAMP, name: 'Лагерь', bottom_ft: 0, top_ft: 20 }],
  darkness: 0.45,
  seed: 116,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [CAMP]: ITEMS },
  fighters: [
    ['Воин', 6.6, -21.9, 'party'],
    ['Плут', 7.4, -23.3, 'party'],
    ['Жрица', 8.2, -22.5, 'party'],
    ['Волшебник', 9.1, -23.9, 'party'],
    // шатёр
    ['Луваш', 2.1, 0.55, 'neutral', { sheet: 'Луваш' }],
    ['Арригал', 3.15, 0.95, 'neutral', { sheet: 'Арригал' }],
    ['Алексей', 0.68, -0.15, 'neutral', { sheet: BANDIT }],
    ...DRUNK.map(([x, y], i): Fighter => [`Пьяный ${i + 1}`, x, y, 'neutral', { sheet: BANDIT }]),
    // фургоны: спящие, игроки в кости, взрослый (дети – не бойцы, листа у них нет, поэтому без жетонов)
    ...wagons('f').flatMap((w, i): Fighter[] => [
      [`Спящий ${2 * i + 1}`, ...inWagon(w, -0.38, 0.8), 'neutral', { sheet: BANDIT }],
      [`Спящий ${2 * i + 2}`, ...inWagon(w, 0.38, -0.35), 'neutral', { sheet: BANDIT }],
    ]),
    ...wagons('g').flatMap((w, i): Fighter[] =>
      (
        [
          [-0.36, 0.98],
          [0.38, 0.22],
          [-0.36, -0.66],
        ] as const
      ).map(([right, fore], j) => [`Вистани ${3 * i + j + 1}`, ...inWagon(w, right, fore), 'neutral', { sheet: BANDIT }]),
    ),
    ...wagons('h').flatMap((w, i): Fighter[] => [[`Взрослый ${i + 1}`, ...inWagon(w, 0.35, 0.5), 'neutral', { sheet: 'Обыватель Вистани' }]]),
    // эльфы
    ['Казимир', ...put(KASIMIR, 0.6, -0.9), 'neutral', { sheet: 'Казимир Великов' }],
    ['Страж 1', ...put(KASIMIR, -1.45, 4.35), 'neutral', { sheet: 'Страж' }],
    ['Страж 2', ...put(KASIMIR, 0.95, 4.5), 'neutral', { sheet: 'Страж' }],
    ['Страж 3', ...put(KASIMIR, 2.1, 4.2), 'neutral', { sheet: 'Страж' }],
    ...DUGOUTS.map((h, i): Fighter => [`Часовой ${i + 1}`, ...put(h, 0.95, 4.1), 'neutral', { sheet: 'Страж' }]),
  ],
  sheets,
  stairs: [],
  exits: [{ on: CAMP, at: '11.2,-24.2', label: 'Лесная дорога', dir: 45 }],
}
export default plan
