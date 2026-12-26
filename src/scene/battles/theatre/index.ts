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
const stones = (x: number, y: number, rot: number): Item => ['B:Debris_Stone_Pile_03', x, y, rot, { ...flat('Камни'), scale: 0.7 }]

export default theatre({
  title: '«Розовый фламф»',
  darkness: 0.2,
  street: ['I:patterns/normal/cobbles_1c'],
  items: comedy,
  tunnel: [
    ['I:ladder_1b', 24.4, 9, 90, { name: 'Деревянная лестница, 30 футов', z: 3, size: [0.75, 0.95] }],
    ...[20.5, 14.5, 8.5].flatMap((x): Item[] => [
      ['D:pillar_stone_1b', x, 7.35, 0, { name: 'Полуколонна', ft: 15, move: true, size: [0.6, 0.6] }],
      ['D:pillar_stone_1b', x, 10.65, 0, { name: 'Полуколонна', ft: 15, move: true, size: [0.6, 0.6] }],
    ]),
    web(3.6, 7.6, 0),
    web(22.5, 10.5, 180),
    web(22.5, 7.5, 90),
    stones(17.4, 8, 20),
    stones(11.2, 10.2, 130),
    stones(6.4, 8.1, 70),
  ],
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
