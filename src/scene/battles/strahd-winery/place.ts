/**
 * Винодельня «Винный Волшебник» («Проклятие Страда», W) по плану книги: погреб, первый этаж и второй с балконом вокруг чанов.
 * Клетка плана – 5 футов. (0, 0) – северо-западный угол дома, x вправо, y вниз; все этажи совмещены по двум башенкам.
 */
import { blob, join, ribbon, smooth, write, type XY } from '../frost-dougan/place'
import { roofEdge, type Hole, type Pts, type RoomRow, type WallRow } from '../plan'
import { box, door, inner, mark, panes, rail } from '../strahd-village/kit'

export const CELLAR = 'cellar'
export const GROUND = 'ground'
export const UPPER = 'upper'
export const [WEST, NORTH, COLS, ROWS] = [-13, -14, 40, 32]
const MAP = box(WEST, NORTH, COLS, ROWS)

// ─── башенки: W11 с каменной лестницей и W12 с пандусом. Градусы от востока по часовой ───
export const SPIRAL: XY = [0, 8]
export const RAMP: XY = [13, 8]
export const around = ([cx, cy]: XY, r: number, deg: number): XY => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)]
const arc = (c: XY, r: number, from: number, to: number): Pts => {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / 10))
  return write(Array.from({ length: n + 1 }, (_, i) => around(c, r, from + ((to - from) * i) / n)))
}
/** часть башенки: зона лестницы или тень на пандусе */
export const wedge = (c: XY, from: number, to: number, r0 = 0.12, r1 = 0.98): Pts => join(arc(c, r1, from, to), arc(c, r0, to, from))
const EAST_TOWER = arc(RAMP, 1.05, -90, 180)
const WEST_TOWER = arc(SPIRAL, 1.05, 0, 270)

// ─── чаны, веранда, погрузочный двор ───
export const VATS: XY[] = [3, 5, 8, 10].map((x) => [x, 6])
export const TUBS: XY[] = [1.5, 3.5, 5.5].map((x) => [x, 1.45])
const VERANDA = box(0, 0, 7, 4)
const DOCK = box(12, 0, 4, 5)
/** яма двора, куда заезжает фургон */
const BAY = box(13, 0, 2, 4)
export const HATCH = box(13, 2, 2, 2)
/** середина зала: с балкона видно пол внизу */
export const VOID = box(2, 4, 9, 3)
export const BALCONY: Pts = '1,4 2,4 2,7 11,7 11,4 12,4 12,8 1,8'

// ─── погреб ───
const CAVE: Pts = '6,3.5 1.2,3.5 1.6,3.1 2,2.7 3,2.6 3.4,2.2 4,2 5.5,1.9 6.2,2.15 7.8,2 8.5,2.25 9.3,2.4 9.7,2.9 10.3,3 10.8,3.5 7,3.5'
const BACK_STAIR = box(7, 8, 4, 1)
/** коричневая плесень: десять пятен у арки и в пещере */
const MOLD: [number, number, number][] = [
  [2.2, 3.15, 0.35],
  [3.2, 2.9, 0.45],
  [4.2, 2.45, 0.4],
  [4.7, 3.1, 0.4],
  [5.6, 2.35, 0.45],
  [6.1, 3.15, 0.4],
  [7.1, 2.5, 0.45],
  [7.6, 3.1, 0.35],
  [8.6, 2.75, 0.45],
  [9.7, 3.2, 0.35],
]

