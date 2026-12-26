/** Обстановка мельницы: мусор, тюфяки, жёрнов; осенью — мастерская, зимой — мясная лавка. 0° — спинка вверх, 90 — вправо, 180 — вниз, 270 — влево. */
import type { Item, Look } from '../plan'

const flat = (name: string): Look => ({ name, flat: true, z: 1 })
const waist = (name: string): Look => ({ name, ft: 3, move: true })
const tall = (name: string): Look => ({ name, ft: 7, move: true })
const small = (name: string): Look => ({ name, z: 4 })
export const candle = (x: number, y: number, light = 5): Item => ['D:candle_3a', x, y, 0, { name: 'Огарок', z: 4, light, steady: true, scale: 0.7 }]
const web = (ref: string, x: number, y: number, rot: number): Item => [ref, x, y, rot, { name: 'Паутина', flat: true, z: 5, scale: 0.8 }]

/** каменные ступени веером от стены башни до внутренней стены (она к верху отходит); пол площадки начинается у кромки последней, см. LANDING в place.ts; lower — снизу, оттуда дальние ступени выше и светлее */
const steps = (lower: boolean): Item[] =>
  Array.from({ length: 11 }, (_, i) => {
    const deg = 188 + i * 5.03
    const a = (deg * Math.PI) / 180
    const inner = 3.48 - i * 0.028
    const mid = (4.55 + inner) / 2
    const shade = Math.min(255, Math.round(180 + ((lower ? i : i + 1) * 75) / 11)).toString(16)
    return [
      'B:pillar_stone_15',
      1.5 + mid * Math.cos(a),
      -0.55 + mid * Math.sin(a),
      deg - 180,
      { ...flat('Ступень'), size: [4.55 - inner, 0.42], tint: `#${shade.repeat(3)}` },
    ]
  })

export const PLACE_GROUND: Item[] = [
  ...steps(true),
  ['D:toilet_3a', 5.42, 0.55, 180, { ...waist('Дыра в полу'), size: [0.6, 0.6] }],
  ['D:pillar_stone_1b', 1.45, -0.55, 0, { name: 'Опора жёрнова', size: [0.8, 0.8], ft: 15, move: true, sight: true }],
]
export const PLACE_UPPER: Item[] = [
  ...steps(false),
  // жёрнов и то, что осталось от механизма
  ['D:gear_7a', 1.5, -0.45, 20, { ...waist('Старый жёрнов'), size: [1.25, 1.25], tint: '#b5b2ab' }],
  ['D:gear_3a', 2.05, -0.95, 15, { name: 'Ржавое колесо', z: 4, size: [0.95, 0.95], tint: '#c2a58c' }],
  ['D:broken_beam_1a', 1.45, -1.35, 12, { name: 'Сломанный вал', z: 5, scale: 0.7 }],
  ['B:Broken_Plank_01', -1.2, -1.1, 70, flat('Гнилая доска')],
  ['B:Broken_Plank_03', -0.7, -2, 20, flat('Гнилая доска')],
]

const camp = (x: number, y: number, rot: number): Item => ['B:Bed_Cot_01', x, y, rot, { name: 'Тюфяк', flat: true, z: 1, size: [0.75, 1.45], tint: '#b9a883' }]
const rags = (kind: string, x: number, y: number, rot: number): Item => [`D:clothing_rubble_${kind}`, x, y, rot, { name: 'Тряпьё', flat: true, z: 2 }]
const junk = (ref: string, name: string, x: number, y: number, rot = 0): Item => [ref, x, y, rot, { name, z: 2, scale: 0.85 }]

