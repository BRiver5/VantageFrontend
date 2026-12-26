/** Обстановка тупика, лавки старьёвщика и галереи. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево. */
import { flat, junk, lamp, small, tall, waist } from '../alley/furniture'
import { chimney, ridge } from '../alley/houses'
import type { Item } from '../plan'

const lantern = (x: number, y: number, light = 15): Item => ['D:lantern_1c', x, y, 0, { name: 'Фонарь', z: 5, light, steady: true }]
const rags = (kind: string, x: number, y: number, rot: number): Item => [`D:clothing_rubble_${kind}`, x, y, rot, { ...flat('Рваньё'), z: 2 }]
const plank = (n: number, x: number, y: number, rot: number): Item => [`B:Broken_Plank_0${n}`, x, y, rot, { ...flat('Обломок доски'), z: 2 }]
const sacks = (x: number, y: number, rot: number, scale = 0.9): Item => ['B:Sack_Pile_01', x, y, rot, { name: 'Мешки с мусором', z: 3, ft: 3, scale }]
const rat = (x: number, y: number, rot: number, kind = 1): Item => [`B:Rat_0${kind}`, x, y, rot, { name: 'Крыса', z: 3, scale: 0.7 }]
const folded = (kind: number, x: number, y: number, rot = 0): Item => [`B:Cloth_Small_0${kind}`, x, y, rot, small('Поношенная одежда')]
const post = (x: number, y: number): Item => ['I:pillar_wood_2f', x, y, 0, { name: 'Столб галереи', ft: 15, move: true, size: [0.25, 0.25] }]

const ROOFTOPS: Item[] = [
  ...ridge(5.5, 0, 5.6, 5.4),
  ...ridge(4.1, 5.4, 4.1, 20.5),
  ...ridge(15.4, 0, 15.4, 5, true),
  ...ridge(22, 3, 34, 2),
  ...ridge(31.7, 11.6, 31.7, 20.5),
  chimney(4.1, 9.6),
  chimney(10.6, 16.4),
  chimney(16.6, 2.2),
  chimney(26.4, 3.4),
  chimney(31.7, 16),
  ['D:tree_11a', 31.9, 8, 40, { name: 'Дерево за стеной', ft: 25, z: 7, size: [3.6, 3.6] }],
]

/** куча под глухой стеной: в ней и прячется нимблрайт */
const HEAP: Item[] = [
  rags('1a', 27.6, 8.7, 30),
  rags('12a', 28.4, 9.8, 120),
  rags('16b', 26.4, 9.6, 200),
  rags('10a', 27.4, 10.2, 70),
  sacks(28.5, 8.2, 20),
  sacks(26.6, 8.1, 100, 0.8),
  junk('B:Broken_Crate_05', 28.6, 10.2, 10, 0.9, 'Разбитый ящик'),
  junk('B:Broken_Crate_01', 25.6, 10.3, 200, 0.85, 'Разбитый ящик'),
  junk('B:Barrel_Broken_01', 25.4, 8.2, 40, 0.8, 'Разбитая бочка'),
  junk('B:Crate_Cloth_Covered_01', 26.8, 7.9, 12, 1.1, 'Рогожа'),
  ['D:broken_door_1b', 24.2, 9.3, 60, { name: 'Выломанная дверь', z: 2, scale: 0.6, flat: true }],
  ['B:Chair_Broken_01', 25.1, 9.4, 130, { name: 'Сломанный стул', z: 3, scale: 0.8 }],
  ['D:broken_plates_11aa', 26.2, 10.2, 0, { ...flat('Битая посуда'), z: 2, scale: 0.6 }],
  plank(2, 27, 9.6, 30),
  plank(5, 24.8, 8.7, 100),
  ['B:Sack_Pile_02', 27.8, 10.4, 30, { name: 'Мешки с мусором', z: 3, ft: 3, scale: 0.9 }],
  ['B:Sack_Pile_02', 28.7, 9.1, 100, { name: 'Мешки с мусором', z: 3, ft: 3, scale: 0.8 }],
  ['D:broken_cabinet_1b', 26.2, 9, 80, { name: 'Развалившийся шкаф', z: 2, ft: 2, scale: 0.6 }],
  ['B:Cloth_Fall_Square_01', 27.7, 9.1, 70, { ...flat('Рогожа, из-под неё блестит глаз'), z: 2, size: [1.1, 1.6], tint: '#a08f70' }],
  ['D:broken_beam_1a', 26.9, 10.5, 80, { name: 'Гнилая балка', z: 2, scale: 0.7 }],
  ['B:Broken_Stool_01', 24.8, 10, 40, { name: 'Сломанный табурет', z: 3, scale: 0.8 }],
  rags('14b', 28.7, 7.6, 60),
  rat(23.9, 8.3, 200),
  rat(25.9, 9, 60, 3),
]

