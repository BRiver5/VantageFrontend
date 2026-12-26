/** Лето: тайное место беспризорников. Герои пришли с востока по воде, дети у ржавой двери, мимик у Камня */
import type { Item } from '../plan'
import { candle, cot, flat, lantern, small } from './furniture'
import { cellar, party } from './place'

const toy = (ref: string, name: string, x: number, y: number, rot = 0): Item => [ref, x, y, rot, { ...small(name), scale: 0.7 }]
const slime = (x: number, y: number, rot: number): Item => ['B:Slime_03', x, y, rot, { ...flat('Зловонная жижа'), size: [0.75, 0.7], tint: '#6f7250' }]

export default cellar({
  title: 'Тайное место детей',
  darkness: 0.35,
  open: ['south'],
  items: [
    // под креслом-качалкой: само кресло — мимик, он стоит жетоном
    ['B:Rock_Cluster_01', 8.5, 13.02, 0, { name: 'Камень Голорра', z: 4, size: [0.3, 0.24], tint: '#8d93a8' }],
    // детский лагерь
    cot(6.55, 12.7, 0),
    cot(7.35, 14.55, 90),
    ['B:Carpet_Cloth_Square_02', 7.7, 12.6, 8, { ...flat('Лоскутное одеяло'), z: 0, size: [1.3, 1.3] }],
    ['B:Crate_02', 9.3, 11.5, 0, { name: 'Ящик вместо стола', size: [0.6, 0.6], ft: 3, move: true }],
    lantern(9.3, 11.5),
    toy('D:globe_1a', 'Старый глобус', 6.5, 14.4),
    toy('D:skull_01', 'Череп с нарисованной улыбкой', 7.8, 12.4, 15),
    toy('D:bottle_2a', 'Бутылка со светлячками', 7.3, 12.9, 60),
    ['D:sack_1a', 9.4, 14.5, 330, { name: 'Мешок с сокровищами', z: 3 }],
    candle(16.7, 14.3),
    slime(-8.4, 3.5, 0),
    slime(2.5, 9.5, 60),
    slime(11.4, 9.4, 140),
    slime(18.6, 9.5, 200),
    slime(-6.5, 15.5, 90),
  ],
  fighters: [
    ...party('17.5,9.5 18.5,9.5 19.5,9.5 20.5,9.5'),
    ['Нэт', 16.5, 12.5, 'neutral', { sheet: 'Обыватель', size: 0.7 }],
    ['Дженкс', 16.5, 14.6, 'neutral', { sheet: 'Обыватель', size: 0.7 }],
    ['Сквидли', 15.5, 15.4, 'neutral', { sheet: 'Обыватель', size: 0.7 }],
    ['Кресло-качалка', 8.5, 13.5, 'neutral', { sheet: 'Мимик' }],
  ],
})