/** запущенный дом: мусор, выбитые окна, голуби */
export const RUIN_GROUND: Item[] = [
  junk('B:Broken_Crate_01', 'Обломки ящика', -1.9, 1.5, 20),
  junk('I:rubble_bricks_4a', 'Битая черепица', -0.3, 5.6, 40),
  junk('B:Broken_Stool_01', 'Сломанный табурет', 3.4, 0.5, 30),
  junk('I:rubble_bricks&wood_2a', 'Обломки с потолка', -0.75, -0.75, 10),
  web('D:web_02', 0.6, 0.45, 0),
]
export const RUIN_UPPER: Item[] = [
  junk('I:rubble_bricks&wood_4a', 'Обломки крыши', 1.3, 0.35, 0),
  junk('I:rubble_bricks&wood_3a', 'Обломки крыши', 0.7, -1.3, 60),
  junk('I:rubble_bricks_4a', 'Битая черепица', 2.1, -3.6, 30),
  web('D:web_07', 0.5, 0.5, 270),
  web('D:web_05', 2.4, -4, 0),
  ...DOVES(),
]
/** две голубятни: дыры в крыше, гнёзда на стропилах */
function DOVES(): Item[] {
  return [
    ['D:broken_beam_4a', -1.4, 1.7, 60, { name: 'Гнилое стропило', z: 4 }],
    ['D:nest_1', -0.6, 1, 0, { ...small('Гнездо'), scale: 0.8 }],
    ['D:nest_1', -1.9, 2, 40, { ...small('Гнездо'), scale: 0.8 }],
    ['D:dove_1a', -0.6, 2.4, 30, small('Голубь')],
    junk('I:rubble_bricks_2a', 'Битая черепица', -0.7, 3, 0),
    ['D:broken_beam_5a', 4.4, -1.4, 0, { name: 'Гнилое стропило', z: 4, scale: 1.4 }],
    ['B:Bird_Nest', 5.3, -0.6, 0, { ...small('Гнездо'), scale: 0.8 }],
    ['D:nest_1', 3.6, -3.6, 0, { ...small('Гнездо'), scale: 0.8 }],
    ['D:nest_1', 5.4, -2.2, 70, { ...small('Гнездо'), scale: 0.8 }],
    ['D:dove_1b', 4.6, -2.9, 200, small('Голубь')],
    ['D:dove_3a', 4.9, 0.2, 100, small('Голубь')],
    ['D:dove_2a', 3.9, -0.4, 330, small('Голубь')],
    junk('I:rubble_bricks_3a', 'Битая черепица', 3.8, 0.4, 0),
    junk('I:rubble_bricks_4a', 'Битая черепица', 4.9, -3.4, 90),
  ]
}
export const PIGEONS: Item[] = DOVES()

/** постояльцы без крыши: тюфяки, тряпьё, стол из ящика */
const CAMP_TOWER: Item[] = [
  camp(0.65, -3.4, 0),
  camp(4.9, -1.5, 90),
  rags('3a', 1.6, -4, 30),
  ['I:crate_4d', 2.9, -2.4, 10, { ...waist('Ящик вместо стола'), scale: 0.8 }],
  candle(2.9, -2.4),
  junk('B:Broken_Crate_05', 'Обломки', 3.9, -3.3, 40),
  camp(2, 1.65, 90),
  rags('7a', 3.4, 1.7, 0),
  junk('B:Barrel_Broken_01', 'Разбитая бочка', 3.2, 3.3, 20),
  camp(3.5, 5.2, 0),
  camp(1.6, 8.6, 0),
  rags('5b', 2.6, 6.2, 60),
  ['D:sack_2b', 1.5, 5.5, 0, small('Мешок')],
  candle(2.5, 7.3),
]
const CAMP_CORNER: Item[] = [
  camp(3.5, 12.4, 0),
  camp(2.9, 15.3, 90),
  camp(-0.4, 14, 90),
  rags('1a', 1.7, 11, 20),
  rags('9a', 0.6, 15.4, 0),
  ['B:Table_Broken_Side_01', 1.7, 13.2, 0, waist('Перевёрнутый стол')],
  candle(1.1, 12.3),
  junk('B:Chair_Broken_Side_01', 'Сломанный стул', 0.7, 11.5, 0),
]
const CAMP_WEST: Item[] = [
  camp(-10.4, 10.1, 0),
  camp(-7.6, 11.7, 0),
  camp(-9.5, 12.4, 90),
  rags('2b', -8.7, 9.7, 0),
  ['I:crate_5b', -9.1, 11, 20, { ...waist('Ящик вместо стола'), scale: 0.7 }],
  candle(-9.1, 11),
]
const CAMP_MIDDLE: Item[] = [
  camp(-2.6, 10.1, 0),
  camp(-5.2, 12.4, 90),
  rags('6a', -4.2, 10.6, 40),
  junk('B:Barrel_Broken_Side_03', 'Разбитая бочка', -5.4, 10.2, 0),
  ['D:bucket_2a', -3.6, 12.3, 0, small('Ведро')],
  candle(-4, 11.6),
]
export const CAMPS: Item[] = [...CAMP_TOWER, ...CAMP_CORNER, ...CAMP_WEST, ...CAMP_MIDDLE]
export const WINTER_CAMPS: Item[] = [...CAMP_TOWER, ...CAMP_CORNER]

