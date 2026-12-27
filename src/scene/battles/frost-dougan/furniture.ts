/**
 * Обстановка окраины: дома рыбаков, камни, лодки и лунки. В домах 0° – спинка к северной стене дома, дальше по часовой.
 */
import type { Item, Look } from '../plan'
import { furnish, HEART, HOUSES, PIER, put, read, STONES, type House, type XY } from './place'

const flat = (name: string, more: Look = {}): Look => ({ name, flat: true, z: 1, ...more })
const small = (name: string, more: Look = {}): Look => ({ name, z: 4, ...more })
const waist = (name: string, more: Look = {}): Look => ({ name, ft: 3, move: true, ...more })
const tall = (name: string, more: Look = {}): Look => ({ name, ft: 7, move: true, ...more })

const hearth = (x: number, y: number, rot: number, light = 15): Item => ['D:fireplace_4b', x, y, rot, tall('Очаг', { scale: 0.85, light, steady: true })]
const bed = (n: string, x: number, y: number, rot: number, name = 'Кровать'): Item => [`I:bed_${n}`, x, y, rot, { name, ft: 2, scale: 0.85 }]
const chair = (x: number, y: number, rot: number): Item => ['D:chair_2a', x, y, rot, { name: 'Стул', ft: 2 }]
const table = (x: number, y: number, rot = 0): Item => ['B:Table_Rectangle_01', x, y, rot, waist('Стол', { scale: 0.85 })]
const chest = (x: number, y: number, rot: number, name = 'Сундук'): Item => ['D:chest_4ba', x, y, rot, waist(name, { scale: 1.1 })]
const barrel = (x: number, y: number, name = 'Бочка'): Item => ['I:barrel_3a', x, y, 0, waist(name)]
const hide = (x: number, y: number, rot: number, scale = 1.2): Item => ['B:Blanket_Animal_Hide_02', x, y, rot, flat('Шкура', { z: 0, scale })]
const net = (n: number, x: number, y: number, rot = 0): Item => [`B:Fish_Net_0${n}`, x, y, rot, small('Рыбацкая сеть', { scale: 1.3 })]
const plate = (x: number, y: number): Item => ['D:plate_1a', x, y, 0, small('Пустая тарелка', { z: 5, scale: 0.8 })]
const shelf = (x: number, y: number, rot: number): Item => ['D:shelf_1b', x, y, rot, tall('Полка', { scale: 0.8 })]

/** менгиры стоят узкой стороной к середине */
const STONE_LOOKS = [41, 35, 42, 41, 36, 35, 41]
const stones = STONES.map(([x, y], i): Item => {
  const turn = (Math.atan2(y - HEART[1], x - HEART[0]) * 180) / Math.PI
  return [`W:rock_stone_${STONE_LOOKS[i % 7]}`, x, y, turn, tall('Камень Трууна', { ft: 12, scale: 0.95, z: 5 })]
})
const boat = (x: number, y: number, rot: number, scale = 1, name = 'Лодка, вытащенная на берег'): Item => ['D:rowboata', x, y, rot, waist(name, { scale })]
const tree = (x: number, y: number, n: string, scale: number, rot = 0): Item => [`S:${n}`, x, y, rot, { name: 'Дерево', ft: 15, z: 5, scale }]
const rock = (n: number, x: number, y: number, scale: number, rot = 0): Item => [`W:rock_stone_${n}`, x, y, rot, waist('Валун', { scale })]

/** следы вдоль линии; волчьи крупнее и идут по одной лапе */
const prints = (pts: string, step: number, scale: number, wide: number, name: string): Item[] => {
  const p = read(pts)
  return p.slice(1).flatMap(([x, y], i) => {
    const [a, b] = p[i]
    const d = Math.hypot(x - a, y - b)
    const [u, v] = [(x - a) / d, (y - b) / d]
    return Array.from({ length: Math.round(d / step) }, (_, k): Item => {
      const s = k % 2 ? wide : -wide
      return ['D:ShadowFullCircleVSmall30', a + u * k * step - v * s, b + v * k * step + u * s, 0, flat(name, { scale })]
    })
  })
}

const lantern = (h: House, x: number, y: number, light = 6): Item => [
  'D:lantern_1c',
  ...put(h, x, y),
  h.turn + 90,
  small('Фонарь у двери', { z: 6, light, steady: true, scale: 1.2 }),
]
const [PIER_A, PIER_B] = read(PIER)
const alongPier = (t: number, off: number): XY => {
  const [dx, dy] = [PIER_B[0] - PIER_A[0], PIER_B[1] - PIER_A[1]]
  const l = Math.hypot(dx, dy)
  return [PIER_A[0] + dx * t - (dy / l) * off, PIER_A[1] + dy * t + (dx / l) * off]
}

