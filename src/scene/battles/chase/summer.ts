/** Лето: карета Вилфорта в 120 футах впереди, на третьем раунде её запрёт толпа. Дети ждут под решёткой */
import { flat, small, waist } from '../alley/furniture'
import { TILED } from '../alley/houses'
import type { Item } from '../plan'
import { awning, basket, carriage } from './furniture'
import { chase, people, ROOFS, TUNNEL } from './place'

const melon = (x: number, y: number, rot = 0): Item => ['B:Food_Pumpkin', x, y, rot, { ...small('Дыня'), z: 3, scale: 0.9, tint: '#c9d977' }]

export default chase({
  title: 'Погоня за каретой',
  darkness: 0,
  street: ['I:patterns/normal/cobbles_1a'],
  roofs: TILED,
  slick: ['I:patterns/normal/concrete_1d'],
  slippery: 'Дынная каша',
  slickAt: '12.3,12.5',
  goal: 'Улица',
  start: 'Улица',
  crowdAt: '45.6,9',
  tunnel: true,
  items: [
    ...carriage(26.6, 14.9, 0, 'Карета Кассалантеров'),
    // лоток, который снесла карета
    ['B:Awning_Cloth_Large_04', 10.8, 13.2, 60, { name: 'Сорванный навес', z: 2, flat: true, size: [1, 2.1] }],
    ['B:Broken_Crate_05', 11.8, 12.2, 20, { name: 'Разбитый лоток', ft: 2, scale: 0.9 }],
    ...(
      [
        [10.2, 12.2],
        [10.9, 11.6],
        [12.6, 11.5],
        [13.3, 12.6],
        [12.2, 13.3],
        [14.4, 11.8],
        [9.6, 13],
      ] as const
    ).map(([x, y], i) => melon(x, y, i * 50)),
    awning(4, 40.3, 8.6),
    basket('6b', 40.3, 8.6),
    ['M:grate_r_2d', 40.6, 17.6, 20, { ...flat('Решётка закрыта неплотно'), size: [0.9, 0.9] }],
    ['B:Food_Pumpkin', 28.4, 13.6, 0, { ...small('Дыня'), z: 3, scale: 0.7, tint: '#c9d977' }],
    ['D:flower_pot_1a', 34, 8.2, 0, { name: 'Цветы в ящике', z: 3 }],
    ['D:flower_pot_1a', 43.4, 8.3, 0, { name: 'Цветы в ящике', z: 3 }],
  ],
  below: [
    ['I:ladder_1b', 40.6, 17.6, 0, { ...flat('Лестница к решётке'), size: [0.75, 0.95] }],
    ['D:lantern_1c', 49.8, 17.7, 0, { name: 'Огарок в банке', z: 5, light: 10, steady: true, scale: 0.8 }],
    ['B:Crate_Mid_02', 44.4, 16.95, 8, { ...waist('Ящик'), size: [0.6, 0.6] }],
    ['B:Debris_Stone_Pile_03', 38.2, 17.3, 0, { ...flat('Камни'), scale: 0.6 }],
    ['B:Rat_01', 55.6, 17.3, 120, { name: 'Крыса', z: 3, scale: 0.6 }],
    ['D:clothing_rubble_4a', 51.4, 17, 0, { ...flat('Детское гнездо из тряпья'), z: 2, scale: 0.9 }],
  ],
  party: '3.2,11.6 3.2,12.6 2.2,11.6 2.2,12.6',
  fighters: [
    ['Вилфорт', 26.2, 14.9, 'enemies', { sheet: 'Виллифорт Кровелл' }],
    ['Ворон леди', 36.4, 2.4, 'enemies', { on: ROOFS, sheet: 'Бес', size: 0.6 }],
    ['Нэт', 48.2, 17.3, 'neutral', { on: TUNNEL, sheet: 'Обыватель', size: 0.7 }],
    ['Дженкс', 49, 17.1, 'neutral', { on: TUNNEL, sheet: 'Обыватель', size: 0.7 }],
    ['Сквидли', 50.6, 17.4, 'neutral', { on: TUNNEL, sheet: 'Обыватель', size: 0.7 }],
    ['Торговец дынями', 11.4, 10.8, 'neutral', { sheet: 'Обыватель' }],
    ...people('Горожанин', '46.6,8.8 46.4,9.9 46.8,10.9 47.8,9.4 47.8,10.4 48.8,9.4 48.6,10.6 37.6,15.6 32.4,10.4 33.4,17.2'),
  ],
})
