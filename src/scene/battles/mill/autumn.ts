/** Осень: дом художницы Келайн, стёкла закрашены. Зверь сойдёт с холста, если ей пригрозить; крысы встанут за неё */
import { ARTIST_GROUND, ARTIST_UPPER, CLOSET_RUBBLE, LOCKED_ROOM, PIGEONS } from './furniture'
import { GROUND, mill, PARTY, UPPER } from './place'
import { golden, STREET, yard } from './yard'

const rats = [
  [0.5, -1.4],
  [2.5, -1.4],
  [0.5, 0.45],
  [2.5, 0.45],
  [4.5, -2.2],
  [-1.5, 1.2],
]

export default mill({
  title: 'Мельница Келайн',
  darkness: 0.1,
  land: STREET,
  painted: true,
  outside: [...yard, ...golden],
  ground: ARTIST_GROUND,
  upper: [...ARTIST_UPPER, ...PIGEONS, ...LOCKED_ROOM, ...CLOSET_RUBBLE],
  fighters: [
    ...PARTY,
    ['Келайн', 1.5, -4.2, 'enemies', { on: UPPER, sheet: 'Калейн' }],
    ['Зверь с холста', 1.6, -2.7, 'enemies', { on: UPPER, sheet: 'Ускользающий зверь', size: 2, hidden: true }],
    ...rats.map(([x, y], i): (typeof PARTY)[number] => [`Крысы ${i + 1}`, x, y, 'enemies', { on: UPPER, sheet: 'Рой крыс', hidden: true }]),
    ['Васпер', 0.7, 14, 'neutral', { sheet: 'Священник' }],
  ],
  // люк под мусором: 120 футов вниз
  exits: [{ on: GROUND, at: '-0.95,-0.9', label: 'К Хранилищу', dir: 180, secret: true }],
})