export const ITEMS: Item[] = [
  // камни
  ...stones,
  ['W:rock_stone_42', ...HEART, 20, tall('Двадцатый камень', { ft: 15, scale: 1.25, z: 5 })],
  ['B:Crate_Open_Contents_Fish', HEART[0] + 1.6, HEART[1] - 1.6, 20, small('Рыба, которую носят камню')],
  ['I:fish_10f', HEART[0] - 0.3, HEART[1] - 1.8, 70, small('Рыба, которую носят камню', { scale: 0.6 })],
  ['I:fish_10f', HEART[0] + 0.5, HEART[1] - 2.1, 110, small('Рыба, которую носят камню', { scale: 0.55 })],

  // дом Хильды: две пустые детские кровати
  ...furnish(HOUSES.hilda, [
    hearth(1.6, -2.1, 0),
    table(1.7, 0.6, 90),
    chair(0.5, 0.6, 270),
    chair(2.9, 0.6, 90),
    plate(1.2, 0.6),
    plate(2.2, 0.6),
    hide(1.6, -0.9, 15),
    chest(3.6, -1.9, 90, 'Сундук: сапоги покойного мужа'),
    bed('1e', -3.3, -1.5, 0, 'Кровать Хильды'),
    bed('1b', -1.95, -1.5, 0, 'Пустая кровать Сильи'),
    bed('1c', -2.95, 1.9, 90, 'Пустая кровать Финна'),
  ]),
  // сетевязы
  ...furnish(HOUSES.nets, [
    hearth(0.6, -3.5, 0),
    net(1, 1.9, 2.7),
    net(2, 2.2, 1.7, 40),
    net(4, 1.4, 3.3, 90),
    table(0.4, 0.1),
    chair(-0.6, 0.1, 270),
    chair(1.4, 0.1, 90),
    ['B:Fishin_pole', 2.5, -0.6, 0, small('Удочка')],
    bed('2e', -2.1, -2.9, 0),
    ['D:shelf_1b', -2.4, 1.2, 270, tall('Полка', { scale: 0.8 })],
    hide(0.5, -1.9, 40),
  ]),
  // дом у берега
  ...furnish(HOUSES.shore, [
    hearth(0.3, -3.4, 0),
    bed('1a', 2, -2.5, 0),
    bed('2b', 2, 2.7, 180),
    table(-0.4, -0.6),
    chair(-1.4, -0.6, 270),
    chair(0.6, -0.4, 90),
    plate(-0.4, -1),
    barrel(-2.2, 3.4, 'Бочка солёной рыбы'),
    ['I:fish_barrel_1b', -1.2, 3.4, 0, waist('Бочка рыбы')],
    chest(-2.3, -3.1, 270),
    hide(0.4, 1.3, 70, 1.4),
  ]),
  // коптильня
  ...furnish(HOUSES.smoke, [
    ['I:fish_rack_1a', -1.6, -0.9, 0, tall('Рыба на жердях', { scale: 0.9 })],
    ['I:fish_rack_1a', 1.3, -1, 0, tall('Рыба на жердях', { scale: 0.9 })],
    ['I:fish_barrel_1b', -2.4, 1.6, 0, waist('Бочка рыбы')],
    ['I:fish_barrel_1a', -1.4, 1.7, 40, waist('Бочка рыбы')],
    ['B:Light_Brazier_04', 2.3, 1.4, 0, waist('Коптильная жаровня', { light: 10, steady: true })],
  ]),
  // дом у переулка
  ...furnish(HOUSES.lane, [
    hearth(0.7, -3.1, 0),
    bed('2d', -2.1, -2.4, 0),
    table(0.8, 0.6),
    chair(-0.2, 0.6, 270),
    chair(1.8, 0.6, 90),
    ['B:Rack_Tanning_Small_01', 1.8, 2.9, 180, waist('Рама со шкурой')],
    chest(2.4, -1.2, 90),
    hide(0.7, -1.6, 10),
  ]),
  // западный дом
  ...furnish(HOUSES.west, [
    hearth(-0.4, -3.3, 0),
    bed('1d', -2.7, -2.5, 0),
    bed('1e', 2.6, -2.5, 0),
    table(-0.5, 0.5, 90),
    chair(-0.5, -0.5, 0),
    chair(-0.5, 1.5, 180),
    shelf(-3, 1.4, 270),
    barrel(-2.8, 3.2),
    net(3, -1.8, 3.2, 20),
    ['B:Rug_Bear_03', 0, -1.6, 0, flat('Шкура белого медведя', { z: 0, scale: 0.8 })],
  ]),
  // дровяник
  ...furnish(HOUSES.shed, [
    ...[-0.95, -0.7, -0.45, -0.2, 0.05, 0.3, 0.55, 0.8].map((x, i): Item => [`I:firewood_${(i % 2) + 2}a`, x, -0.95, 0, waist('Поленница')]),
    ['D:weapon_5a', 0.8, 0.6, 30, small('Топор')],
  ]),
  lantern(HOUSES.hilda, 3.7, 3.25),
  lantern(HOUSES.nets, 0.6, 4.6),
  lantern(HOUSES.lane, -3.4, 2.8),

  // у домов
  ['I:fish_rack_1a', 34.8, 19.4, 10, tall('Рыба вялится на морозе')],
  ['I:fish_rack_1a', 43.4, 14.2, 330, tall('Рыба вялится на морозе')],
  ['B:Rack_Tanning_01', 13.6, 12, 280, waist('Рама со шкурой')],
  ['I:crate_2a', 27.8, 17.6, 15, waist('Ящик', { scale: 1.1 })],
  barrel(28.2, 18.8),
  net(2, 53.4, 21.2, 30),
  ...[0, 0.5, 1].map((d): Item => ['I:firewood_3a', 18.6 + d * 0.6, 18.9, 90, waist('Дрова', { scale: 1.2 })]),

  // берег, лодки и причал
  boat(55.6, 31, 100),
  boat(56, 35.2, 78),
  boat(55.4, 43.6, 95),
  ['D:canoe_1a', 54.6, 39.4, 88, waist('Каяк', { scale: 0.9 })],
  net(1, 53, 33),
  net(4, 57.2, 41, 60),
  boat(...alongPier(0.72, 3), 138, 2, 'Обледенелый кильбот'),
  boat(...alongPier(0.42, -3.1), 138, 2, 'Обледенелый кильбот'),
  barrel(63.2, 4.2),
  ['I:crate_3a', 72.6, 10.2, 40, waist('Ящик', { scale: 1.1 })],
  net(3, 67.4, 8.6, 20),

  // у лунок
  ...(
    [
      [66.8, 38.9],
      [74.6, 34.6],
      [69.6, 46.9],
      [65.4, 51.8],
      [74.4, 42.7],
    ] as const
  ).flatMap(([x, y], i): Item[] => [
    ['D:bucket_2a', x, y, 0, small('Ведро')],
    ['B:Fishin_pole', x + (i % 2 ? -0.9 : 1), y - 0.8, i * 70, small('Удочка')],
    ...(i % 2 ? [] : [['I:fish_11f', x + 0.7, y + 0.5, i * 50, small('Тупоголовая форель', { scale: 0.5 })] as Item]),
  ]),

  // следы волков: от камней на запад
  ...prints('26,27 22.6,28 18,28.6 13,27.4 7.4,28.6', 0.75, 0.9, 0.3, 'Волчий след'),
  ...prints('3.8,32.4 1.4,35 0.4,36.4', 0.75, 0.9, 0.3, 'Волчий след'),
  ...prints('18.4,38.6 14.8,35.8 10.6,30.2 7.4,27.6 2.4,25.4', 0.75, 0.9, 0.3, 'Волчий след'),

  tree(39.4, 27.4, 'dead_snow_tree_07', 0.75, 40),
  tree(46.4, 35.4, 'tree_snow_10', 0.75),
  tree(43.2, 45.8, 'tree_snow_12', 0.8, 70),
  tree(47.8, 50.4, 'tree_snow_06', 0.9, 20),
  tree(39.2, 52.2, 'dead_snow_tree_09', 0.7, 100),
  tree(3, 18.6, 'tree_snow_14', 0.7),
  tree(16.4, 3.4, 'tree_snow_11', 0.8, 30),
  tree(22.4, 5, 'dead_snow_tree_08', 0.6, 200),
  tree(6.4, 21, 'dead_snow_tree_10', 0.55, 10),
  rock(30, 50.6, 41.6, 1.4),
  rock(22, 41.4, 38, 1.6, 40),
  rock(25, 61.2, 22.4, 1.7, 90),
  rock(24, 38.6, 24.4, 1.4),
]
