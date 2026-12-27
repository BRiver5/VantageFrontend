/**
 * Деревня Баровия («Проклятие Страда», глава 3). План книги нарисован по 40 футов на клетку, поэтому на карте только его
 * середина, но в боевом масштабе: площадь, таверна E2, лавка E1, дом Мэри E3 и ещё четыре дома, где есть с кем встретиться.
 * Особняк E4, церковь E5, кладбище E6 и Дом смерти E7 лежат за краями карты, туда ведут стрелки.
 */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import type { BattlePlan, Fighter } from '../plan'
import { STREET_ITEMS, UPPER_ITEMS } from './furniture'
import { ROOMS, STREET, UPPER, WALLS } from './houses'
import { box } from './kit'

const foe = (label: string, sheet: string, x: number, y: number): Fighter => [label, x, y, 'enemies', { sheet }]
const local = (label: string, x: number, y: number, sheet = 'Обыватель Баровии', on = STREET): Fighter => [label, x, y, 'neutral', { sheet, on }]
const FIGHTERS: Fighter[] = [
  ['Воин', 7.6, 13.3, 'party'],
  ['Плут', 7.6, 14.4, 'party'],
  ['Жрица', 6.4, 13.3, 'party'],
  ['Волшебник', 6.4, 14.4, 'party'],
  // таверна
  local('Исмарк', 24.3, 2.5, 'Исмарк Колянович'),
  local('Арик', 22.4, 0.2),
  local('Аленка', 15.6, 3.2, 'Шпион Вистани'),
  local('Мирабель', 13.6, 2.4, 'Шпион Вистани'),
  local('Сорвия', 15.1, 1.2, 'Шпион Вистани'),
  local('Посетитель 1', 16.5, -2),
  local('Посетитель 2', 17.8, -2),
  // лавка
  local('Бильдрат', 18.6, 22.5),
  local('Парривимпл', 13.6, 20.8, 'Парривимпл'),
  // дом Мэри
  local('Безумная Мэри', 10.7, 35.6, 'Безумная Мэри', UPPER),
  // дома, где лучше не открывать двери
  ...(
    [
      [-0.8, 9.9],
      [0.1, 7.9],
      [0.2, 11.1],
      [2.6, 10.6],
      [4.7, 8.6],
    ] as const
  ).map(([x, y], i): Fighter => [`Рой крыс ${i + 1}`, x, y, 'enemies', { sheet: 'Рой крыс', hidden: true }]),
  ...(
    [
      [30.6, 18],
      [33.6, 15.9],
      [30.4, 20.2],
      [33.2, 20.6],
      [33.4, 22],
    ] as const
  ).map(([x, y], i) => foe(`Зомби ${i + 1}`, 'Зомби Страда', x, y)),
  // печенье: старуха уже уводит мальчика
  foe('Морганта', 'Морганта', 7.2, 25.2),
  local('Мать Лукьяна', 4.7, 25.7),
  local('Отец Лукьяна', 4.4, 24.3),
]

const plan: BattlePlan = {
  title: 'Деревня Баровия',
  scene: { campaign: 'strahd', act: 2 },
  cols: 40,
  rows: 54,
  offset: [2, 10],
  levels: [
    { id: STREET, name: 'Улица', bottom_ft: 0, top_ft: 12 },
    { id: UPPER, name: 'Второй этаж', bottom_ft: 12, top_ft: 26 },
  ],
  darkness: 0.45,
  seed: 1492,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [STREET]: STREET_ITEMS, [UPPER]: UPPER_ITEMS },
  fighters: FIGHTERS,
  sheets,
  stairs: [
    ['Наверх, к Мэри', box(15, 35.95, 1.3, 0.75), STREET, UPPER],
    ['Вниз', box(15, 37.1, 1.3, 0.8), UPPER, STREET],
  ],
  exits: [
    { on: STREET, at: '-1.2,13.6', label: 'На запад', dir: 270 },
    { on: STREET, at: '37.2,13.4', label: 'К Дому смерти', dir: 90 },
    { on: STREET, at: '-1.2,-4', label: 'К церкви', dir: 0 },
    { on: STREET, at: '9.4,-9.2', label: 'На север', dir: 0 },
    { on: STREET, at: '20,-9.2', label: 'На север', dir: 0 },
    { on: STREET, at: '37.2,-1.4', label: 'На восток', dir: 90 },
    { on: STREET, at: '6.9,43.1', label: 'К бургомистру', dir: 180 },
    { on: STREET, at: '35.2,43.1', label: 'Окраина', dir: 180 },
    { on: STREET, at: '23.3,43.1', label: 'Задворки', dir: 180 },
    { on: STREET, at: '4.7,10.5', label: 'Крысы', dir: 270, secret: true },
    { on: STREET, at: '31,16', label: 'Зомби', dir: 180, secret: true },
    {
      on: STREET,
      at: '24.2,16.8',
      label: 'Пустой дом',
      dir: 180,
      secret: true,
    },
    { on: STREET, at: '6.6,35.4', label: 'Плач сверху', dir: 90 },
  ],
}
export default plan
