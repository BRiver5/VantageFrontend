/**
 * Обстановка Пещер Котла: лёд, кости, брошенный лагерь и кухня карги.
 * 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево.
 */
import type { Item, Look } from '../plan'

const flat = (name: string, more: Look = {}): Look => ({ name, flat: true, z: 1, ...more })
const small = (name: string, more: Look = {}): Look => ({ name, z: 4, ...more })

/** валун: n — номер рисунка, от 27 по 42 крупные */
const boulder = (n: number, x: number, y: number, rot = 0, scale = 1): Item => [
  `W:rock_stone_${String(n).padStart(2, '0')}`,
  x,
  y,
  rot,
  { name: 'Валун', scale, ft: 3, move: n > 26 },
]
const stone = (n: number, x: number, y: number, rot = 0): Item => [
  `W:rock_stone_${String(n).padStart(2, '0')}`,
  x,
  y,
  rot,
  { name: 'Камень', flat: true, z: 2, scale: 1.3 },
]
const pile = (n: number, x: number, y: number, rot = 0, scale = 1): Item => [`D:skulls_${n}a`, x, y, rot, flat('Груда костей', { scale })]
const bones = (n: number, x: number, y: number, rot = 0): Item => [`B:Skeleton_${String(n).padStart(2, '0')}`, x, y, rot, flat('Кости')]
const bone = (x: number, y: number, rot: number): Item => ['B:Skeleton_04', x, y, rot, flat('Кость', { scale: 1.2 })]
const blood = (n: string, x: number, y: number, rot = 0, scale = 1.2): Item => [`B:Blood_${n}`, x, y, rot, flat('Замёрзшая кровь', { scale })]
const rags = (kind: string, x: number, y: number, rot: number): Item => [`D:clothing_rubble_${kind}`, x, y, rot, flat('Обрывки одежды', { z: 2 })]
/** следы четверых рыбаков */
const track = (x: number, y: number, rot: number): Item => ['D:ShadowFullCircleVSmall30', x, y, rot, flat('След на снегу', { size: [0.24, 0.4] })]
const tracks = (pts: string): Item[] => {
  const p = pts.split(' ').map((t) => t.split(',').map(Number))
  return p.slice(1).flatMap(([x, y], i) => {
    const [a, b] = p[i]
    const turn = (Math.atan2(y - b, x - a) * 180) / Math.PI + 90
    return [track(a, b - 0.25, turn), track((a + x) / 2, (b + y) / 2 + 0.25, turn)]
  })
}
/** великан во льду: только очертания */
const drowned = (x: number, y: number, rot: number): Item => [
  'K:skeleton_giant_01',
  x,
  y,
  rot,
  flat('Ледяной великан во льду', { size: [2.6, 4.35], tint: '#8fd3ef' }),
]
/** муть над ним: лёд непрозрачный */
const murk = (x: number, y: number, rot: number): Item => ['B:Smoke_06', x, y, rot, flat('Мутный лёд', { size: [4.4, 5.4], tint: '#5fb4cc', z: 2 })]
const floe = (n: number, x: number, y: number, rot = 0, scale = 1.6): Item => [`E:ice_block_${n}`, x, y, rot, flat('Льдина', { scale })]
const column = (n: number, x: number, y: number): Item => [
  `W:rock_stone_${n}`,
  x,
  y,
  0,
  { name: 'Обледенелая колонна', size: [1.25, 1.25], ft: 20, move: true, sight: true, tint: '#b9d8ea' },
]
const corpse = (ref: string, x: number, y: number, rot: number): Item => [
  ref,
  x,
  y,
  rot,
  { name: 'Рыбак из Восточной Гавани', z: 2, flat: true, tint: '#c98f86' },
]