// ─── двор и виноградник ───
const ROAD: Pts = '14.2,-14 14.3,-11 13.7,-8 13.9,-4.6 14,-1.8 14,1.2'
const FRONT: Pts = '18.1,-0.1 17.4,-1.3 15.6,-2 12,-2 8,-1.7 4,-1.6 1,-1.6 -0.7,-0.9 -1.3,0.6 -1.3,2.4 -1.2,4.5'
const BACK: Pts = '9.8,9.5 10.7,10 11.2,11.2 12,12.6 14.6,14.8 17.6,16.2 18.4,18'
/** ряд лозы: x, откуда и докуда */
const row = (x: number, from: number, to: number): Pts => {
  const n = Math.ceil((to - from) / 1.5)
  return write(Array.from({ length: n + 1 }, (_, i): XY => [x + 0.09 * Math.sin(i * 2.1 + x), from + ((to - from) * i) / n]))
}
const every = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step)
export const VINES: Pts[] = [
  ...every(-12, 10.4, 1.6).map((x) => row(x, -13.4, -4)),
  ...every(-12, -5.6, 1.6).map((x) => row(x, -2, 17.4)),
  ...every(-4, 8.8, 1.6).map((x) => row(x, 12.2, 17.4)),
  ...every(14.8, 21.2, 1.6).map((x) => row(x, x < 18 ? 8.6 : 7, x < 17.5 ? 12.8 : 14.6)),
  ...every(22.8, 26, 1.6).map((x) => row(x, -13.4, 17.4)),
]
const FENCES: Pts[] = ['-13,-3 -4,-3.1 4,-2.9 12.2,-3', '12.2,-3 12,-8 12.4,-14', '21.4,-14 21.6,-8 21.4,-3.2']

const GRASS = 'B:terrain/grassmix_dark'
const DARK = 'S:terrain/ch_dirtdark_base'
const SHADE = 'S:terrain/ch_dirtdark_detail'
const DIRT = 'N:terrain/ch_dirty'
const F = {
  slab: 'I:patterns/normal/stone_tiles_1c',
  stone: 'I:patterns/normal/stone_tiles_1b',
  planks: 'I:patterns/normal/wood_1b',
  room: 'I:patterns/normal/wood_1d',
  old: 'D:patterns/normal/wood',
  roof: 'D:patterns/normal/roof_blue',
  cave: 'I:patterns/normal/rock_3a',
}
const out = (on: string, name: string, pts: Pts, floor: string, alpha?: number): RoomRow => [name, on, pts, floor, 1, false, alpha]
const yard = (on: string): RoomRow[] => [
  out(on, 'Виноградник', MAP, DARK),
  out(on, 'Виноградник', MAP, GRASS),
  ...[box(-13, -14, 24.2, 10.6), box(-13, -2.4, 8.2, 20.4), box(-4.8, 11.6, 14.4, 6.4), box(22, -14, 5, 32)].map((b) => out(on, 'Виноградник', b, SHADE, 0.55)),
  out(on, 'Тропа', ribbon(smooth(FRONT), 0.62, 0.05), DIRT, 0.9),
  out(on, 'Дорога', ribbon(smooth(ROAD), 0.95, 0.05), DIRT),
  out(on, 'Тропа', ribbon(smooth(BACK), 0.42, 0.03), DIRT, 0.9),
  ...(on === GROUND ? [] : [out(on, 'Двор внизу', MAP, SHADE, 0.7)]),
]
const STABLE_ROOF: Pts = '16.15,-0.1 20.15,-0.1 20.15,3.15 16.15,3.15'
const SHOP_ROOF: Pts = '3.85,8.15 9.2,8.15 9.2,10.15 4.4,10.15 3.85,9.6'
const FLUE: Pts = '4,9.5 4.5,10 4,10.5 3.5,10'
const PRIVY = box(-3, 4, 1, 1)
const PRIVY_ROOF = box(-3.15, 3.85, 1.3, 1.3)

