/** Весна: «Розовый фламф», комедия про полуросликов; под гримёркой тайный люк в ход к Хранилищу Драконов */
import type { Item } from '../plan'
import { flat, waist } from './furniture'
import { folk, party, theatre } from './place'

/** кухня полуросликов: стол, табуреты, корзины чудо-ягод */
const comedy: Item[] = [
  ['D:table_10c', 19.2, 12.4, 105, { ...waist('Стол полуросликов'), size: [1.1, 0.7] }],
  ['D:stool_3b', 19.6, 11.6, 0, { name: 'Табурет', scale: 0.8 }],
  ['D:stool_3b', 19.9, 12.8, 0, { name: 'Табурет', scale: 0.8 }],
  ['D:stool_3b', 18.8, 13.3, 0, { name: 'Табурет', scale: 0.8 }],
  ['D:fruit_basket_4a', 19.2, 12.3, 15, { name: 'Чудо-ягоды', z: 4, scale: 0.7 }],
  ['D:fruit_basket_3b', 19.1, 9.6, 0, { ...waist('Чудо-ягоды'), scale: 0.9 }],
  ['I:barrel_apples_1b', 19.1, 10.4, 0, { ...waist('Чудо-ягоды'), scale: 0.9 }],
  ['D:carpet_10a', 18.9, 6.3, 0, { ...flat('Половик'), scale: 0.9 }],
  ['D:sack_4b', 19.3, 7.4, 0, { name: 'Мешок краденого', z: 3 }],
  // люк закрыт волшебным замком; что под сундуком, не знает никто
  ['D:hatch_2b', 24.4, 9, 0, { ...flat('Люк'), size: [0.68, 0.68] }],
  ['D:chest_5aa', 24.4, 8.95, 0, { ...waist('Сундук со старыми костюмами'), size: [0.95, 0.75] }],
]
const web = (x: number, y: number, rot: number): Item => ['D:web_02', x, y, rot, { ...flat('Паутина'), z: 5, scale: 0.9 }]
const litter = (ref: string, x: number, y: number, rot: number, name = 'Камни', scale = 1): Item => [ref, x, y, rot, { ...flat(name), scale }]
const column = (x: number, y: number): Item => ['D:pillar_stone_1b', x, y, 0, { name: 'Полуколонна', ft: 15, move: true, size: [0.6, 0.6] }]
/** каменные стражи стоят в нишах между колоннами лицом к проходу */
const guard = (x: number, north: boolean): Item => [
  'D:statue_27a',
  x,
  north ? 7.62 : 10.38,
  north ? 0 : 180,
  { name: 'Каменный страж', ft: 8, move: true, scale: 0.95, tint: '#b9b6b4' },
]
const brazier = (x: number, y: number, lit = false): Item =>
  lit
    ? ['B:Light_Brazier_04', x, y, 0, { name: 'Жаровня: тлеют угли', ft: 3, scale: 0.7, light: 10, steady: true }]
    : ['B:Light_Brazier_03', x, y, 0, { name: 'Погасшая жаровня', ft: 3, scale: 0.7 }]

/** ход к Хранилищу: чем дальше от театра, тем целее; угли у дверей тлеют до сих пор */
const passage: Item[] = [
  ['I:ladder_1b', 24.4, 9, 90, { name: 'Деревянная лестница, 30 футов', z: 3, size: [0.75, 0.95] }],
  ...[7.6, 12.2, 16.8].map((x): Item => ['B:Carpet_Runner_Flourish_01', x, 9, 90, { ...flat('Истлевшая дорожка'), size: [1.2, 4.4], tint: '#dccfcf' }]),
  ...[20.5, 14.5, 8.5].flatMap((x) => [column(x, 7.35), column(x, 10.65)]),
  guard(17.5, true),
  guard(11.5, true),
  guard(11.5, false),
  guard(5.6, true),
  guard(5.6, false),
  // шестой страж рухнул и завалил полпрохода
  ['D:statue_27a', 17.3, 10.1, 235, { ...waist('Упавший страж'), scale: 0.95, tint: '#a5a2a0' }],
  litter('B:Debris_Stone_Block_Pile_01', 18.3, 10.4, 10),
  litter('B:Debris_Stone_Block_Pile_03', 16.4, 9.5, 80),
  litter('B:Debris_Stone_Block_Pile_04', 17.9, 9.4, 140),
  litter('B:Debris_Stone_Block_Pile_05', 16.2, 10.6, 200),
  litter('B:Debris_StoneWall_10', 21.6, 7.5, 15),
  litter('B:Debris_Stone_Pile_03', 13.2, 7.6, 70),
  litter('B:Debris_Stone_Pile_03', 10.1, 10.5, 160),
  brazier(19, 7.5),
  brazier(13, 10.5),
  brazier(3.65, 7.6, true),
  brazier(3.65, 10.4, true),
  // прежние искатели клада
  litter('B:Skeleton_14', 15, 8.1, 300, 'Скелет в доспехе', 0.75),
  litter('B:Skeleton_06', 21.7, 10.2, 40, 'Скелет', 0.75),
  litter('B:Skeleton_05', 9.8, 8.2, 30, 'Череп'),
  litter('B:Skeleton_04', 10.2, 8.5, 70, 'Кость'),
  litter('B:Torch_01', 14.2, 9.1, 110, 'Обгоревший факел'),
  litter('B:Tool_Shovel', 22.3, 9.9, 30, 'Лопата'),
  ['I:barrel_4d', 21.4, 7.5, 0, { name: 'Гнилая бочка', ft: 3, size: [0.6, 0.6], tint: '#8f867c' }],
  web(22.5, 10.5, 180),
  web(22.5, 7.5, 90),
  web(9, 10.5, 270),
]

export default theatre({
  title: '«Розовый фламф»',
  darkness: 0.2,
  street: ['I:patterns/normal/cobbles_1c'],
  items: comedy,
  tunnel: passage,
  fighters: [
    ...party('2.5,8.5 2.5,9.5 1.6,8.5 1.6,9.5'),
    folk('Иокаста Дальяно', 4.4, 8.5),
    folk('Кассир 1', 4.7, 4),
    folk('Кассир 2', 4.7, 13),
    folk('Импресарио', 8.9, 3.5),
    folk('Желанчик', 20.2, 4.2, 'Волшебный дракончик (Фиолетовый)'),
    folk('Ялик Илтизмар', 23.7, 11.1, 'Бард'),
    folk('Полурослик 1', 18.7, 5.6),
    folk('Полурослик 2', 18.8, 7.1),
    folk('Полурослик 3', 18.6, 11.6),
    folk('Постановщик', 20.2, 9),
  ],
})
