/**
 * Дом смерти («Проклятие Страда», приложение B): четыре этажа дома Дёрстов и два яруса подземелья под ним.
 * Тайная лестница идёт с чердака сразу в подземелье, люк из подземелья – в охотничью комнату.
 */
import sheets from '../../../tools/quests/official/strahd.sheets.json'
import type { BattlePlan, Fighter, Pts, RoomRow } from '../plan'
import { ALTAR_ITEMS, ATTIC_ITEMS, CRYPT_ITEMS, GROUND_ITEMS, SECOND_ITEMS, THIRD_ITEMS } from './furniture'
import { ALTAR, APSE, arc, ATTIC, CRYPT, dais, EAVES, GROUND, LAIR, NEIGHBOURS, POOL, RELIQUARY, ring, SECOND, STAIR, THIRD, WALLS, WELL } from './walls'

const F = {
  parquet: 'D:patterns/normal/wood_3c',
  herring: 'D:patterns/normal/wood_2c',
  planks: 'I:patterns/normal/wood_1d',
  plain: 'I:patterns/normal/wood_1b',
  marble: 'I:patterns/normal/tiled_1a',
  // наверху дом не притворяется: доски серые от пыли
  dusty: 'D:patterns/normal/wood',
  bath: 'D:patterns/normal/tiles_1d',
  slab: 'I:patterns/normal/stone_tiles_1b',
  masonry: 'I:patterns/normal/concrete_1d',
  clay: 'I:patterns/normal/concrete_2d',
  trodden: 'D:patterns/normal/rocks_1c',
  flags: 'I:patterns/normal/tiled_1c',
  water: 'B:terrain/ch_greenwater',
  roof: 'D:patterns/normal/roof_blue',
  shingle: 'D:patterns/normal/roof_blue',
  gravel: 'D:patterns/normal/pebbles_1b',
  grass: 'B:terrain/grassmix_dark',
  silt: 'S:terrain/ch_dirtdark_base',
}
const box = (x: number, y: number, w: number, h: number): Pts => `${x},${y} ${x + w},${y} ${x + w},${y + h} ${x},${y + h}`

const around = (on: string): RoomRow[] => [
  ['Двор', on, box(-11, -3, 21, 27), F.grass, 1, false],
  ['Улица', on, '-11,13.6 -7,13.3 -1,13.7 5,13.3 10,13.7 10,18.2 6,18.5 0,18.1 -6,18.6 -11,18.2', F.gravel, 1, false],
  ['Дорожка к дому', on, '0.3,11 1.9,11 2.1,14 0.1,14', F.gravel, 1, false],
  ...NEIGHBOURS.map((pts): RoomRow => ['Крыша пустого дома', on, pts, F.roof, 1, false]),
]
/** общее для трёх этажей: кладка за круглой стеной и шахта тайной лестницы */
const core = (on: string): RoomRow[] => [
  ['Кладка', on, `4.5,4 6,4 6,5.5 ${arc(STAIR, 0, -90)}`, F.masonry, 0.5],
  ['Кладка', on, `6,5.5 6,7 4.5,7 ${arc(STAIR, 90, 0)}`, F.masonry, 0.5],
  ['Колодец лестницы', on, arc(WELL, 0, 351), F.herring, on === GROUND ? 0.35 : 0],
  ['21. Шахта тайной лестницы', on, box(0, 3, 1, 1), F.slab, 0.1],
]
const HALL: Pts = '0,4 6,4 6,7 0,7'