export const ROOMS: RoomRow[] = [
  // погреб
  ['W14a. Винный погреб', CELLAR, box(0, 4, 6, 4), F.stone, 0.45],
  ['W14b. Винный погреб', CELLAR, box(7, 4, 6, 4), F.stone, 0.45],
  ['W14. Винный погреб', CELLAR, box(6, 7, 1, 1), F.stone, 0.45],
  ['W15. Ледяной ход', CELLAR, box(6, 3.4, 1, 3.6), F.cave, 0.35],
  ['W15. Коричневая плесень', CELLAR, CAVE, F.cave, 0.6],
  ...MOLD.map(([x, y, r], i): RoomRow => ['Коричневая плесень', CELLAR, blob(x, y, r, i * 1.7), DIRT, 0.6, undefined, 0.85]),
  ['W13. Задняя лестница', CELLAR, BACK_STAIR, F.slab, 0.45],
  ['W11. Винтовая лестница', CELLAR, arc(SPIRAL, 1.05, 0, 350), F.slab, 0.5],
  ['W12. Спуск для бочек', CELLAR, arc(RAMP, 1.05, 0, 350), F.old, 0.5],

  // первый этаж
  ...yard(GROUND),
  out(GROUND, 'Каменная плита', '-0.35,-0.35 7,-0.35 7,4 -0.35,4', F.slab),
  ['W5. Веранда', GROUND, VERANDA, F.slab, 0.9],
  ['W4. Новые бочки', GROUND, box(7, 0, 3, 4), F.stone, 0.55],
  ['W3. Бондарная', GROUND, box(10, 0, 2, 4), F.stone, 0.6],
  ['W2. Погрузочный двор', GROUND, DOCK, F.planks, 0.85],
  ['W2. Погрузочный двор', GROUND, BAY, DIRT, 0.85],
  ['W1. Конюшня', GROUND, box(16, 0, 4, 3), DIRT, 0.7],
  ['W1. Конюшня', GROUND, box(16, 1, 4, 2), 'S:terrain/ch_hay_to_dirt', 0.7],
  ['W9. Бродильный зал', GROUND, box(0, 4, 12, 4), F.stone, 0.65],
  ['W8. Чулан с плащами', GROUND, box(0, 4, 1, 2), F.old, 0.6],
  ['Проход к спуску', GROUND, '12,5 13,5 13,8 12,8', F.stone, 0.65],
  ['W10. Стеклодувная', GROUND, '4,8 9.05,8 9.05,10 4.5,10 4,9.5', F.stone, 0.65],
  out(GROUND, 'Труба', FLUE, SHADE),
  ['W11. Винтовая лестница', GROUND, arc(SPIRAL, 1.05, 0, 350), F.slab, 0.7],
  ['W12. Спуск для бочек', GROUND, arc(RAMP, 1.05, 0, 350), F.old, 0.7],
  ['W7. Уборная', GROUND, PRIVY, F.old, 0.6],

  // второй этаж
  ...yard(UPPER),
  out(UPPER, 'Крыша конюшни', STABLE_ROOF, F.roof),
  out(UPPER, 'Крыша стеклодувной', SHOP_ROOF, F.roof),
  out(UPPER, 'Труба', FLUE, SHADE),
  out(UPPER, 'Крыша уборной', PRIVY_ROOF, F.roof),
  ['Верхний коридор', UPPER, '0,0 12,0 12,4 1,4 1,8 0,8', F.planks, 0.7],
  ['W20. Печатный станок', UPPER, box(0, 0, 2, 3), F.room, 0.7],
  ['W19. Спальня Дэвиана и сыновей', UPPER, box(2, 0, 2, 3), F.room, 0.7],
  ['W19. Спальня мальчиков', UPPER, box(4, 0, 2, 3), F.room, 0.7],
  ['W18. Кухня', UPPER, box(6, 0, 3, 3), F.old, 0.75],
  ['W17. Спальня Стефании', UPPER, box(9, 0, 3, 3), F.room, 0.7],
  ['Балкон бродильного зала', UPPER, box(1, 4, 11, 4), F.planks, 0.75],
  ['Зал внизу', UPPER, VOID, F.stone, 0.55],
  ['Зал внизу', UPPER, VOID, SHADE, 0.4],
  // мостки к крышкам чанов
  ...VATS.map(([x]): RoomRow => ['Мостки к чану', UPPER, box(x - 0.3, 6.6, 0.6, 0.45), F.planks, 0.75]),
  ['W16. Лебёдка', UPPER, '12,0 16,0 16,5 13,5 13,8 12,8', F.planks, 0.75],
  ['Двор внизу', UPPER, HATCH, DIRT, 0.55],
  ['Двор внизу', UPPER, HATCH, SHADE, 0.4],
  ['W11. Винтовая лестница', UPPER, arc(SPIRAL, 1.05, 0, 350), F.slab, 0.7],
  ['W12. Спуск для бочек', UPPER, arc(RAMP, 1.05, 0, 350), F.old, 0.7],
]