/** единственная чистая комната: кровать, шкаф напротив окна, лампа */
export const LOCKED_ROOM: Item[] = [
  ['D:bigbed_3a', 2.85, 2.72, 180, { ...waist('Большая кровать'), size: [1.4, 1.55] }],
  ['D:armoire_1b', 4.2, 1.45, 0, tall('Шкаф')],
  ['D:lantern_1c', 3.95, 2.45, 0, { name: 'Фонарь', z: 5, light: 15, steady: true }],
]
export const CLOSET_RUBBLE: Item[] = [
  ['I:rubble_bricks&wood_4a', 1, 3.1, 90, { name: 'Рухнувшая крыша', ft: 3, move: true }],
  ['I:rubble_bricks&wood_2a', 0.7, 1.9, 0, { name: 'Рухнувшая крыша', ft: 3 }],
]
export const ATTIC_SHOVELS: Item[] = [
  ['D:shovel_2a', 5.2, 1.5, 40, small('Лопата')],
  ['D:shovel_2a', 3.3, 1.5, 80, small('Лопата')],
]
export const PENTAGRAM: Item[] = [
  ['B:Magic_Circle_0c', 1, 2.5, 0, { ...flat('Пентаграмма из крови'), size: [1.7, 1.7], tint: '#a03030' }],
  ...(
    [
      [1, 1.75],
      [1.7, 2.3],
      [1.45, 3.15],
      [0.55, 3.15],
      [0.3, 2.3],
    ] as const
  ).map(([x, y]): Item => ['D:candle_1a', x, y, 0, small('Лужица воска')]),
]

const picture = (n: number, x: number, y: number, rot: number): Item => [`B:Painting_Wall_0${n}`, x, y, rot, { name: 'Картина Келайн: чудовище', z: 4 }]
/** дом художницы: пыльная мебель, холсты, комната Васпера в восточном крыле */
export const ARTIST_GROUND: Item[] = [
  picture(2, 3, -0.14, 180),
  picture(1, 2.2, 1.16, 0),
  picture(3, 1.16, 8.6, 270),
  picture(4, 0.16, 11.6, 270),
  picture(1, -6.84, 11, 270),
  picture(2, -7.16, 11, 90),
  picture(3, -0.16, -2.7, 90),
  ['D:sofa_2a', 1.7, -4, 0, waist('Продавленный диван')],
  ['D:table_round_3a', 3.6, -2.5, 0, { ...waist('Стол'), size: [1.3, 1.3] }],
  ['B:Painting_Upright_Covered', 5, -1.3, 90, waist('Холст под тряпкой')],
  ['D:cabinet_1a', 2.6, 3.55, 180, tall('Шкаф с посудой')],
  ['B:Painting_Upright_02', 2.9, 6.2, 20, waist('Старый холст')],
  ['D:chest_4aa', 3.4, 9.55, 180, waist('Сундук')],
  // Васпер
  ['D:bed_1a', 3.4, 12.45, 180, { ...waist('Кровать Васпера'), scale: 0.9 }],
  ['D:desk_1b', 1.6, 15.5, 180, waist('Стол')],
  ['D:chair_2b', 1.6, 14.75, 0, { name: 'Стул', z: 2 }],
  candle(1.9, 15.5, 15),
  ['B:Fireplace_Square_01', 2.3, 10.5, 0, { ...tall('Очаг'), size: [1.6, 0.75], light: 15, steady: true }],
  ['I:firewood_2a', 3.5, 10.45, 0, small('Дрова')],
  ['I:firewood_2a', 3.7, 10.5, 15, small('Дрова')],
  // западное крыло: мебель под чехлами
  ['B:Cloth_Fall_Square_01', -9.4, 10.9, 20, { ...waist('Мебель под чехлом'), scale: 1.1 }],
  ['D:cabinet_3a', -8.4, 12.55, 180, tall('Шкаф')],
  ['B:Painting_Upright_01', -10.4, 12.3, 330, waist('Старый холст')],
  ['D:table_2a', -4.2, 10.8, 0, waist('Пыльный стол')],
  ['B:Cloth_Fall_Square_01', -5.2, 12.2, 90, { ...waist('Мебель под чехлом') }],
  web('D:web_07', -10.55, 9.4, 0),
  web('D:web_05', -2.5, 9.5, 0),
  web('D:web_02', 0.5, -4.4, 0),
]
export const ARTIST_UPPER: Item[] = [
  ['B:Painting_Upright_01', 1.5, -5.1, 180, { ...waist('Мольберт: ускользающий зверь'), scale: 1.2 }],
  ['D:candle_3a', 0.6, -4.3, 0, { name: 'Свечи', z: 4, light: 15, steady: true }],
  ['D:table_10a', 2.45, -4.1, 90, { ...waist('Стол с красками'), size: [1.1, 0.6] }],
  ['D:tool_9a', 2.4, -4.3, 20, small('Кисть')],
  ['D:tool_7a', 2.5, -3.85, 70, small('Кисть')],
  ['D:bottle_1a', 2.45, -3.65, 0, small('Банка из-под краски')],
  ['D:bread_1a', 0.45, -1.2, 30, { ...small('Заплесневелый хлеб'), tint: '#8fa07a' }],
  ['D:plate_1a', 0.5, -0.7, 0, { ...small('Грязная тарелка'), z: 3 }],
  ['B:Rat_01', 0.45, 0.4, 40, { name: 'Крыса', z: 3 }],
  picture(1, 3.16, -1, 270),
  picture(2, -0.16, 1.8, 90),
  picture(3, 4.4, 1.16, 0),
  picture(4, 0.7, 1.16, 0),
  junk('I:rubble_bricks&wood_3a', 'Обломки крыши', 1.7, 0.45, 60),
]