export const LOW_ITEMS: Item[] = [
  // берег: лодка «Косяк тупоголовиков» среди льдин
  ['A:rowboat_01a', -3.7, 30.6, 12, { name: 'Лодка «Косяк тупоголовиков»', ft: 2 }],
  ['I:paddle_1a', -4.05, 30.4, 100, small('Вёсла')],
  ['I:paddle_1a', -3.45, 30.7, 106, small('Вёсла')],
  ['B:Fishin_pole', -3.3, 30.2, 20, small('Снасти')],
  ['B:Fish_Net_01', -3.4, 31.7, 0, small('Сеть', { scale: 0.7 })],
  ['D:bottle_side_1a', -3.9, 29.6, 70, small('Пустая бутылка')],
  ['D:bottle_side_1b', -3.8, 31.6, 200, small('Пустая бутылка')],
  floe(1, -5.6, 28, 20),
  floe(2, -4.8, 26.2, 70, 1.9),
  floe(3, -6.1, 24.6, 10, 2),
  floe(1, -5.3, 16.4, 100, 1.3),
  floe(2, -6, 12.8, 40, 1.8),
  floe(4, -4.6, 18.6, 0, 2.4),
  floe(5, -5.7, 32.8, 0, 2.6),
  boulder(37, 0.6, 26, 30, 0.8),
  boulder(30, 0.3, 11.6, 80),
  boulder(38, -4.6, 5, 20, 0.9),
  boulder(33, -0.4, 6.8, 120),
  boulder(35, 2.7, 24.4, 40),
  boulder(28, 3.4, 16.6, 200),
  boulder(31, 1.9, 32.3, 10, 0.8),
  boulder(39, -1.4, 37, 60, 0.9),

  // замёрзшая река: четыре пары следов до водопада
  ...tracks('-1.6,32.4 0.6,34.2 3,35.7 5.2,37 7.6,38 10,38.2 12.4,38.7 14.2,40.2 15.4,42 16.6,44 18.4,45.4 20.6,46.1 22.8,46'),
  boulder(32, 11.4, 36.8, 60, 0.9),
  boulder(38, 15.4, 39.4, 40, 0.7),
  boulder(36, 24.6, 47.2, 80, 0.7),
  stone(24, 19, 44.2, 0),

  // водопад: за льдом рюкзак и кирка
  ['I:backpack_1c', 25.2, 42.9, 200, small('Набор путешественника, вмёрз за водопадом')],
  ['A:pickaxe_01a', 26.4, 43.3, 70, small('Шахтёрская кирка, вмёрзла за водопадом')],
  boulder(30, 24.7, 42.1, 0, 0.8),
  boulder(33, 27.7, 43.7, 150, 0.8),
  boulder(41, 31.6, 29.4, 10, 0.8),
  boulder(34, 33.2, 36.2, 60),

  // источник: четверо сидят во льду, склонив головы
  drowned(53.6, 19.4, 12),
  murk(53.6, 19.4, 12),
  drowned(58, 16.6, 350),
  murk(58, 16.6, 350),
  drowned(59.6, 21.6, 18),
  murk(59.6, 21.6, 18),
  drowned(63, 11.4, 340),
  murk(63, 11.4, 340),
  boulder(40, 67.6, 6.2, 20),
  boulder(32, 66.4, 7.8, 100),
  stone(17, 68.6, 10.9),
  stone(24, 69, 7.6),

  // ход от водопада
  bone(35.4, 43.4, 40),
  blood('10', 38.4, 44.3, 10),
  blood('03', 33.6, 42.9, 80),
  stone(17, 40.2, 42.8),
  stone(22, 36.6, 44.6),
  blood('07', 43.6, 42, 330, 0.9),

  // пещера с костями
  pile(5, 46.6, 34.2, 20, 1.2),
  pile(1, 48.2, 33.6, 0),
  pile(4, 45.6, 35.6, 80, 1.2),
  pile(5, 50.6, 41, 40),
  pile(2, 46.8, 41, 0, 1.2),
  pile(5, 53, 33.2, 10, 1.1),
  pile(3, 52.8, 28.8, 0),
  bones(19, 48.6, 41, 20),
  bones(21, 52.8, 36, 60),
  bones(18, 55, 32.4, 100),
  bones(11, 47.2, 40, 200),
  bones(16, 51.4, 39.6, 30),
  ['K:skeleton_chest_02', 49.9, 41.6, 0, flat('Рёбра', { scale: 1.6 })],
  ['K:skeleton_horse_chest_01', 45.8, 41.3, 20, flat('Рёбра зверя', { scale: 1.3 })],
  ['K:skeleton_horse_spine_03', 52.4, 31, 70, flat('Хребет форели')],
  ['K:skeleton_horse_spine_03', 53.2, 26.6, 20, flat('Хребет форели')],
  ['K:skeleton_horse_skull_01', 47.7, 32.9, 40, flat('Череп зверя', { scale: 1.3 })],
  ['D:skull_01', 53, 35, 20, flat('Череп зверя', { scale: 0.8 })],
  bone(54.6, 33.8, 120),
  bone(47.4, 41.2, 70),
  blood('08', 46.6, 39.9, 40, 1.5),
  blood('01', 51.6, 37.6, 0, 2),
  blood('07', 53.4, 33.9, 300),
  blood('05', 49.2, 40.4, 90, 1.4),
  rags('12a', 45.5, 34.6, 20),
  rags('10a', 50.2, 40.3, 110),
  rags('16b', 52.6, 34.4, 200),
  ['D:armor_1a', 46.9, 33.2, 30, flat('Ржавый доспех', { tint: '#b98a63', z: 2 })],
  ['D:weapon_4c', 53.6, 36.6, 50, flat('Ржавый меч', { tint: '#b98a63', z: 2 })],
  ['D:weapon_6c', 51.1, 41.6, 130, flat('Ржавый нож', { tint: '#b98a63', z: 2 })],

  // ступени из логова
  blood('10', 58.4, 36.4, 30),
  blood('11', 57.4, 35.6, 330, 1.2),

  // логово Мод: котёл на огне, колода, тела рыбаков
  ['B:Pit_Fire_03', 67, 33.3, 0, { name: 'Огонь, который горит сам', size: [2.2, 2.2], light: 15, steady: true, z: 2 }],
  ['M:cauldron_3c', 67, 33.3, 0, { name: 'Котёл изобилия', size: [1.55, 1.65], ft: 3, move: true, tint: '#a9c9a4' }],
  ['M:cauldron_magic_2e', 66.98, 33.3, 0, small('Похлёбка', { size: [0.95, 0.95], z: 5 })],
  ['M:cauldron_3_spoon_1b', 67.15, 33.2, 60, small('Черпак', { z: 6 })],
  ['B:Smoke_05', 67.8, 31.6, 0, { name: 'Пар над котлом', size: [2, 2.6], flat: true, z: 6 }],
  ['D:tree_stump_1a', 70, 33.4, 0, { name: 'Колода для разделки', size: [1.5, 1.5], ft: 3, move: true }],
  ['I:meat_17a', 69.85, 33.2, 30, small('Мясо')],
  ['I:knife_4a', 70.25, 33.5, 120, small('Тесак')],
  ['B:Weapons_Axe_01', 69.1, 34.7, 70, small('Ржавый топор', { tint: '#b98a63' })],
  ['B:Weapons_Axe_01', 70.9, 34.4, 200, small('Ржавый топор', { tint: '#b98a63' })],
  corpse('D:body_14a', 69.9, 36.1, 80),
  corpse('D:body_7a', 67.6, 36.2, 20),
  corpse('D:body_3a', 71, 31.8, 0),
  corpse('D:body_8a', 68.9, 38, 100),
  blood('01', 69.9, 34.6, 20, 2.4),
  blood('08', 68.6, 36.9, 80, 1.8),
  blood('05', 70.8, 32.2, 200, 1.5),
  blood('10', 66.2, 35.4, 0),
  rags('12a', 66.4, 37.6, 30),
  rags('1b', 71.6, 36, 90),
  ['B:Blanket_Animal_Hide_01', 62.6, 32.6, 20, flat('Лежанка карги', { size: [2, 1.7] })],
  ['B:Blanket_Animal_Hide_02', 63.4, 33.6, 80, flat('Лежанка карги', { size: [1.6, 1.4], z: 2 })],
  ['D:sack_1c', 61.6, 32, 20, { name: 'Мешок безделушек', z: 3 }],
  ['D:sack_1a', 61.4, 33, 300, { name: 'Мешок безделушек', z: 3 }],
  pile(1, 61.4, 36.4, 0),
  pile(5, 64.8, 38.2, 30),
  pile(4, 70.6, 25.4, 60, 1.2),
  pile(2, 66.4, 28.6, 0),
  bones(20, 64.4, 24.4, 0),
  bone(68.4, 27.4, 60),
  bone(65.6, 35, 110),
  boulder(37, 64, 18.7, 0, 0.8),
  boulder(30, 63.4, 21, 40),
  boulder(33, 65.8, 21.9, 10),
  boulder(31, 63.7, 22.2, 60, 0.9),
  boulder(40, 63.8, 23.2, 300, 0.8),
  boulder(39, 69.2, 29.4, 30, 0.7),
  ['B:Log_Firewood_03', 65, 34.2, 30, small('Дрова', { scale: 1.4 })],
  ['B:Log_Firewood_05', 65.2, 34.5, 340, small('Дрова', { scale: 1.4 })],
]

