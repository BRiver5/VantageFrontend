/** Обстановка лагеря по тексту книги (с. 36–37) и деревья по плану. */
import type { Item } from '../plan'
import { candle, flat, mist, rug, small, waist } from '../strahd-village/kit'
import { TENT_ITEMS, WAGON_ITEMS } from './place'

const KINDS = ['07', '10', '09']
/** густая крона: не пройти; взгляд не держит, иначе игрок видел бы вместо деревьев чёрные пятна */
const wood = (xs: [number, number, number][]) =>
  xs.map(([x, y, d], i): Item => [`S:bush_${KINDS[i % 3]}a`, x, y, (i * 67) % 360, { name: 'Деревья', ft: 15, z: 5, size: [d, d], move: true }])
const shrub = (x: number, y: number, d: number): Item => ['S:bush_05a', x, y, (x * 50) % 360, { name: 'Куст', ft: 3, z: 3, size: [d, d] }]
/** лошадь мордой к воде */
const horse = (x: number, y: number, rot: number, dark = false): Item => [
  dark ? 'B:Horse_02' : 'B:Horse_01',
  x,
  y,
  rot,
  { name: 'Упряжная лошадь без уздечки', ft: 6, z: 4, scale: 0.72, move: true },
]
const log = (x: number, y: number, rot: number): Item => ['D:bench_7a', x, y, rot, { name: 'Скамья у костра', ft: 1, z: 2, size: [1.5, 0.42] }]
const barrel = (x: number, y: number, name = 'Бочонок вина'): Item => [
  'B:Barrel_Open_Water',
  x,
  y,
  0,
  { ...waist(name), size: [0.6, 0.6], tint: name === 'Бочонок вина' ? '#c98a8a' : undefined },
]
const crate = (ref: string, x: number, y: number, rot: number, name = 'Ящик'): Item => [`B:${ref}`, x, y, rot, { ...waist(name), scale: 0.75 }]

export const CAMP_ITEMS: Item[] = [
  ...TENT_ITEMS,
  ...WAGON_ITEMS,
  ...wood([
    [1.2, 7, 2.9],
    [5.2, 8.6, 1.5],
    [6.6, 8.9, 1.8],
    [7.8, 9.9, 1.7],
    [8.4, 11.1, 1.7],
    [0.4, 12, 2.2],
    [2.4, 12.4, 2.2],
    [4.3, 13.1, 2.2],
    [-0.2, 14.2, 2.2],
    [1.8, 14.4, 2.4],
    [3.8, 15.1, 2.4],
    [6.1, 14.6, 2.3],
    [0.6, 16.6, 2.6],
    [2.9, 17, 2.5],
    [5.3, 16.9, 2.4],
    [7.6, 16.5, 2.4],
    [15.6, 17.4, 2.5],
    [-0.4, 3.2, 1.9],
    [0.6, -1.4, 2.6],
    [3, -2.2, 2.4],
    [27.9, 16.6, 2.8],
    [25.6, 17.5, 2.2],
    [28.4, 13.6, 2.2],
  ]),
  shrub(9.6, 12.4, 0.9),
  shrub(23.6, 12.4, 1.1),
  shrub(25.6, 9.4, 1),
  shrub(10, 2.3, 0.8),
  shrub(22.6, 15.6, 1.2),
  mist(12.4, 0.4, 20, 5),
  mist(22, 0.6, 170, 6),
  mist(26.6, 11.2, 60, 5),
  mist(2.6, 10.2, 200, 4),
  mist(12, 17, 90, 4),

  // костёр: двенадцать вистани, вино и музыка
  ['B:Pit_Fire_03', 13.8, 9.4, 0, { name: 'Костёр', ft: 2, z: 2, scale: 1.15, light: 30, steady: true }],
  ['B:Smoke_02', 14.5, 8.7, 40, { ...flat('Дым костра'), z: 5, size: [1.8, 1.5], tint: '#cfc8c0' }],
  log(13.8, 7.2, 0),
  log(12, 10.6, 60),
  log(16, 10.4, 115),
  barrel(12.2, 12),
  barrel(16.9, 6.8),
  crate('Crate_Small_01', 12.8, 12.2, 15, 'Ящик с хлебом и сыром'),
  ['D:logs_1', 16.8, 8, 80, { ...waist('Дрова'), scale: 0.6 }],
  ['D:instrument_1a', 14.9, 7.2, 60, small('Скрипка', 0.5)],
  ['D:instrument_3a', 11.8, 9.4, 200, small('Мандолина', 0.6)],
  ['D:bottle_side_1a', 13, 8.1, 40, small('Бутылка', 0.8)],
  ['D:bottle_side_1b', 14.6, 10.9, 120, small('Бутылка', 0.8)],
  ['D:bottle_side_1c', 12.9, 10.5, 260, small('Бутылка', 0.8)],

  // добро у шатров
  crate('Crate_Small_02', 6.75, 6.2, 5),
  barrel(6.8, 6.9, 'Бочка с водой'),
  crate('Crate_Tarp_Small', 6.6, 2.6, 20, 'Узел под холстом'),
  barrel(20.2, 8.8, 'Бочка с водой'),
  crate('Crate_Mid_01', 20.2, 11.4, 95),
  ['D:logs_2', 20.9, 16, 10, { ...waist('Дрова'), scale: 0.5 }],
  crate('Crate_Cloth_Corner_01', 21.4, 13, 15, 'Ящик под холстом'),

  // восемь лошадей пьют из озера
  horse(14.8, 4.05, 86),
  horse(15.9, 4.1, 94, true),
  horse(17, 4.05, 88),
  horse(18.1, 4.15, 96, true),
  horse(24.9, 6, 128, true),
  horse(25.7, 6.6, 118),
  horse(26.7, 7, 112, true),
  horse(27.7, 7.3, 100),

  // шатёр Мадам Евы: красный полумрак, стол под чёрной тканью, хрустальный шар
  ['D:carpet_12a', 21.5, 6.3, 0, rug('Ковёр', [4.8, 2.9])],
  ['D:braziers_1a', 23.5, 5.3, 0, { name: 'Волшебное пламя', ft: 3, z: 3, size: [0.6, 0.6], light: 10, steady: true, tint: '#ff8a80' }],
  ['D:braziers_1a', 23.5, 7.3, 0, { name: 'Волшебное пламя', ft: 3, z: 3, size: [0.6, 0.6], light: 10, steady: true, tint: '#ff8a80' }],
  ['D:sidetable_1a', 21.7, 6.3, 0, { name: 'Низкий стол под чёрной тканью', ft: 2, z: 2, size: [1.05, 1.05], tint: '#3a3340' }],
  ['D:globe_2a', 21.7, 6.3, 0, { name: 'Хрустальный шар', z: 3, size: [0.5, 0.5], tint: '#d9c8ff' }],
  ['D:card_1a', 21.45, 6.65, 20, small('Карты таро', 0.8)],
  candle(20, 5.15, 6),
  crate('Crate_Mid_02', 20.2, 7.45, 0, 'Сундучок'),
  ['B:Blanket_Small_03', 20.7, 5.75, 10, { ...flat('Подушка'), scale: 1 }],
  ['B:Blanket_Small_02', 20.7, 6.9, 200, { ...flat('Подушка'), scale: 1 }],
]
