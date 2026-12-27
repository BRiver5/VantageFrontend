/**
 * Обстановка гробницы: ели, статуи, кристаллы, спящие звери и жильё Равизин.
 * 0° — лицом вниз, 90 — влево, 180 — вверх, 270 — вправо.
 */
import type { Item, Look } from '../plan'

const flat = (name: string, more: Look = {}): Look => ({ name, flat: true, z: 1, ...more })
const small = (name: string, more: Look = {}): Look => ({ name, z: 4, ...more })
const pad = (n: number) => String(n).padStart(2, '0')

const tree = (n: number, x: number, y: number, size = 2.5, rot = 0): Item => [
  `S:tree_snow_${pad(n)}`,
  x,
  y,
  rot,
  { name: 'Ель в снегу', size: [size, size], ft: 5, z: 5 },
]
const statue = (x: number, y: number, rot: number, more: Look = {}): Item => [
  'D:statue_27a',
  x,
  y,
  rot,
  { name: 'Статуя эльфа, лицо стёрто ветром', size: [1.15, 1], ft: 13, move: true, tint: '#dfe8f5', ...more },
]
const face: Look = { name: 'Статуя эльфа', ft: 6 }
const pillar = (x: number, y: number, sign: string): Item => [
  'E:crystal_06b',
  x,
  y,
  0,
  { name: `Кристальная колонна: ${sign}`, size: [0.55, 0.6], ft: 10, move: true, tint: '#c9e6ff' },
]
const column = (x: number, y: number): Item => ['D:stonepillar_1', x, y, 0, { name: 'Мраморная колонна', size: [0.38, 0.38], ft: 10, move: true }]
const stone = (n: number, x: number, y: number, rot = 0, scale = 1.1): Item => [
  `W:rock_stone_${n}`,
  x,
  y,
  rot,
  { name: 'Камни стены', flat: true, z: 2, scale },
]
const boulder = (n: number, x: number, y: number, rot = 0, scale = 0.6): Item => [`W:rock_stone_${n}`, x, y, rot, { name: 'Валун', ft: 2, scale }]
const sarcophagus = (x: number, y: number, name: string): Item => [
  'D:sarcophagus_2a',
  x,
  y,
  90,
  { name, size: [1.05, 2.1], ft: 3, move: true, tint: '#a9c0d6' },
]
const bones = (n: number, x: number, y: number, rot = 0): Item => [`B:Skeleton_${pad(n)}`, x, y, rot, flat('Кости')]
/** спят клубком: лиса, волчонок, медвежонок; заяц поменьше */
const curl = (ref: string, name: string, x: number, y: number, rot: number, scale: number, tint?: string): Item => [
  `D:animal_${ref}`,
  x,
  y,
  rot,
  { name, scale, z: 3, ...(tint ? { tint } : {}) },
]
const goat = (n: number, x: number, y: number, rot: number): Item => [`S:animals_goat_0${n}`, x, y, rot, { name: 'Спящая коза', z: 3 }]
const owl = (x: number, y: number, rot: number): Item => ['B:Bird_02', x, y, rot, { name: 'Спящая сова', scale: 1.1, z: 4 }]
/** следы лося от пролома через часы к лесу */
const hoof = (pts: string): Item[] => {
  const p = pts.split(' ').map((t) => t.split(',').map(Number))
  return p.slice(1).flatMap(([x, y], i) => {
    const [a, b] = p[i]
    const turn = (Math.atan2(y - b, x - a) * 180) / Math.PI + 90
    return [0, 0.5].map((k, j): Item => [
      'D:ShadowFullCircleVSmall30',
      a + (x - a) * k + (j ? 0.2 : -0.2),
      b + (y - b) * k,
      turn,
      flat('След копыта', { size: [0.36, 0.55] }),
    ])
  })
}