const meat = (ref: string, x: number, y: number, rot: number, scale = 0.8): Item => [ref, x, y, rot, { name: 'Мясо', z: 4, scale }]
const corpse = (ref: string, x: number, y: number, rot: number): Item => [ref, x, y, rot, { name: 'Замёрзшее тело', z: 2, scale: 0.75, tint: '#9fb4cc' }]
/** лавка Траккуса и запертая кладовая рядом */
export const BUTCHER: Item[] = [
  ['B:Bed_Floor_02', -9.3, 10.6, 90, { ...waist('Прилавок'), size: [0.8, 2] }],
  ['D:tree_stump_1a', -9.3, 12, 0, { ...waist('Колода'), scale: 1.1 }],
  ['I:knife_7a', -9.2, 11.95, 30, small('Тесак')],
  meat('I:meat_slab_2a', -9.9, 10.55, 10),
  meat('I:meat_1a', -8.8, 10.6, 60, 0.7),
  meat('I:meat_slab_3a', -9.35, 10.5, 340),
  ['D:shelf_4a', -7.35, 11, 90, tall('Полка со свёртками')],
  ['D:shelf_4a', -10.1, 9.35, 0, { ...tall('Полка со свёртками'), scale: 0.8 }],
  ['B:Blood_08', -9.2, 12.2, 0, { ...flat('Кровь'), scale: 1.2 }],
  ['B:Blood_05', -8.4, 11.6, 40, flat('Кровь')],
  ['B:Hook_Apron_01', -10.7, 11, 0, { ...small('Фартук') }],
  ['D:lantern_1c', -10.6, 12.6, 0, { name: 'Фонарь', z: 5, light: 15, steady: true }],
  // шесть тел у западной стены под брезентом
  corpse('D:body_3b', -5.9, 10.5, 90),
  corpse('D:body_8a', -5.7, 11.1, 80),
  corpse('D:body_14b', -5.9, 11.6, 95),
  corpse('D:body_5a', -5, 12.3, 60),
  corpse('D:body_7b', -4.9, 10.3, 100),
  corpse('D:body_11c', -4.7, 11.9, 0),
  ['S:tarp_square_02', -5.5, 11.2, 6, { name: 'Промасленный брезент', z: 3, size: [1.95, 1.95] }],
  ['B:Blood_07', -3.6, 11.4, 90, flat('Кровь')],
]