const STONE = 'I:walls/bricks1e'
const outer = (on: string, pts: Pts, holes: Hole[] = [], closed = false): WallRow => ({ on, tex: STONE, w: 20, closed, pts, holes })
const edge = (on: string, pts: Pts, tint = '#4b4038', w = 5): WallRow => ({ on, tex: null, tint, w, ft: 0, see: true, pass: true, pts })
/** окна башенок */
const loop = (c: XY, deg: number): Hole => {
  const [x, y] = around(c, 1.05, deg)
  return [x, y, 0.45, 'glass']
}
const disk = (c: XY, r: number, tint: string): WallRow => ({ ...mark(GROUND, arc(c, r / 2, 0, 350), tint, Math.round(r * 70 + 3)) })
const stall = (pts: Pts, holes: Hole[] = []): WallRow => ({ ...inner(GROUND, pts, holes), see: true, ft: 5 })

export const WALLS: WallRow[] = [
  roofEdge(UPPER, STABLE_ROOF),
  roofEdge(UPPER, SHOP_ROOF),
  roofEdge(UPPER, PRIVY_ROOF),
  // лоза и заборы: видно и пройти можно, но медленно
  ...[GROUND, UPPER].flatMap((on) => [
    ...VINES.map((pts, i): WallRow => ({ on, tex: `B:paths/Vine_Path_${i % 3 ? 'Brown' : 'Green'}_01`, w: 42, ft: 4, see: true, pass: true, pts })),
    ...FENCES.map((pts): WallRow => ({ on, tex: 'B:paths/fence_wood', w: 22, ft: 3, see: true, pts })),
  ]),

  // ─── погреб ───
  outer(CELLAR, join('7,4 13,4', EAST_TOWER, WEST_TOWER, '0,4 6,4'), [door(10.5, 8, 0.8)]),
  outer(CELLAR, '6,3.5 6,7 7,7 7,3.5', [door(6.5, 7, 0.7)]),
  { on: CELLAR, tex: 'N:paths/SEASON_rock_3', w: 40, pts: smooth(CAVE) },
  outer(CELLAR, '7,8 7,9 11,9 11,8'),
  // конец витка: отсюда лестница и спуск уходят под потолок
  inner(CELLAR, '0.12,8 1,8'),
  inner(CELLAR, '12,8 12.88,8'),

  // ─── первый этаж ───
  edge(GROUND, '-0.35,4 -0.35,-0.35 7,-0.35'),
  edge(GROUND, '0,4 0,0 7,0', '#6d665e', 8),
  outer(GROUND, '0,4 7,4 7,0 12,0 12,5 16,5 16,0', [
    [4, 4, 1.4, 'double'],
    door(6.45, 4, 0.7),
    door(10.5, 0, 0.8),
    door(12, 4.5, 0.75),
    [12.5, 5, 0.8, 'wood', true],
    ...panes([[16, 3.5]], 0.5),
  ]),
  outer(GROUND, join('13,5', EAST_TOWER, WEST_TOWER, '0,4'), [
    [0, 4.45, 0.7, 'iron', true],
    door(6.5, 8, 0.75),
    loop(RAMP, 128),
    loop(SPIRAL, 220),
    loop(SPIRAL, 48),
  ]),
  outer(GROUND, '7,4 12,4', [[9, 4, 1, 'double']]),
  outer(GROUND, '4,8 4,10 9.05,10 9.05,8', [...panes([[5.6, 10]], 0.6), door(9.05, 9.5, 0.75)]),
  outer(GROUND, '16,0 20,0 20,3 16,3', [[18, 0, 1.4, 'double']]),
  { on: GROUND, tex: 'I:walls/wallint2a', w: 14, closed: true, pts: PRIVY, holes: [door(-2, 4.5, 0.7)] },
  // труба печи стеклодува
  { on: GROUND, tex: STONE, w: 14, closed: true, pts: FLUE },
  { on: UPPER, tex: STONE, w: 14, closed: true, pts: FLUE },
  inner(GROUND, '1,4 1,8', [
    [1, 4.45, 0.7, 'wood', true],
    [1, 6.4, 0.75, 'wood', true],
  ]),
  inner(GROUND, '0,6 1,6'),
  inner(GROUND, '12,5 12,8', [[12, 6.45, 1, 'double', true]]),
  inner(GROUND, '10,0 10,4', [[10, 2.45, 1, 'double']]),
  inner(GROUND, '7,3 8,3'),
  stall('16,1 20,1', [
    [17, 1, 0.9, 'wood'],
    [19, 1, 0.9, 'wood'],
  ]),
  stall('18,1 18,3'),
  // платформа двора: край и перила
  ...['13,0 13,4', '15,0 15,4'].map((p) => rail(GROUND, p)),
  edge(GROUND, '13,4 15,4', '#4a2a22', 7),
  // чаны: стенка в двенадцать футов и вино внутри; восточный пуст и треснул
  ...VATS.flatMap((c, i): WallRow[] => [
    disk(c, 0.72, i === 3 ? '#a98a5e' : '#74233f'),
    {
      on: GROUND,
      tex: 'I:walls/wallint2a',
      w: 15,
      ft: 12,
      closed: true,
      pts: arc(c, 0.75, 0, 350),
      ...(i === 3 && { holes: [[9.5, 6.55, 0.42, 'gap'] as Hole] }),
    },
  ]),
  // бока лестницы на балкон
  ...['6,5 6,7', '7,5 7,7'].map((p) => rail(GROUND, p)),
  // низ и верх витка разделены
  rail(GROUND, write([around(SPIRAL, 0.15, 135), around(SPIRAL, 1, 135)])),
  rail(GROUND, write([around(RAMP, 0.15, 42), around(RAMP, 1, 42)])),
  rail(GROUND, '7,8.98 8.98,8.98 8.98,8.1'),

  // ─── второй этаж ───
  outer(UPPER, join('0,0 16,0 16,5 13,5', EAST_TOWER, WEST_TOWER, '0,0'), [
    ...panes([[1.5, 0], [3.5, 0], [5.5, 0], [7.5, 0], [10.5, 0], [13.5, 0], [14.5, 0], [0, 1.5], [0, 3.5], [0, 5.5], [16, 1.5], [16, 3.5]], 0.5), // prettier-ignore
    ...panes([[3.5, 8], [5.5, 8], [7.5, 8], [9.5, 8]], 0.5), // prettier-ignore
    loop(RAMP, 128),
    loop(SPIRAL, 220),
    loop(SPIRAL, 48),
  ]),
  inner(UPPER, '12,0 12,8', [door(12, 0.6, 0.65), door(12, 3.5, 0.75), door(12, 4.55, 0.75)]),
  inner(UPPER, '0,3 12,3', [[0.5, 3, 0.7, 'wood', true], ...[2.5, 4.5, 6.45, 8.55].map((x) => door(x, 3, 0.7))]),
  inner(UPPER, '1,4 12,4'),
  inner(UPPER, '1,4 1,8', [door(1, 4.55, 0.75)]),
  ...[2, 4, 6].map((x) => inner(UPPER, `${x},0 ${x},3`)),
  inner(UPPER, '9,0 9,3', [door(9, 1.55, 0.75)]),
  inner(UPPER, '8,3 8,4'),
  inner(UPPER, '0,7 0,7.88'),
  inner(UPPER, '13,7 13,7.88'),
  // перила балкона: проходы к чанам и к лестнице открыты
  ...['2,4 2,7 2.7,7', '3.3,7 4.7,7', '5.3,7 6,7 6,5', '7,5 7,7 7.7,7', '8.3,7 9.7,7', '10.3,7 11,7 11,4'].map((p) => rail(UPPER, p)),
  // края проёма двора
  { ...rail(UPPER, HATCH), closed: true, pass: true },
  // коньки крыш
  edge(UPPER, '16.15,2 20.15,2', '#46606e', 7),
  edge(UPPER, '6.5,8.15 6.5,10.15', '#46606e', 7),
]
