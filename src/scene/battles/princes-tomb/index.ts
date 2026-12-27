/**
 * Гробница Движущихся Камней («Принцы Апокалипсиса», акт 1): вся, T1–T9, один этаж.
 * Номера T5, T6 и T7 на плане книги стоят не там, где говорит текст. Здесь комнаты обставлены по тексту:
 * склеп – сразу за северным барельефом, дальше парящий камень, потом статуя дварфа рядом с прихожей.
 */
import sheets from '../../../tools/quests/official/princes.sheets.json'
import type { BattlePlan, Fighter, Pts, RoomRow, WallRow } from '../plan'
import { ITEMS } from './furniture'
import { CRACKS, FLOORS, TOMB, WALLS, drawn } from './walls'

const ring = (x: number, y: number, r: number, n = 20): Pts =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2
    return `${(x + Math.cos(a) * r).toFixed(2)},${(y + Math.sin(a) * r).toFixed(2)}`
  }).join(' ')

const F = {
  dirt: 'N:terrain/ch_dirty',
  clods: 'N:terrain/ch_dirty_detail',
  rough: 'N:terrain/ch_stone_detail',
  hall: 'I:patterns/normal/stone_tiles_1b',
  hewn: 'I:patterns/normal/concrete_1d',
  great: 'I:patterns/normal/tiled_1b',
}
const room = (name: string, pts: Pts, floor: string, light = 0.75): RoomRow => [name, TOMB, pts, floor, light]
const box = (x: number, y: number, X: number, Y: number): Pts => `${x},${y} ${X},${y} ${X},${Y} ${x},${Y}`

const ROOMS: RoomRow[] = [
  room('Северный тоннель', FLOORS.tunnel, F.dirt),
  room('Вход в пещеру', FLOORS.cave, F.dirt),
  // днём сюда падает свет через провал
  room('Под провалом', '8.1,41.9 9.6,41.2 11.2,41.6 12.6,42.4 13,44 12.7,45.8 11.4,47 9.7,47.2 8,46.5 6.9,45 7.1,43.2', F.clods, 1),
  ...CRACKS.map((pts) => room('Щель', pts, F.rough, 0.4)),
  room('Каменные стражи', box(20, 44, 36, 46), F.hall),
  room('Ловушка-клетка', box(36, 44, 56, 46), F.hall, 0.6),
  room('Северный ход', FLOORS.north, F.hewn, 0.7),
  room('Отхожее место', FLOORS.privy, F.hewn, 0.65),
  room('Прихожая', box(56, 40, 66, 50), F.great),
  room('Статуя дварфа', box(66, 40, 76, 50), F.great),
  room('Проход', box(76, 44, 84, 46), F.hall),
  room('Комната камней', box(84, 34, 110, 56), F.great, 0.85),
  room('Лаз культа', FLOORS.lair, F.dirt, 0.65),
]

const DECOR: WallRow[] = [
  // кольцо из гравия: ближе пяти футов к статуе не подходят
  drawn(ring(71, 45, 2), 'N:paths/SEASON_rock_5', 26, '#b9b2a6'),
]

const FIGHTERS: Fighter[] = [
  ['Воин', 15.5, 44.2, 'party'],
  ['Плут', 15.5, 46, 'party'],
  ['Жрица', 14, 45.2, 'party'],
  ['Волшебник', 14, 47, 'party'],
  ['Грунд', 57, 45.4, 'enemies', { sheet: 'Головорез' }],
  ['Брелен', 59.4, 45.1, 'neutral', { sheet: 'Обыватель', size: 0.8 }],
  ['Крыса 1', 52.1, 25.1, 'enemies', { sheet: 'Гигантская крыса', size: 0.8 }],
  ['Крыса 2', 53.9, 24.3, 'enemies', { sheet: 'Гигантская крыса', size: 0.8 }],
  // сидят в щелях
  ['Крыса 3', 49, 23.55, 'enemies', { sheet: 'Гигантская крыса', size: 0.8 }],
  ['Крыса 4', 57, 25.05, 'enemies', { sheet: 'Гигантская крыса', size: 0.8 }],
  ['Крыса 5', 53, 29, 'enemies', { sheet: 'Гигантская крыса', size: 0.8 }],
  ['Барагустас', 82.7, 45.1, 'neutral', { sheet: 'Обыватель' }],
  ['Ларакх', 96.9, 51.2, 'enemies', { sheet: 'Жрец Чёрной Земли' }],
  // Вестники Скорби приходят позже, по северному тоннелю
  ['Вестник 1', 16.6, 14.4, 'enemies', { sheet: 'Разбойник', hidden: true }],
  ['Вестник 2', 17, 12.8, 'enemies', { sheet: 'Разбойник', hidden: true }],
  ['Вестник 3', 16.6, 11.2, 'enemies', { sheet: 'Разбойник', hidden: true }],
  ['Лучник 1', 16.4, 9.6, 'enemies', { sheet: 'Разбойник', hidden: true }],
  ['Лучник 2', 16.8, 8, 'enemies', { sheet: 'Разбойник', hidden: true }],
  ['Лучник 3', 17.6, 6.6, 'enemies', { sheet: 'Разбойник', hidden: true }],
]

const plan: BattlePlan = {
  title: 'Гробница Движущихся Камней',
  scene: { campaign: 'princes', act: 1 },
  cols: 112,
  rows: 73,
  offset: [1, 0],
  levels: [{ id: TOMB, name: 'Гробница', bottom_ft: 0, top_ft: 20 }],
  underground: true,
  darkness: 0.35,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1459,
  walls: [...DECOR, ...WALLS],
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [TOMB]: ITEMS },
  fighters: FIGHTERS,
  sheets,
  stairs: [],
  exits: [
    { on: TOMB, at: '19.1,1', label: 'В карьер', dir: 0 },
    { on: TOMB, at: '7.4,44.6', label: 'Провал: наверх', dir: 0 },
    { on: TOMB, at: '37,45', label: '1-я клетка', dir: 90, secret: true },
    { on: TOMB, at: '45,45', label: 'Десять клеток', dir: 90, secret: true },
    { on: TOMB, at: '55,45', label: '10-я клетка', dir: 270, secret: true },
    { on: TOMB, at: '65,17.4', label: 'Столб 10 футов', dir: 180, secret: true },
    { on: TOMB, at: '108.55,54.9', label: 'Потайная дверь', dir: 180, secret: true },
    { on: TOMB, at: '108.3,58.6', label: 'Завал', dir: 180, secret: true },
    { on: TOMB, at: '110.2,67', label: 'Сарай Вэльвура', dir: 135, secret: true },
  ],
}
export default plan