const YARD: Item[] = [
  ['D:stairs_1ca', 9, 9, 0, { ...flat('Лестница на галерею'), size: [1.15, 3.9] }],
  post(11.2, 6.5),
  post(14.7, 6.3),
  post(18.2, 7.3),
  post(22, 7.3),
  post(25.8, 7.3),
  // укрытия по дороге к куче
  junk('B:Crate_02', 13.2, 11.6, 14, 0.9),
  junk('B:Crate_Mid_01', 12.4, 11.3, 5, 0.6),
  junk('I:barrel_4d', 10.4, 10.7, 0, 0.8, 'Бочка'),
  ['D:cart_2a', 16.4, 9.2, 25, { ...waist('Тележка старьёвщика'), scale: 0.9 }],
  junk('B:Crate_Cloth_Covered_01', 20.2, 9.6, 8, 1, 'Рогожа'),
  junk('B:Crate_Mid_04', 21.1, 9.9, 20, 0.6),
  junk('I:barrel_4d', 19.8, 6.8, 0, 0.75, 'Бочка с дождевой водой'),
  junk('B:Crate_Large_01', 18, 13.6, 4, 0.9),
  sacks(15.2, 13.6, 40, 0.8),
  ['D:sewer_1aa', 13.6, 8.6, 0, flat('Слив: слишком узкий')],
  ['B:Debris_Wood_Pile_10', 12, 8.4, 30, { ...flat('Мусор'), scale: 0.7 }],
  ['B:Debris_Wood_Pile_10', 22.6, 8.7, 110, { ...flat('Мусор'), scale: 0.6 }],
  plank(3, 15.6, 16.2, 70),
  rags('14b', 17.6, 10.9, 0),
  rat(11.4, 9.8, 120),
  lamp(12.6, 5.5, 0),
  lantern(23.2, 10.2, 10),
  // улица
  lamp(13.4, 21, 0),
  lamp(6, 21, 0),
  lamp(30, 21, 0),
  ['B:Shop_Sign', 24.9, 21.1, 0, { name: 'Вывеска: «Старое платье»', z: 5, scale: 0.9 }],
  ['D:bench_1b', 9.6, 21.2, 0, { ...waist('Скамья'), scale: 0.8 }],
  ['D:flower_pot_1a', 7.6, 21.1, 0, { name: 'Цветы в кадке', z: 3 }],
  junk('B:Crate_Closed', 19.2, 21.2, 5, 0.8),
  junk('I:barrel_4d', 27.9, 21.1, 0, 0.7, 'Бочка'),
]

const SHOP: Item[] = [
  ['B:Counter_01', 25.6, 17.6, 90, { ...waist('Прилавок'), size: [2.6, 0.75] }],
  lantern(25.6, 16.8),
  folded(1, 25.6, 17.6),
  folded(2, 25.6, 18.3, 90),
  ['D:shelf_4a', 28.9, 17.8, 90, { ...tall('Полка с сапогами'), size: [2.6, 0.5] }],
  ['D:chair_2a', 27.4, 17.6, 90, { name: 'Стул хозяина', z: 3, scale: 0.8 }],
  ['I:table_1a', 20.6, 17.4, 0, { ...waist('Стол с одеждой'), size: [1.5, 1] }],
  folded(3, 20.2, 17.3, 10),
  folded(1, 20.7, 17.5, 80),
  folded(2, 21.1, 17.2, 200),
  ['I:table_1a', 20.6, 19.3, 0, { ...waist('Стол с одеждой'), size: [1.5, 1] }],
  folded(2, 20.3, 19.3),
  folded(1, 20.9, 19.2, 40),
  ['D:shelf_4a', 26.8, 15.8, 0, { ...tall('Полка с платьем'), size: [2.8, 0.5] }],
  ['B:Carpet_Cloth_Square_02', 23.2, 18.6, 2, { ...flat('Вытертый ковёр'), z: 0, size: [2, 2.8] }],
  // склад: чужие плащи; один отсюда и украли
  lantern(21.6, 13.4, 15),
  ['D:shelf_4a', 28.8, 13.2, 90, { ...tall('Полка'), size: [2.8, 0.5] }],
  rags('1a', 23.4, 12.4, 0),
  rags('12a', 24.6, 13.4, 80),
  rags('16b', 26, 12.6, 160),
  ['B:Crate_02', 27.6, 14.7, 6, { ...waist('Ящик тряпья'), size: [0.9, 0.9] }],
  ['B:Crate_02', 26.6, 14.75, 0, { ...waist('Ящик тряпья'), size: [0.8, 0.8] }],
  ['B:Sack_Pile_01', 19.7, 14.4, 0, { ...waist('Мешки тряпья'), scale: 0.9 }],
  ['I:barrel_4d', 19.8, 12.4, 0, { ...waist('Чан для стирки'), size: [0.9, 0.9] }],
  ['D:chest_7a', 25.4, 11.5, 0, { ...waist('Сундук'), scale: 0.9 }],
]

export const ALLEY_ITEMS: Item[] = [...ROOFTOPS, ...HEAP, ...YARD, ...SHOP]

export const GALLERY_ITEMS: Item[] = [
  ...ROOFTOPS,
  ...ridge(24, 10.8, 24, 20.5),
  chimney(21.8, 16.8),
  ['D:stairs_1ca', 9, 9, 0, { ...flat('Лестница во двор'), size: [1.15, 3.9] }],
  ['D:flower_pot_1a', 13.4, 5.5, 0, { name: 'Цветы в кадке', z: 3 }],
  ['D:flower_pot_1a', 20.6, 6.5, 0, { name: 'Цветы в кадке', z: 3 }],
  ['D:bench_1b', 16.4, 5.4, 0, { name: 'Скамейка', z: 3, ft: 2, scale: 0.8 }],
  junk('I:barrel_4d', 24.4, 6.5, 0, 0.6, 'Бочонок'),
  junk('B:Crate_Mid_01', 28.7, 6.4, 8, 0.65),
  folded(1, 23.4, 7.3, 90),
  folded(2, 26.6, 7.3, 90),
  folded(3, 12.4, 6.5, 90),
  lantern(18.7, 5.4),
  lantern(27.4, 6.3, 10),
  ['B:Rat_01', 14.9, 5.6, 80, { name: 'Крыса', z: 3, scale: 0.6 }],
]
