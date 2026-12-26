/**
 * Старая мельница («Драконий Куш», акт 4): каменная башня в два этажа с двумя крыльями. Крыльев у неё давно нет.
 * Место одно на четыре сезона, меняются жильцы: index.ts (весна), summer.ts, autumn.ts, winter.ts.
 * Клетки плана: (0, 0) — угол комнатки под лестницей, x вправо, y вниз. Этажи совмещены по лестнице и перегородкам.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import { roofEdge, type BattlePlan, type Fighter, type Item, type RoomRow } from '../plan'
import { PLACE_GROUND, PLACE_UPPER } from './furniture'
import { arc, CURVE, GROUND, masonry, OUT, UPPER, walls } from './walls'

export { GROUND, UPPER }

export interface Season {
  title: string
  darkness: number
  /** земля вокруг, снизу вверх, и крыша крыльев */
  land: string[]
  roof?: string[]
  /** стёкла целы и закрашены изнутри */
  painted?: boolean
  /** улица видна с обоих этажей */
  outside: Item[]
  ground: Item[]
  upper: Item[]
  fighters: Fighter[]
  exits?: BattlePlan['exits']
}

const F = {
  stone: 'I:patterns/normal/stone_tiles_1b',
  planks: 'I:patterns/normal/wood_1c',
  light: 'I:patterns/normal/wood_1b',
  old: 'D:patterns/normal/planks_1d',
  tiles: 'I:patterns/normal/stone_tiles_1c',
  wall: 'I:patterns/normal/concrete_1d',
}
const TOWER = arc(5, 0, 353)

/** площадка над лестницей: от кромки последней ступени до перегородки */
const LANDING = `${arc(5, 240.7, 252.5)} 0,-3.3`

/** крыша крыльев обходит башню снаружи */
const WINGS = `-12,8 -2,8 ${arc(OUT, 129.5, 50.5)} 5,17 -2,17 -2,14 -12,14`

const rooms = (s: Season): RoomRow[] => [
  ...[GROUND, UPPER].flatMap((on) => s.land.map((f): RoomRow => ['Улица', on, '-15,-9 10,-9 10,19 -15,19', f, 1, false])),
  ['Каменная площадка', GROUND, TOWER, F.stone, 0.8],
  ['Коридор', GROUND, '-2,3 1,3 1,10 0,10 0,13 -1.55,13 -1.55,8 -2,8', F.stone, 0.8],
  ['Верх лестницы', GROUND, LANDING, F.old, 0.8],
  ['Северная комната', GROUND, `0,0 ${arc(5, -107.5, 6.3)}`, F.planks, 0.8],
  ['Под гнилым полом', GROUND, `0,0 ${CURVE}`, F.tiles, 0.65],
  ['Уборная', GROUND, '5,0 6.45,0 6.2,1 5,1', F.tiles, 0.65],
  ['Комната у башни', GROUND, `1,1 ${arc(4.95, 18.4, 62)} 3.8,4 1,4`, F.light, 0.75],
  ['Восточная комната', GROUND, '1,4 4.5,4 4.5,10 1,10', F.planks, 0.8],
  ['Угловая комната', GROUND, '0,10 4.5,10 4.5,16.48 -1.55,16.48 -1.55,13 0,13', F.light, 0.8],
  ['Крайняя западная комната', GROUND, '-11.5,8 -7,8 -7,13.5 -11.5,13.5', F.planks, 0.8],
  ['Западная комната', GROUND, '-7,8 -2,8 -2,12 -1.55,12 -1.55,13.5 -7,13.5', F.light, 0.8],

  ...(s.roof ?? ['D:patterns/normal/roof_blue']).map((f): RoomRow => ['Крыша крыльев', UPPER, WINGS, f, 1, false]),
  ['Старый жёрнов', UPPER, TOWER, F.old, 0.8],
  ['Окно на север', UPPER, '0.6,-6 2.4,-6 2.4,-5 0.6,-5', F.old, 0.8],
  ['Лестница', UPPER, `0,0 ${arc(5, 173.7, 240.7)} 0,-3.3`, F.stone, 0.8],
  ['Гнилой пол', UPPER, `0,0 ${CURVE}`, F.light, 0.7],
  ['Голубятня', UPPER, `0,0 ${arc(5, 173.7, 107.5)}`, F.old, 0.85],
  ['Большая голубятня', UPPER, `3,1 ${arc(5, -72.5, 18)}`, F.old, 0.85],
  ['Чулан', UPPER, `0,1 2,1 ${arc(5, 84.3, 107.5)}`, F.old, 0.8],
  ['Запертая комната', UPPER, `2,1 ${arc(5, 18, 84.3)}`, F.planks, 0.8],
  ...masonry(F.wall),
]

export const mill = (s: Season): BattlePlan => ({
  title: s.title,
  scene: { campaign: 'heist', act: 4 },
  cols: 25,
  rows: 28,
  offset: [15, 9],
  levels: [
    { id: GROUND, name: 'Первый', bottom_ft: 0, top_ft: 20 },
    { id: UPPER, name: 'Второй', bottom_ft: 20, top_ft: 35 },
  ],
  darkness: s.darkness,
  ground: [F.wall, '#8a8378'],
  seed: 1492,
  walls: [roofEdge(UPPER, WINGS), ...walls(!!s.painted)],
  rooms: rooms(s),
  paths: [],
  trees: '',
  bushes: '',
  items: { [GROUND]: [...s.outside, ...PLACE_GROUND, ...s.ground], [UPPER]: [...s.outside, ...PLACE_UPPER, ...s.upper] },
  fighters: s.fighters,
  sheets,
  exits: [
    { on: GROUND, at: '-14.1,3', label: 'Улица', dir: 270 },
    { on: GROUND, at: '-6.5,18', label: 'Улица', dir: 180 },
    { on: GROUND, at: '9,12', label: 'Переулок', dir: 90 },
    // обвалится под первым, кто ступит: 20 футов вниз, в комнатку под лестницей
    { on: UPPER, at: '-0.9,-1.4', label: 'Гнилой пол', dir: 180, secret: true },
    ...(s.exits ?? []),
  ],
  // лестница идёт по стене башни от площадки на север: вверх переносит последняя ступень, вниз — первая
  stairs: [
    ['Наверх, к жёрнову', '-0.95,-4.45 -0.1,-4.7 -0.1,-3.55 -0.95,-3.15', GROUND, UPPER],
    ['Вниз, на площадку', '-2.9,-1 -2.1,-1 -2.1,-0.12 -2.95,-0.12', UPPER, GROUND],
  ],
})

/** герои подходят к главной двери с запада */
export const PARTY: Fighter[] = [
  ['Воин', -3.5, 5.5, 'party'],
  ['Плут', -3.5, 6.5, 'party'],
  ['Жрица', -4.5, 5.5, 'party'],
  ['Волшебник', -4.5, 6.5, 'party'],
]
/** бездомные: по двое на комнату */
export const squatters = (at: string): Fighter[] =>
  at.split(' ').map((p, i) => {
    const [x, y] = p.split(',').map(Number)
    return [`Бездомный ${i + 1}`, x, y, 'neutral', { sheet: 'Обыватель' }]
  })