export const ITEMS: Item[] = [
  // лес
  tree(10, 23.8, 4.7, 2.5),
  tree(12, 31, 3.6, 2.2, 60),
  tree(5, 26.5, 10.5, 2.4, 20),
  tree(6, 27.4, 15.5, 2.2, 100),
  tree(11, 35.6, 16.1, 2.5, 40),
  tree(13, 33.5, 20, 2.6, 80),
  tree(8, 25.1, 21.9, 2.4, 10),
  tree(14, 29.7, 23, 2.3, 130),
  tree(9, 22, 24, 1.9, 30),
  tree(10, 36.1, 23.7, 2.3, 200),
  tree(12, 38.6, 11, 2.3, 10),
  tree(5, 16.4, 1.4, 2.4, 90),
  tree(11, 36.4, 2.2, 2.5, 70),
  tree(8, 38.4, 5.2, 2.3, 150),
  tree(6, 38.5, 26.6, 2.4, 0),
  ['W:bush_4a', 30.6, 25.8, 0, { name: 'Куст', ft: 2 }],
  ['W:bush_6a', 21.4, 1.4, 50, { name: 'Куст', ft: 2 }],
  ['W:bush_4b', 37.4, 8.4, 90, { name: 'Куст', ft: 2 }],
  ['W:bush_6b', 19.2, 26, 20, { name: 'Куст', ft: 2 }],

  // E1: шесть статуй в ряд, лицом на юг, к тем, кто подходит
  statue(34.5, 12.5, 0),
  statue(32.6, 14.5, 0),
  statue(30.5, 16.5, 0),
  statue(28.6, 18.5, 0),
  statue(26, 20, 0),
  statue(22.95, 20.6, 0),
  // седьмая на северном конце вала, лицом на юг
  statue(20.95, 7.3, 0),
  // три в пещере смотрят в восточную стену
  statue(14.3, 10.3, 270, face),
  statue(13.4, 13.6, 270, face),
  statue(14.4, 16.6, 270, face),

  // E3: беседка с жаровней
  ...[0, 60, 120, 180, 240, 300].map((a) => column(28.5 + 1.05 * Math.cos((a * Math.PI) / 180), 6.5 + 1.05 * Math.sin((a * Math.PI) / 180))),
  ['B:Brazier_Light_01', 28.5, 6.5, 0, { name: 'Каменная жаровня: снег и хвоя', size: [0.85, 0.9], ft: 3, move: true, tint: '#cfd8e6' }],
  ['B:Herb_Bundle_01', 28.5, 6.45, 40, small('Хвоя', { scale: 0.6 })],

  // E4: саркофаг в полукруге колонн
  sarcophagus(28.05, 12.5, 'Гранитный саркофаг Сахнара'),
  pillar(28, 11.2, 'ветка'),
  pillar(28.85, 11.6, 'шишка'),
  pillar(29.4, 12.45, 'пламя'),
  pillar(28.85, 13.35, 'перо'),
  pillar(28, 13.8, 'рука'),

  // E5: указатель часов, 20 футов
  ['E:crystal_08b', 20.35, 13.1, 28, { name: 'Кристальный указатель часов, 20 футов', size: [1.15, 4.4], ft: 20, move: true, tint: '#d9efff', z: 4 }],
  stone(24, 15.8, 12, 0),
  stone(17, 16.1, 12.7, 60),
  stone(22, 15.6, 13, 120),
  stone(22, 23.6, 10.2, 20, 0.8),
  stone(17, 24.6, 11.4, 70, 0.8),
  stone(24, 24.7, 15.2, 0, 0.8),
  // пролом: камни ссыпались внутрь холма
  stone(24, 14.2, 11.6, 10, 1.4),
  stone(17, 13.7, 12.2, 80, 1.4),
  stone(22, 14.4, 12.4, 140, 1.4),
  stone(21, 13.2, 12.6, 200, 1.3),
  stone(24, 14.1, 13, 260, 1.4),
  stone(25, 12.7, 12, 300, 1.2),
  ...hoof('14.4,12.2 16.2,12.6 17.4,14.6 18.8,16.6 20.4,17.8 21.4,19.2 23,22.6 23.4,25.4 23,27.4'),

  // E6: звери спят вповалку, пол в костях
  curl('2a', 'Спящая лиса', 11.2, 12.8, 0, 1.6),
  curl('2a', 'Спящая лиса', 12.2, 15.4, 120, 1.6),
  curl('3a', 'Спящая лиса', 8.4, 15.2, 40, 1.5),
  curl('1b', 'Спящий заяц', 11.8, 13.3, 80, 0.9, '#efe9dd'),
  curl('1b', 'Спящий заяц', 11.7, 15.9, 10, 0.9, '#efe9dd'),
  curl('1b', 'Спящий заяц', 14.9, 17.9, 200, 0.9, '#efe9dd'),
  curl('2b', 'Волчонок', 12.9, 11.2, 30, 1.7),
  curl('2b', 'Волчонок', 13.9, 14.9, 160, 1.7),
  curl('3b', 'Волчонок', 16.4, 18.5, 10, 1.6),
  curl('2b', 'Медвежонок', 12.6, 16.6, 70, 2.4, '#7a5a40'),
  curl('2b', 'Медвежонок', 15.6, 9.4, 250, 2.4, '#7a5a40'),
  goat(4, 13.6, 11.6, 60),
  goat(6, 11.2, 14.3, 200),
  goat(5, 15.6, 17.8, 110),
  ['K:skeleton_horse_chest_01', 10.2, 16, 20, flat('Рёбра старого скелета', { scale: 1.6, z: 2 })],
  owl(10, 15.8, 20),
  owl(10.5, 16.1, 340),
  owl(12.9, 13.6, 90),
  bones(18, 9.6, 12.7, 40),
  bones(16, 12.2, 10.9, 140),
  bones(21, 13.4, 17.6, 60),
  bones(20, 17.6, 19.5, 0),
  ['D:skull_02', 8.1, 13.9, 30, flat('Олений череп', { scale: 0.8 })],
  ['D:skulls_5a', 11.6, 11.6, 0, flat('Груда костей')],
  ['D:skulls_2a', 16.2, 19, 80, flat('Груда костей')],
  boulder(33, 9, 14.9, 40, 0.4),
  boulder(30, 18.3, 19.4, 0, 0.6),

  // E7: зеркало полнолуния
  ['B:Mirror_Upright', 5.5, 17.6, 180, { name: 'Зеркало полнолуния', size: [1.5, 0.6], ft: 7, move: true, tint: '#d9e6f5' }],

  // E8: первая гробница
  sarcophagus(11.45, 22.1, 'Саркофаг эльфийки с луком'),
  ['D:vase_1a', 12.9, 23.1, 0, small('Урна')],

  // E9: жильё Равизин
  sarcophagus(4.4, 5.05, 'Саркофаг Вурнис, на крышке травы'),
  ['I:book_open_1a', 4.5, 5.05, 90, small('Травник', { scale: 0.6 })],
  ['B:Herb_Bundle_02', 3.8, 5, 30, small('Травы')],
  ['B:Herb_Bundle_04', 5.1, 5.1, 110, small('Травы')],
  ['D:sleeping_mat_4a', 3.6, 2.9, 60, { name: 'Спальник Равизин', z: 2, scale: 0.9 }],
  ['D:shelf_3a', 2, 3.6, 305, { name: 'Стойка с сушёными травами', size: [1.9, 0.45], ft: 5, move: true }],
  ['B:Herb_Bundle_01', 1.8, 3.9, 305, small('Сушёные травы', { scale: 0.8 })],
  ['B:Herb_Bundle_03', 2.1, 3.4, 305, small('Сушёные травы', { scale: 0.8 })],
  ['B:Herb_Bundle_02', 2.4, 3, 305, small('Сушёные травы', { scale: 0.8 })],
  ['D:candle_3a', 1.9, 5.6, 0, small('Свечи', { light: 5, steady: true })],
  ['D:candle_3a', 6.9, 5.2, 0, small('Свечи', { light: 5, steady: true })],
  ['D:candle_3a', 3.2, 7.3, 0, small('Свечи')],
  ['D:bucket_3b', 2.6, 6.6, 0, small('Ведро с водой')],
]
