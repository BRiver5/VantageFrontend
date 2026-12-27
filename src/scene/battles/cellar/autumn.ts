/** Осень: отряд Занатара. Гоблины у бойниц, Торвин чинит бехолдера, Когрстрод сидит в каменном кресле */
import type { Fighter, Item } from '../plan'
import { cot, flat, lantern, small, waist } from './furniture'
import { cellar, party } from './place'

const bottle = (x: number, y: number, rot: number): Item => ['D:bottle_side_1a', x, y, rot, { name: 'Пустая бутылка', flat: true, z: 2, scale: 0.8 }]
const tool = (ref: string, name: string, x: number, y: number, rot: number, scale = 0.6): Item => [ref, x, y, rot, { ...small(name), scale }]
/** стеклянные глаза на концах обручей */
const eye = (x: number, y: number): Item => ['B:Jar_Eyeball_Small', x, y, 0, { name: 'Глаз с резьбой', z: 5, size: [0.26, 0.26] }]

const TROGS: Fighter[] = '1.5,3.5 4.4,1.4 3.5,4.5 6.5,1.6 1.5,6.5 4.5,6.6 10.5,6.5'.split(' ').map((p, i) => {
  const [x, y] = p.split(',').map(Number)
  return [`Троглодит ${i + 1}`, x, y, 'enemies', { sheet: 'Троглодит', hidden: true }]
})

export default cellar({
  title: 'Убежище в подвалах',
  darkness: 0.35,
  items: [
    // механический бехолдер лежит на боку, вокруг детали
    ['M:orrery_2c', 8.4, 13.2, 70, { ...waist('Механический бехолдер'), scale: 0.95, tint: '#d9b27a' }],
    ['B:Jar_Eyeball_Small', 8.4, 13.2, 0, { name: 'Главный глаз', z: 4, size: [0.65, 0.65] }],
    eye(7.75, 12.5),
    eye(9.1, 12.6),
    eye(9.2, 13.8),
    eye(7.6, 13.95),
    eye(6.6, 12.4),
    ['D:gear_3a', 7.1, 14.5, 0, { name: 'Шестерня', z: 3, size: [0.5, 0.5], tint: '#c2a58c' }],
    ['D:gear_7a', 6.45, 14.55, 30, { name: 'Шестерня', z: 3, size: [0.6, 0.6], tint: '#b5b2ab' }],
    ['D:desk_1b', 6.8, 11.45, 0, { ...waist('Верстак Торвина'), scale: 0.65 }],
    tool('D:weapon_6c', 'Отвёртка', 6.7, 11.4, 80),
    lantern(9.5, 11.5, 15),
    // бойницы и пост
    ['B:Weapon_Arrow_Bucket_01', 14.4, 12.5, 0, small('Стрелы')],
    ['D:sack_1c', 14.4, 16.5, 20, { name: 'Мешок', z: 3 }],
    cot(16.3, 16.5, 90),
    lantern(14.4, 15.4),
    // полуогр и шесть бутылок
    cot(19.4, 12.9, 0, [0.95, 1.6]),
    bottle(18.3, 12.5, 30),
    bottle(18.6, 14.6, 100),
    bottle(18.2, 13.1, 200),
    bottle(19.5, 14.6, 250),
    bottle(17.7, 14.7, 330),
    bottle(18.8, 12.3, 160),
    lantern(19.7, 14.2, 5),
    // каменное кресло на помосте над водой
    ['B:pillar_stone_15', 10.5, 16.75, 0, { ...flat('Каменный помост'), size: [1.5, 1.3] }],
    ['M:throne_1e', 10.5, 16.5, 0, { name: 'Каменное кресло', ft: 4, size: [1.1, 1.1], tint: '#a9a7ad' }],
    lantern(11.6, 16.4),
    // дальний погреб: сундук у задней стены
    ['D:chest_7a', 17, 6.55, 180, waist('Запертый сундук')],
    ['D:skulls_3a', 16.5, 0.6, 0, { ...flat('Обглоданные кости'), scale: 0.7 }],
    ['D:skulls_3a', 2.5, 7.2, 0, { ...flat('Обглоданные кости'), scale: 0.7 }],
    ['D:skulls_3a', 6.6, 3.4, 90, { ...flat('Обглоданные кости'), scale: 0.6 }],
  ],
  fighters: [
    ...party('-5.5,4.5 -4.5,4.5 -5.5,5.5 -4.5,5.5'),
    ['Гоблин 1', 15.2, 12.5, 'enemies', { sheet: 'Гоблин', size: 0.7 }],
    ['Гоблин 2', 15.2, 13.3, 'enemies', { sheet: 'Гоблин', size: 0.7 }],
    ['Полуогр', 18.7, 13.6, 'enemies', { sheet: 'Полуогр (Огриллон)', size: 1.6 }],
    ['Торвин', 7.4, 12.4, 'neutral', { sheet: 'Торвин Твинберд' }],
    ['Дуэргар 1', 11.5, 12.6, 'enemies', { sheet: 'Дуэргар' }],
    ['Дуэргар 2', 9.4, 14.5, 'enemies', { sheet: 'Дуэргар' }],
    ['Дуэргар 3', 6.6, 13.4, 'enemies', { sheet: 'Дуэргар' }],
    ['Смотрящий', 12.4, 13.6, 'enemies', { sheet: 'Смотрящий', size: 0.6 }],
    ['Когрстрод', 10.5, 16.8, 'enemies', { sheet: 'Дуэргар' }],
    ['Кобольд 1', 9.4, 17.6, 'enemies', { sheet: 'Кобольд', size: 0.7 }],
    ['Кобольд 2', 10.4, 17.7, 'enemies', { sheet: 'Кобольд', size: 0.7 }],
    ['Кобольд 3', 11.4, 17.6, 'enemies', { sheet: 'Кобольд', size: 0.7 }],
    ...TROGS,
    ['Ротовик', 16.5, 1.5, 'enemies', { sheet: 'Бормочущий ротовик' }],
  ],
})
