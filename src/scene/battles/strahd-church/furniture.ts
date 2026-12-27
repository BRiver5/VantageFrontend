/** Обстановка церкви по тексту книги (с. 47–49). 0° – спинка вверх, 90 – вправо, 180 – вниз, 270 – влево. */
import type { Item } from '../plan'
import { candle, chair, flat, litter, mist, small, steps, symbol, tall, tree, waist, web } from '../strahd-village/kit'

type XY = [number, number]
const pew = (x: number, y: number, rot: number, long: number, broken?: 'broken_bench_1b' | 'broken_bench_2b'): Item => [
  `D:${broken ?? 'bench_7a'}`,
  x,
  y,
  rot,
  { name: broken ? 'Разбитая скамья' : 'Скамья', ft: 3, size: [long, broken ? 0.65 : 0.6] },
]
const bush = (kind: string, x: number, y: number, rot: number, size: number): Item => [
  `S:bush_${kind}a`,
  x,
  y,
  rot,
  { name: 'Куст', ft: 3, z: 5, size: [size, size] },
]
const stone = (kind: string, x: number, y: number, rot = 0): Item => [`D:gravestone_${kind}`, x, y, rot, { name: 'Надгробие', ft: 3, z: 3, scale: 0.95 }]
const mound = (x: number, y: number, rot = 0): Item => ['D:grave_1b', x, y, rot, { ...flat('Могильный холмик'), scale: 0.85, tint: '#8a7f6c' }]
const KINDS = ['1a', '5a', '6b', '7b', '2a', '3b', '4b', '5c']
/** ряд могил: камень и холмик к югу от него */
const row = (y: number, ...xs: number[]) =>
  xs.flatMap((x, i): Item[] => [stone(KINDS[(i * 3 + Math.abs(Math.round(y))) % KINDS.length], x, y, ((i * 7) % 11) - 5), mound(x, y + 1.1, ((i * 5) % 9) - 4)])