const ROOMS: RoomRow[] = [
  ...around(GROUND),
  ['1А. Крыльцо', GROUND, box(0, 10, 2, 1), F.slab, 0.7],
  ['1Б. Прихожая', GROUND, box(0, 7, 2, 3), F.parquet, 0.5],
  ['2А. Главный холл', GROUND, HALL, F.herring, 0.5],
  ['2А. Главный холл', GROUND, box(3, 3, 1, 1), F.herring, 0.5],
  ['2Б. Гардероб', GROUND, box(2, 3, 1, 1), F.planks, 0.5],
  ['3. Охотничья комната', GROUND, box(2, 7, 4, 4), F.planks, 0.4],
  ['4А. Кухня', GROUND, box(4, 1, 2, 3), F.slab, 0.5],
  ['4Б. Кладовая', GROUND, box(4, 0, 2, 1), F.slab, 0.5],
  ['5. Столовая', GROUND, '0,0 4,0 4,3 2,3 2,4 1,4 1,3 0,3', F.parquet, 0.45],
  ...core(GROUND),

  ...around(SECOND),
  ['6. Верхний холл', SECOND, HALL, F.herring, 0.5],
  [
    'Мраморная площадка',
    SECOND,
    `3.55,4 4.5,4 ${arc(STAIR, -90, -84)} ${arc(WELL, -84, -230)} ${arc(STAIR, 130, 90)} 3.55,7`,
    'I:patterns/normal/carpet_1b',
    0.45,
  ],
  ['7А. Комната слуг', SECOND, box(4, 1, 2, 3), F.planks, 0.5],
  ['7Б. Гардероб слуг', SECOND, box(3, 3, 1, 1), F.planks, 0.5],
  ['8. Библиотека', SECOND, '0,0 4,0 4,3 3,3 3,4 1,4 1,3 0,3', F.parquet, 0.4],
  ['9. Тайная комната', SECOND, box(4, 0, 2, 1), F.planks, 0.5],
  ['10. Музыкальная комната', SECOND, box(0, 7, 6, 4), F.parquet, 0.45],
  ...core(SECOND),

  ...around(THIRD),
  ['11. Площадка', THIRD, '1,3 3,3 3,4 6,4 6,7 2,7 2,4 1,4', F.dusty, 0.5],
  ['12А. Спальня хозяев', THIRD, '0,0 3,0 3,-0.4 4,-0.4 4,0 5,0 5,2 6,2 6,4 4,4 4,3 0,3', F.dusty, 0.5],
  ['12Б. Пустой шкаф', THIRD, box(3, 3, 1, 1), F.dusty, 0.5],
  ['12В. Балкон', THIRD, box(5, 0, 1, 2), F.slab, 1, false],
  ['13. Ванная', THIRD, box(0, 4, 2, 2), F.bath, 0.5],
  ['14. Бельевая', THIRD, box(0, 6, 2, 1), F.dusty, 0.5],
  ['Тайная лестница на чердак', THIRD, box(3, 7, 3, 1), F.dusty, 0.15],
  ['15А. Комната няни', THIRD, '2,7 3,7 3,8 6,8 6,11 2,11', F.dusty, 0.5],
  ['15Б. Детская', THIRD, box(0, 7, 2, 2), F.dusty, 0.5],
  ['15В. Балкон над входом', THIRD, box(0, 9, 2, 2), F.slab, 1, false],
  ...core(THIRD),

  ...around(ATTIC),
  ['Балкон внизу', ATTIC, box(5, 0, 1, 2), F.slab, 1, false],
  ['Балкон внизу', ATTIC, box(0, 9, 2, 2), F.slab, 1, false],
  ...EAVES.map((pts): RoomRow => ['Крыша дома', ATTIC, pts, F.shingle, 1, false]),
  ['16. Чердачный холл', ATTIC, '1,3 5,3 5,2.65 6,2.65 6,5 5,5 5,7 3,7 3,4 1,4', F.dusty, 0.5],
  ['17. Спальня с куклой', ATTIC, '3,7 4,7 4,8 6,8 6,10 5,10 5,11 3,11 3,10.5 2.6,10.5 2.6,9.5 3,9.5', F.dusty, 0.5],
  ['18. Чулан', ATTIC, '0,4 3,4 3,8.55 2,8.55 2,9 1,9 1,8.55 0,8.55', F.dusty, 0.5],
  ['19. Пустая спальня', ATTIC, box(0, 0, 2, 3), F.dusty, 0.5],
  ['20. Детская', ATTIC, box(2, 0, 3, 3), F.dusty, 0.5],
  ['21. Тайная лестница', ATTIC, box(0, 3, 1, 1), F.slab, 0.5],
  ['Лестница вниз', ATTIC, '5,5 6,5 6,8 4,8 4,7 5,7', F.dusty, 0.25],

  ['22. Ходы', CRYPT, '-5,2 -3,2 -3,3 -4,3 -4,5 -5,5', F.clay, 0.75],
  ['22. Ходы', CRYPT, '0,1 3,1 3,2 4,2 4,3 3,3 3,6 4,6 4,7 3,7 3,8 2,8 2,7 1,7 1,6 2,6 2,4 0,4 0,3 2,3 2,2 0,2', F.clay, 0.75],
  ['23. Семейные склепы', CRYPT, box(4, 1, 1, 3), F.clay, 0.75],
  ['23. Семейные склепы', CRYPT, box(4, 5, 1, 3), F.clay, 0.75],
  ['23. Семейные склепы', CRYPT, box(1, 5, 1, 3), F.clay, 0.75],
  ['23А. Пустой склеп', CRYPT, box(5, 1, 2, 1), F.flags, 0.75],
  ['23Б. Склеп Уолтера', CRYPT, box(5, 3, 2, 1), F.flags, 0.75],
  ['23В. Склеп Густава', CRYPT, box(5, 5, 2, 1), F.flags, 0.75],
  ['23Г. Склеп Элизабет', CRYPT, box(5, 7, 2, 1), F.flags, 0.75],
  ['23Д. Склеп Розы', CRYPT, box(-1, 5, 2, 1), F.flags, 0.75],
  ['23Е. Склеп Шипа', CRYPT, box(-1, 7, 2, 1), F.flags, 0.75],
  ['24. Келья новичков', CRYPT, '-3,0 0,0 0,5 -1,5 -1,7 -4,7 -4,3 -3,3', F.clay, 0.75],
  ['25. Колодец', CRYPT, '-9,5 -5,5 -4,5 -4,8 -2,8 -2,9 -9,9 -9,8 -8,8 -8,6 -9,6', F.clay, 0.75],
  ['25А–Б. Кельи', CRYPT, box(-9, 3, 4, 2), F.clay, 0.75],
  ['25В. Келья', CRYPT, box(-10, 6, 2, 2), F.clay, 0.75],
  ['25Г–Д. Кельи', CRYPT, box(-9, 9, 4, 2), F.clay, 0.75],
  [
    '26. Ход с ямой',
    CRYPT,
    '-2,8 1,8 1,10 0,10 0,9 -1,9 -1,12 1,12 1,11 3,11 3,12 4,12 4,14 3,14 3,13 2,13 2,15 4,15 4,16 1,16 1,13 -1,13 -1,15 -3,15 -3,12 -2,12',
    F.clay,
    0.5,
  ],
  ['27. Трапезная', CRYPT, box(1, 8, 4, 3), F.trodden, 0.75],
  ['28. Ниша', CRYPT, box(5, 9, 1, 1), F.trodden, 0.15],
  ['31. Часовня Тёмного владыки', CRYPT, `4,13 7,13 ${APSE} 7,18 4,18`, F.flags, 0.75],
  ['32. Люк наверх', CRYPT, box(5, 10, 1, 3), F.flags, 0.35],
  ['33. Кабинет главы культа', CRYPT, box(1, 16, 3, 3), F.trodden, 0.75],
  ['33. Ход за дверью', CRYPT, box(4, 18, 2, 1), F.clay, 0.75],
  ['34. Спальня главы культа', CRYPT, '-3,17 1,17 1,18 0,18 0,20 -3,20', F.trodden, 0.75],
  ['Трещина', CRYPT, box(-2, 16, 1, 1), F.clay, 0.2],
  ['Трещина', CRYPT, box(-4, 18, 1, 1), F.clay, 0.2],

  ['30. Лестница', ALTAR, box(-3, 8, 1, 5), F.clay, 0.7],
  ['30. Лестница', ALTAR, box(-2, 8, 1, 1), F.clay, 0.7],
  ['35. Реликварий', ALTAR, RELIQUARY, F.trodden, 0.7],
  ['Ход к тюрьме', ALTAR, '0,11 1,11 1,13 -2,13 -2,12 0,12', F.clay, 0.7],
  ['Ход к решётке', ALTAR, box(2, 11, 1, 2), F.clay, 0.7],
  ['36. Тюрьма', ALTAR, box(-3, 13, 3, 7), F.clay, 0.7],
  ['38. Ритуальный зал', ALTAR, box(0, 13, 8, 8), F.slab, 0.6],
  ['Логово Лоргота', ALTAR, LAIR, F.clay, 0.7],
  ...[POOL, LAIR, box(2, 12, 1, 1)].flatMap((pts): RoomRow[] => [
    ['Илистое дно', ALTAR, pts, F.silt, 0.6],
    ['Мутная вода, 2 фута', ALTAR, pts, F.water, 0.6],
  ]),
  ['Ступени помоста', ALTAR, dais(1.6), F.flags, 0.7],
  ['Помост', ALTAR, dais(1), F.slab, 0.8],
]

