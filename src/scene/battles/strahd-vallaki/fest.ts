/** Фестиваль Пылающего Солнца: весь город на площади, барон на коне, а у склада братья Вахтеры уже разбудили тигра. */
import type { Fighter, Item, WallRow } from '../plan'
import { flat, small, tall } from '../strahd-village/kit'
import { poster } from './furniture'
import { STREET } from './place'
import { foe, GATE, local, party, PATROL, vallaki } from './town'

const STAGE = '53.6,31.2 57.2,31.2 57.2,34.8 53.6,34.8'
const NEW = 'Плакат: «Фестиваль Пылающего Солнца. Не зависимо от погоды. Всё будет хорошо!»'
const items: Item[] = [
  ['B:Basket_Large_02', 55.4, 33, 20, { ...tall('Плетёное солнце, десять футов, полито маслом'), ft: 12, z: 5, size: [1.9, 2.35], tint: '#ffcf5a' }],
  ['B:Horse_01', 49, 34.2, 270, { name: 'Конь барона', ft: 6, z: 3, scale: 0.72, move: true }],
  ['D:bucket_2b', 53.2, 35.3, 0, small('Ведро масла')],
  ['D:bucket_2b', 57.6, 34.2, 0, small('Ведро масла')],
  ['D:torch_1a', 51.6, 34.5, 60, { ...flat('Погасший факел'), z: 3 }],
  ...(
    [
      [47.6, 36],
      [55, 38.6],
      [58.4, 36.6],
      [46.2, 32.6],
      [53.4, 36.8],
      [44, 27],
      [66, 27.2],
    ] as const
  ).map(([x, y], i): Item => ['B:Plant_Flower_Bunch_0' + ((i % 3) + 1), x, y, i * 50, { ...flat('Мокрые лепестки'), scale: 0.6 }]),
  poster(43.7, 45.95, 3, NEW),
  poster(56.8, 45.95, 356, NEW),
]
const walls: WallRow[] = [{ on: STREET, tex: 'D:walls/wood3a', w: 12, ft: 4, see: true, closed: true, pts: STAGE }]
/** стража стоит кольцом, Ларс среди неё */
const RING: [number, number][] = [
  [52.2, 31],
  [52.4, 35.6],
  [58.4, 31.4],
  [58.6, 35.2],
  [46, 34],
  [47, 31.6],
  [54.8, 36.4],
  [44.2, 38.2],
  [57.4, 40.8],
]
const CROWD: [number, number][] = [
  [43.8, 41],
  [45.4, 41.6],
  [46.8, 40.6],
  [47.2, 42.6],
  [49, 43.6],
  [50.4, 42.4],
  [52, 43.4],
  [53.4, 42.2],
  [54.8, 43.6],
  [56.2, 42.6],
  [58.4, 43.2],
  [59.2, 39.2],
  [48, 39],
  [43.6, 36.2],
]
export default vallaki({
  title: 'Валлаки: Пылающее Солнце',
  darkness: 0.4,
  vanOpen: true,
  items,
  walls,
  rooms: [['Помост', STREET, STAGE, 'I:patterns/normal/wood_1d', 1, false]],
  fighters: [
    ...party([45, 44], [46.2, 44], [44.4, 42.8], [47.6, 44.2]),
    ...GATE,
    ...PATROL,
    local('Барон Варгас', 50.6, 33.6, 'Барон Варгас Валлакович'),
    local('Лидия Петровна', 49.4, 31.4, 'Лидия Петровна'),
    foe('Айзек Стражни', 51, 35, 'Гладиатор'),
    ...RING.map(([x, y], i): Fighter => (i === 6 ? local('Ларс Кьюрлс', x, y, 'Страж') : foe(`Стражник ${i + 5}`, x, y, 'Страж'))),
    ...CROWD.map(([x, y], i) => local(i > 9 ? `Ребёнок ${i - 9}` : `Горожанин ${i + 1}`, x, y)),
    local('Николай Вахтер', 66.4, 45.2, 'Дворянин'),
    local('Карл Вахтер', 66, 47.2, 'Дворянин'),
    foe('Тигр', 71.2, 46.1, 'Бронированный саблезубый тигр', { size: 2, hidden: true }),
  ],
})