/** свечи всюду, но светят только шесть: остальные рисунком */
const small_candles: XY[] = [
  [1.7, 0.35],
  [3.7, 0.3],
  [8.4, 0.35],
  [10.6, 0.3],
  [1.5, 4.65],
  [3.6, 4.7],
  [8.4, 4.7],
  [10.5, 4.65],
  [11.7, 2.4],
  [0.3, 2.5],
  [5.2, 1.3],
  [6.8, 1.4],
]
export const GROUND_ITEMS: Item[] = [
  // кладбище за церковью
  ...row(-11, -3, -1.4, 0.4, 2, 8.4, 10),
  ...row(-8.2, -3.4, -1.8, 0, 8.8, 10.4, 12),
  ...row(-5.4, -2.6, -1, 8.6, 10.2, 11.8),
  ['D:sarcophagus_2a', 3, -7.4, 0, { ...waist('Каменный саркофаг'), scale: 0.8 }],
  ['D:altar_1aa', 6, -9.2, 0, waist('Каменная плита', [1.5, 0.9])],
  ['D:gravestone_10a', 13.8, -6.6, 20, { name: 'Каменный крест', ft: 5, z: 3 }],
  tree('09', 14.8, -9.6, 40, 3.6),
  tree('12', -4, -4.2, 160, 3),
  tree('08', 15.2, 9.6, 100, 3.8),
  tree('11', -3.6, 12.4, 220, 3.4),
  bush('07', -0.9, 7.4, 30, 1.8),
  bush('10', 0.8, 9.4, 80, 2),
  bush('05', 1.1, 6.2, 10, 1),
  bush('10', 11.4, 6.6, 200, 2.1),
  bush('09', 11.6, 8.8, 140, 2),
  bush('07', 10, 10.6, 60, 1.5),
  bush('06', 12.8, 0.9, 0, 1.4),
  bush('05', 9.2, -0.7, 90, 1.1),
  bush('06', -1.2, 3.4, 45, 1.1),
  mist(-3, -9.4, 20, 5),
  mist(11, -10, 160, 5),
  mist(-3, 14.6, 80, 5),
  mist(13.6, 14, 200, 5),
  mist(4.6, -5.4, 110, 4),
  litter(8.6, -0.9, 30, 0.5, 'Осколки черепицы'),
  litter(-0.8, 6, 200, 0.5, 'Осколки черепицы'),
  steps(6, 10.3, 0, [6, 0.7], 'Ступени крыльца'),
  ['B:Broken_Plank_05', 5.75, 9.3, 0, { ...flat('Следы когтей и ожоги на дверях'), scale: 0.5 }],

  // E5f: часовня в руинах
  ['D:altar_1aa', 6, 1.05, 0, waist('Алтарь, изодранный когтями', [1.5, 0.75])],
  ['D:rope_1a', 6.5, -0.55, 0, { ...flat('Верёвка колокола'), z: 3, scale: 0.6 }],
  symbol(6, -0.98, 0),
  pew(1.4, 1.55, 340, 1, 'broken_bench_2b'),
  pew(3.4, 1.7, 25, 1.3, 'broken_bench_1b'),
  pew(2.2, 2.6, 0, 2.2),
  pew(4.8, 2.9, 20, 1.3, 'broken_bench_1b'),
  pew(1.9, 3.65, 0, 1.6, 'broken_bench_2b'),
  pew(7.5, 1.7, 45, 0.95, 'broken_bench_1b'),
  pew(10.1, 1.6, 0, 1.6, 'broken_bench_2b'),
  pew(9, 2.6, 0, 3.7),
  pew(8.9, 3.65, 0, 1.4, 'broken_bench_2b'),
  pew(10.5, 3.65, 180, 1, 'broken_bench_1b'),
  litter(2.6, 1.1, 40, 0.7),
  litter(3.6, 3.4, 120, 0.7),
  litter(4.6, 1.5, 200, 0.5),
  litter(8.6, 1.4, 10, 0.55),
  litter(7.5, 3.6, 300, 0.7),
  litter(4.3, 4.3, 70, 0.5),
  ['B:Candle_Quadstand_01', 5, 0.6, 0, { name: 'Канделябр', z: 4, scale: 0.7, light: 12, steady: true }],
  ['B:Candle_Quadstand_01', 7, 0.6, 0, { name: 'Канделябр', z: 4, scale: 0.7, light: 12, steady: true }],
  candle(0.4, 0.5, 14),
  candle(11.6, 0.5, 14),
  candle(0.5, 4.4, 14),
  candle(11.5, 4.4, 14),
  ...small_candles.map(([x, y]): Item => ['D:candle_2', x, y, 0, small('Свеча', 0.7)]),

  // E5a: тёмный коридор
  web(5.3, 8.6, 270, 0.5),
  // E5b: комната Дору, пыль за год
  ['D:bed_5c', 3.5, 7.75, 0, { name: 'Кровать с соломенным матрасом', ft: 2, size: [0.75, 1.2] }],
  symbol(3.5, 7.13, 0),
  web(2.3, 7.3, 0, 0.5),
  web(4.7, 8.7, 180, 0.4),
  // E5c: комната Донавича
  ['D:bed_5a', 3.5, 6.25, 180, { name: 'Кровать Донавича', ft: 2, size: [0.75, 1.2] }],
  ['D:side_table_1a', 4.15, 6.7, 180, waist('Столик', [0.45, 0.4])],
  ['D:lantern_1c', 4.15, 6.7, 0, { name: 'Масляная лампа', z: 5, scale: 0.6, light: 10, steady: true }],
  ['D:gravemarker_4b', 3.5, 6.88, 180, { name: 'Деревянное солнце', z: 5, scale: 0.8 }],
  // E5e: кабинет
  ['D:desk_3a', 8.5, 6.72, 180, waist('Стол: чистый пергамент, сухие чернильницы', [1, 0.45])],
  chair(8.5, 6.25, 0, 'D:chair_6a', 'Стул с пустой коробкой для пожертвований'),
  ['B:Crate_Small_01', 8.5, 6.25, 0, { ...small('Коробка для пожертвований'), size: [0.28, 0.28] }],
  ['B:Paper_Scatter_01', 8.4, 6.7, 0, small('Пергамент', 0.4)],
  ['D:cabinet_1a', 9.7, 5.6, 90, tall('Шкаф: свечи, трутница, две книги', [0.95, 0.42])],
  symbol(8.5, 6.92, 180),
  ['B:Broken_Plank_01', 8.3, 5.14, 90, { ...flat('Железный штырь: гобелена на нём нет'), z: 4, size: [0.1, 1.9], tint: '#6d6f76' }],
  // E5d: люк под цепью, лужи, черепица с крыши
  ['D:hatch_2b', 9.5, 8.45, 0, { ...flat('Люк, разбухший: Сила 12', [0.92, 0.92]), z: 2 }],
  ['B:Chain_Broken_05', 9.5, 8.45, 45, { ...flat('Цепь и замок, ключ потерян'), z: 3, scale: 0.6 }],
  litter(7.9, 7.6, 10, 0.45, 'Осколки черепицы'),
  litter(8.8, 7.5, 150, 0.35, 'Осколки черепицы'),
  litter(8.2, 8.6, 260, 0.4, 'Осколки черепицы'),
]