/** никто в доме не стоит на виду: доспех и метла притворяются вещами, прочие ждут, пока их тронут */
const foe = (label: string, sheet: string, x: number, y: number, on: string, size?: number): Fighter => [
  label,
  x,
  y,
  'enemies',
  { on, sheet, hidden: true, ...(size && { size }) },
]
const FIGHTERS: Fighter[] = [
  ['Воин', 0.5, 12.5, 'party'],
  ['Плут', 1.5, 12.5, 'party'],
  ['Жрица', 0.5, 13.5, 'party'],
  ['Волшебник', 1.5, 13.5, 'party'],
  // крысы сидят в стенах и выходят, когда дом начинает мстить
  foe('Рой крыс', 'Рой крыс', 0.5, 3.5, GROUND),
  foe('Чёрные латы', 'Оживлённый доспех', 2.5, 5.5, THIRD),
  foe('Метла', 'Оживлённая метла атаки', 0.6, 6.5, THIRD),
  foe('Дух няни', 'Спектр', 2.6, 10.4, THIRD),
  foe('Роза', 'Привидение', 3, 1.05, ATTIC),
  foe('Шип', 'Привидение', 4, 1.05, ATTIC),
  foe('Многоножки', 'Рой насекомых', 6.5, 7.5, CRYPT),
  foe('Грик', 'Грик', 5.5, 9.5, CRYPT),
  // упыри зарыты там, где на плане стоят крестики
  foe('Упырь 1', 'Упырь', 2.5, 12.5, CRYPT),
  foe('Упырь 2', 'Упырь', 3.5, 13.5, CRYPT),
  foe('Упырь 3', 'Упырь', 1.5, 13.5, CRYPT),
  foe('Упырь 4', 'Упырь', 1.5, 15.5, CRYPT),
  ...(
    [
      [4.5, 14.5],
      [4.5, 16.5],
      [5.5, 17.5],
      [6.5, 14.5],
      [6.5, 16.6],
    ] as const
  ).map(([x, y], i) => foe(`Тень ${i + 1}`, 'Тень', x, y, CRYPT)),
  foe('Мимик', 'Мимик', 4.5, 18.5, CRYPT),
  foe('Густав', 'Вурдалак', -1.5, 16.5, CRYPT),
  foe('Элизабет', 'Вурдалак', -3.5, 18.5, CRYPT),
  foe('Лоргот', 'Ползающая насыпь', 3, 22.1, ALTAR, 2),
]

