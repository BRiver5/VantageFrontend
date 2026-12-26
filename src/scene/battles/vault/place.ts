/**
 * Хранилище Драконов («Драконий Куш», акт 5): зал под мостами, храм Морадина над ним и сокровищница на 120 футов глубже.
 * index.ts — первый приход, spring/summer/autumn/winter.ts — засада на мостах: у каждого злодея свои люди.
 */
import sheets from '../../../tools/quests/official/heist.sheets.json'
import type { BattlePlan, Fighter, Pts, RoomRow } from '../plan'
import { AMBUSH, BELOW, DEEP, SPIRAL, UPSTAIRS } from './furniture'
import { BRIDGES, CHASM, HALL, HALL_FLOOR, masonry, TEMPLE, TEMPLE_FLOOR, VAULT, VAULT_FLOOR, walls } from './walls'

export { HALL, TEMPLE, VAULT }

const F = {
  carved: 'B:patterns/normal/Stone_Patterened_Floor',
  dark: 'B:patterns/normal/Stone_Sidewalk_Dark',
  star: 'B:patterns/normal/Floor_Star_Starless',
  tiles: 'I:patterns/normal/stone_tiles_1b',
}
const rooms: RoomRow[] = [
  ['Зал под мостами', HALL, HALL_FLOOR, F.tiles, 0.4],
  ['Дно зала', TEMPLE, '12,0 28,0 28,26 12,26', F.tiles, 0.12],
  [
    'Зал Морадина',
    TEMPLE,
    TEMPLE_FLOOR.split(' ').slice(0, 4).join(' ') +
      ' 12,8 10.2,8 10.2,12 12,12 12,14 10.2,14 10.2,18 12,18 12,20 10.3,20 10.3,22.3 6,22.3 6,2.2 4,2.2 4,10 2,10 2,0.3 6,0.3',
    F.carved,
    0.25,
  ],
  ['Тайная комната', TEMPLE, '0,18.4 4.4,18.4 4.4,20.5 6,20.5 6,22 4.4,22 4.4,24.4 0,24.4', F.tiles, 0.45],
  ['Огненные Глаза', TEMPLE, '28,6 30.2,6 30.2,4.1 36.2,4.1 36.2,9.4 30.2,9.4 30.2,8 28,8', F.carved, 0.45],
  ['Секрет Думатойна', TEMPLE, '28,12 30.2,12 30.2,10.4 36.2,10.4 36.2,15.6 30.2,15.6 30.2,14 28,14', F.carved, 0.45],
  ['Молот и наковальня', TEMPLE, '28,18 30.2,18 30.2,16.5 36.4,16.5 36.4,22 30.2,22 30.2,20 28,20', F.carved, 0.45],
  ['Темнота провала', TEMPLE, '12,0 28,0 28,26 12,26', 'S:terrain/ch_dirtdark_detail', 0],
  ...BRIDGES.map((pts): RoomRow => ['Мост', TEMPLE, pts, F.dark, 0.6]),
  ['Сокровищница', VAULT, VAULT_FLOOR, F.star, 1],
  ...masonry,
]

const [sx, sy] = SPIRAL
const ROUND: Pts = `${sx - 0.6},${sy - 0.6} ${sx + 0.6},${sy - 0.6} ${sx + 0.6},${sy + 0.6} ${sx - 0.6},${sy + 0.6}`
const OPEN = Array.from({ length: Math.max(CHASM.length, BRIDGES.length) }, (_, i) => ({
  lower: HALL,
  upper: TEMPLE,
  hole: CHASM[i] ?? CHASM[0],
  gallery: BRIDGES[i] ?? BRIDGES[0],
}))

export const vault = (title: string, fighters: Fighter[], ambushed = false): BattlePlan => {
  // старт в комнате всегда на высоте 0: в засаде это храм, при первом приходе зал
  const down = ambushed ? 60 : 0
  return {
    title,
    scene: { campaign: 'heist', act: 5 },
    cols: 40,
    rows: 37,
    offset: [2, 3],
    levels: [
      { id: VAULT, name: 'Сокровищница', bottom_ft: -60 - down, top_ft: -30 - down },
      { id: HALL, name: 'Зал', bottom_ft: 0 - down, top_ft: 60 - down },
      { id: TEMPLE, name: 'Храм', bottom_ft: 60 - down, top_ft: 80 - down },
    ],
    underground: true,
    darkness: 0,
    ground: ['I:patterns/normal/rock_3a', '#5b5560'],
    seed: 1492,
    walls: walls(ambushed),
    rooms,
    paths: [],
    trees: '',
    bushes: '',
    items: { [HALL]: BELOW, [TEMPLE]: [...UPSTAIRS, ...(ambushed ? AMBUSH : [])], [VAULT]: DEEP },
    fighters,
    sheets,
    stairs: [
      ['Наверх, в храм', '2.1,8.1 3.9,8.1 3.9,8.9 2.1,8.9', HALL, TEMPLE],
      ['Вниз, к фреске', '2.1,9.2 3.9,9.2 3.9,9.9 2.1,9.9', TEMPLE, HALL],
      ['Вниз, в сокровищницу', ROUND, TEMPLE, VAULT, true],
      ['Наверх, к Думатойну', ROUND, VAULT, TEMPLE],
    ],
    exits: [
      { on: HALL, at: '20.2,33.2', label: 'Наружу', dir: 180 },
      { on: HALL, at: '5,2', label: 'Чары фрески', dir: 0, secret: true },
      { on: TEMPLE, at: '26.3,7', label: 'Обвал моста', dir: 180, secret: true },
      { on: TEMPLE, at: '15.4,19.2', label: 'Обвал моста', dir: 180, secret: true },
      { on: TEMPLE, at: '20.1,13.2', label: 'Край обвалится', dir: 180, secret: true },
      { on: TEMPLE, at: '32.9,8.2', label: 'Огонь из глаз', dir: 0, secret: true },
      { on: TEMPLE, at: '7.4,21.2', label: 'Тайная дверь', dir: 270, secret: true },
    ],
    open: OPEN,
  }
}

export const party = (at: string): Fighter[] =>
  at.split(' ').map((p, i) => {
    const [x, y] = p.split(',').map(Number)
    return [['Воин', 'Плут', 'Жрица', 'Волшебник'][i], x, y, 'party']
  })
const up = ([name, x, y, side]: Fighter): Fighter => [name, x, y, side, { on: TEMPLE }]
/** засада: герои поднялись из сокровищницы к Думатойну, враги пришли с другого берега, все на этаже храма */
export const ambush = (title: string, foes: [name: string, sheet: string, x: number, y: number][]): BattlePlan =>
  vault(
    title,
    [...party('30.8,12.3 30.8,13.7 32,12.3 32,13.7').map(up), ...foes.map(([name, sheet, x, y]): Fighter => [name, x, y, 'enemies', { sheet, on: TEMPLE }])],
    true,
  )