export const UP_ITEMS: Item[] = [
  // рисунки: под ними пусто, только лёд да камни
  boulder(32, 18.4, 7.9, 30, 0.9),
  boulder(28, 13, 7, 80, 0.8),
  stone(17, 16.6, 9.6),
  stone(24, 7.2, 11.6),
  stone(22, 13.2, 11.8, 60),

  // грот стенаний
  column(38, 21.7, 15.8),
  column(31, 24.7, 15.7),
  column(27, 20.5, 18.4),
  boulder(35, 26.2, 14.4, 20, 0.8),
  boulder(30, 23.2, 18.8, 100),
  boulder(41, 20.7, 21, 80, 0.8),
  stone(24, 15.4, 21.6),
  stone(17, 22.8, 17, 50),

  // второй ход и мост
  boulder(32, 11, 23, 0, 0.9),
  boulder(28, 6.4, 19.2, 30),
  stone(22, 14.6, 24.6),
  stone(24, 21, 24.2),

  // старый лагерь
  ['D:campfire_1a', 41, 30.5, 0, { name: 'Погасший костёр', scale: 1.5, flat: true }],
  ['B:Pit_Fire_04', 41, 30.5, 20, small('Обугленные поленья', { size: [0.9, 0.9], tint: '#4b4642' })],
  ['I:paper_3a', 40.75, 30.2, 30, small('Обгорелая страница дневника', { z: 5, tint: '#c9ab7e' })],
  ['I:paper_4a', 41.3, 30.3, 200, small('Обгорелая страница дневника', { z: 5, tint: '#c9ab7e' })],
  ['I:paper_5a', 41.05, 30.85, 95, small('Обгорелая страница дневника', { z: 5, tint: '#c9ab7e' })],
  ['D:sleeping_mat_4a', 43.3, 27.8, 74, { name: 'Брошенная лежанка', scale: 1.25, z: 3 }],
  ['B:Log_Firewood_03', 42.5, 30.6, 5, small('Дрова', { scale: 1.3 })],
  ['B:Log_Firewood_05', 42, 31.4, 330, small('Дрова', { scale: 1.3 })],
  stone(21, 39.4, 28),
  stone(24, 40, 28.7, 30),
  stone(25, 39.3, 29, 90),
  boulder(39, 39.6, 22, 20, 0.8),

  // логово волка: пол в костях
  pile(5, 16.8, 34.4, 0, 1.1),
  pile(2, 19.4, 34.8, 60),
  pile(4, 23.6, 33, 0),
  pile(1, 23.2, 35.6, 90),
  bones(18, 19.6, 30.4, 40),
  bones(16, 16.2, 33, 140),
  bones(20, 24.6, 31.4, 0),
  ['D:skull_02', 20.6, 32.8, 30, flat('Олений череп')],
  ['K:skeleton_horse_chest_01', 18.4, 35.6, 10, flat('Рёбра', { scale: 1.4 })],
  bone(17.6, 35.2, 30),
  bone(20.4, 33.8, 110),
  bone(22.4, 34, 60),
  bone(18.8, 29.6, 160),
  bone(24.2, 34.4, 20),
  bone(11.4, 31.2, 70),
  blood('03', 20, 31.6, 0),
  blood('07', 13.2, 32.8, 190, 0.8),
  ['B:Blanket_Animal_Hide_02', 23.7, 31.2, 0, flat('Клочья шкур', { size: [1.7, 1.5] })],
  boulder(36, 15.7, 30.6, 20, 0.7),
  boulder(33, 21, 30.6, 0),
]