/** полоса света от свечей наверху падает сквозь щели в досках */
const crack = (x: number, y: number, rot: number): Item => [
  'B:Broken_Plank_01',
  x,
  y,
  rot,
  { ...flat('Свет свечей сквозь щели'), size: [0.06, 1.2], light: 5, steady: true, tint: '#ffd9a0' },
]
const post = (x: number, y: number): Item => ['I:pillar_wood_2f', x, y, 0, { name: 'Гнилая опора', ft: 12, move: true, size: [0.32, 0.32] }]
export const CELLAR_ITEMS: Item[] = [
  ...[2, 4].flatMap((y) => [1, 3, 5, 7, 9, 11].map((x) => post(x, y))),
  ...[6, 8].flatMap((y) => [3, 5, 7].map((x) => post(x, y))),
  steps(9.5, 7, 0, [0.95, 2], 'Ступени наверх, 15 футов'),
  ['D:hatch_2b', 9.5, 8.5, 0, { ...flat('Люк над площадкой', [0.85, 0.85]), z: 2 }],
  crack(4.2, 2.8, 8),
  crack(7.9, 2.6, 352),
  crack(6.1, 4.8, 90),
  crack(10.2, 3, 5),
  // угол, где год живёт Дору
  ['D:clothing_rubble_4a', 0.75, 1.6, 20, { ...flat('Логово из тряпья'), scale: 0.7 }],
  ['B:Skeleton_12', 1.6, 1.4, 60, { ...flat('Кости крыс'), scale: 0.35 }],
  ['B:Blood_03', 1.6, 2.6, 0, { ...flat('Старая кровь'), scale: 0.6 }],
  ['D:chest_4aa', 2.5, 8.6, 180, { name: 'Замшелый сундук, не заперт', ft: 2, scale: 0.75, tint: '#9fb08a' }],
  ['D:broken_beam_1b', 4.1, 6.9, 60, { ...flat('Рухнувшая балка'), scale: 0.7 }],
  ['D:broken_beam_4b', 10.8, 2.7, 110, { ...flat('Обломок балки'), scale: 0.7 }],
  litter(6.2, 7.6, 40, 0.5),
  web(0.5, 4.5, 270, 0.6),
  web(11.5, 1.5, 90, 0.6),
  web(2.5, 5.5, 0, 0.5),
  ['B:Broken_Plank_05', 8.7, 7.4, 90, { ...flat('Следы когтей на перилах'), scale: 0.4 }],
]