const SHAFT = box(0.05, 3.05, 0.9, 0.9)
const TRAPDOOR = box(5.05, 10.05, 0.9, 0.9)
const plan: BattlePlan = {
  title: 'Дом смерти',
  scene: { campaign: 'strahd', act: 1 },
  cols: 21,
  rows: 27,
  offset: [11, 3],
  levels: [
    { id: ALTAR, name: 'Алтарь', bottom_ft: -40, top_ft: -24 },
    { id: CRYPT, name: 'Подземелье', bottom_ft: -20, top_ft: -8 },
    { id: GROUND, name: 'Первый', bottom_ft: 0, top_ft: 10 },
    { id: SECOND, name: 'Второй', bottom_ft: 10, top_ft: 22 },
    { id: THIRD, name: 'Третий', bottom_ft: 22, top_ft: 30 },
    { id: ATTIC, name: 'Чердак', bottom_ft: 30, top_ft: 43 },
  ],
  darkness: 0.4,
  ground: ['I:patterns/normal/rock_3a', '#5b5560'],
  seed: 1492,
  walls: WALLS,
  rooms: ROOMS,
  paths: [],
  trees: '',
  bushes: '',
  items: { [GROUND]: GROUND_ITEMS, [SECOND]: SECOND_ITEMS, [THIRD]: THIRD_ITEMS, [ATTIC]: ATTIC_ITEMS, [CRYPT]: CRYPT_ITEMS, [ALTAR]: ALTAR_ITEMS },
  fighters: FIGHTERS,
  sheets,
  exits: [
    { on: GROUND, at: '-10.2,16', label: 'В деревню', dir: 270 },
    { on: GROUND, at: '9.2,16', label: 'Туман', dir: 90 },
    { on: SECOND, at: '3.4,0.5', label: 'Тайная дверь', dir: 90, secret: true },
    { on: THIRD, at: '3.5,6.4', label: 'Тайная дверь', dir: 180, secret: true },
    { on: THIRD, at: '3.5,8.8', label: 'За зеркалом', dir: 0, secret: true },
    { on: ATTIC, at: '0.5,4.6', label: 'Тайная дверь', dir: 0, secret: true },
    { on: CRYPT, at: '-1.5,10.5', label: 'Яма с кольями', dir: 180, secret: true },
    { on: CRYPT, at: '5.5,13.7', label: 'Под глиной', dir: 0, secret: true },
    { on: CRYPT, at: '3.4,18.5', label: 'Дверь-мимик', dir: 90, secret: true },
    { on: ALTAR, at: '-0.6,16.5', label: 'Тайная дверь', dir: 90, secret: true },
  ],
  stairs: [
    ['Наверх, на второй этаж', ring(-46, -84), GROUND, SECOND],
    ['Вниз, в главный холл', ring(-34, 1), SECOND, GROUND],
    ['Наверх, на третий этаж', ring(44, 9), SECOND, THIRD],
    ['Вниз, в верхний холл', ring(56, 90), THIRD, SECOND],
    ['Наверх, на чердак', box(5.05, 7.05, 0.9, 0.9), THIRD, ATTIC],
    ['Вниз, на третий этаж', box(4.05, 7.05, 0.9, 0.9), ATTIC, THIRD],
    ['Вниз, в подземелье', SHAFT, ATTIC, CRYPT, true],
    ['Наверх, на чердак', SHAFT, CRYPT, ATTIC],
    ['Вниз, в подземелье', TRAPDOOR, GROUND, CRYPT, true],
    ['Наверх, в охотничью комнату', TRAPDOOR, CRYPT, GROUND],
    ['Вниз, к реликварию', box(-2.95, 12.05, 0.9, 0.9), CRYPT, ALTAR],
    ['Наверх, к ходам', box(-2.95, 12.05, 0.9, 0.9), ALTAR, CRYPT],
  ],
}
export default plan
