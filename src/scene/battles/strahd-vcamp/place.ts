/**
 * Лагерь вистани под Валлаки (N9) по плану книги: холм, кольцо из двенадцати фургонов вокруг шатра, семь землянок на склоне.
 * Клетка плана – 10 футов, на карте это две клетки. (0, 0) – столб посреди шатра, x вправо (на плане там север), y вниз.
 */
import type { Pts, RoomRow, WallRow } from '../plan'
import { blob, type House, inside, outline, put, read, ribbon, smooth, write, type XY } from '../frost-dougan/place'
import { box, door, inner, outer } from '../strahd-village/kit'

export const CAMP = 'camp'
const MAP: Pts = box(-30, -25, 60, 55)
export const polar = (r: number, deg: number): XY => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)]

// ─── землянки: свои координаты от середины, y – от холма к двери ───
const dugout = (name: string, x: number, y: number, turn: number): House => ({ name, x, y, turn, w: 4.4, h: 6.6 })
export const KASIMIR = dugout('N9a. Лачуга Казимира', 0, 22.6, 0)
export const DUGOUTS: House[] = [
  dugout('N9b. Землянка эльфов', -15.3, -17, 134),
  dugout('N9b. Землянка эльфов', 15.6, -17.2, 226),
  dugout('N9b. Землянка эльфов', -22.6, 0, 90),
  dugout('N9b. Землянка эльфов', 22.6, 0, 270),
  dugout('N9b. Землянка эльфов', -18.7, 15.2, 45),
  dugout('N9b. Землянка эльфов', 18.7, 15.2, 315),
]
const HOMES = [KASIMIR, ...DUGOUTS]

// ─── дорога на холм и тропинки от дверей ───
const ROAD: Pts = '13.4,-26.4 11.6,-25 8.6,-23.4 5.6,-22 0.9,-19.6 -3.3,-16.9 -7,-13.8 -10,-10.4 -12.2,-7 -12.5,-4.6 -10.6,-3.3 -7.6,-2.7 -3.4,-1.4'
const FROM_DOORS: Pts[] = [
  '0,25.8 -0.1,27 -0.9,28.2 -1.3,29.4 -1.2,31',
  '-17.6,-19.2 -18.7,-20.4 -20.2,-21.6 -21.2,-23.2 -21.8,-26',
  '17.9,-19.4 18.9,-20.4 19.3,-21.8 18.7,-23.4 18.2,-26',
  '-25.7,0 -27.6,0.3 -31,1.2',
  '25.7,0 27.6,-0.3 31,-1.1',
  '-21,17.5 -22.2,18.6 -24,19.6 -26.4,20 -31,21.8',
  '21,17.5 22.1,18.7 23.6,19.8 26.4,20.6 31,21.6',
]
const TRAILS: XY[][] = [ROAD, ...FROM_DOORS].map((p) => read(smooth(p)))
export const offTrail = ([x, y]: XY) => Math.min(...TRAILS.flat().map(([a, b]) => Math.hypot(a - x, b - y)))
export const offHome = ([x, y]: XY) => Math.min(...HOMES.map((h) => Math.hypot(h.x - x, h.y - y)))

// ─── вершина ───
/** восьмиугольный шатёр, вход со стороны дороги */
export const TENT: Pts = write(Array.from({ length: 8 }, (_, i) => polar(4.1, i * 45)))
export const TENT_DOOR: XY = polar(4.1 * Math.cos(Math.PI / 8), 202.5)
/** камни, к которым привязаны лошади: по шесть у каждого */
export const STONES: XY[] = [230, 174, 125, 77, 29].map((deg) => polar(7, deg))

/** фургон: буква из книги, где стоит (градусы от востока по часовой), куда оглобли, цвет стен, доски пола */
export interface Wagon {
  kind: 'e' | 'f' | 'g' | 'h' | 'i'
  x: number
  y: number
  rot: number
  tint: string
  plank: string
}
const wagon = (kind: Wagon['kind'], deg: number, tint: string, back = false, plank = 'b'): Wagon => {
  const [x, y] = polar(10.6, deg)
  return { kind, x, y, rot: back ? deg : deg + 180, tint, plank }
}
export const WAGONS: Wagon[] = [
  wagon('f', 214, '#7a5a96'),
  wagon('g', 245, '#c0493f', false, 'c'),
  wagon('i', 274, '#4a4a52', false, 'd'),
  wagon('f', 303, '#4d8a55'),
  wagon('h', 331, '#d0762c', false, 'c'),
  wagon('e', 2, '#d9a92f', true, 'a'),
  wagon('g', 32, '#3f7f96', true),
  wagon('g', 61, '#b0503c', true, 'c'),
  wagon('f', 91, '#6b7f3f', true),
  wagon('h', 121, '#8a4a7a', true, 'c'),
  wagon('f', 151, '#c78a3a', true),
  wagon('h', 180, '#3f6f8f', true, 'c'),
]
const [HALF, LONG] = [0.9, 1.5]
/** точка фургона: вправо и вперёд, к оглоблям */
export const inWagon = (w: Wagon, right: number, fore: number): XY => {
  const a = (w.rot * Math.PI) / 180
  return [w.x + right * Math.cos(a) + fore * Math.sin(a), w.y + right * Math.sin(a) - fore * Math.cos(a)]
}
const body = (w: Wagon): Pts => write([inWagon(w, -HALF, LONG), inWagon(w, HALF, LONG), inWagon(w, HALF, -LONG), inWagon(w, -HALF, -LONG)])
const INDOORS = { e: 'N9e. Фургон Луваша', f: 'N9f. Фургон спящих', g: 'N9g. Фургон игроков', h: 'N9h. Семейный фургон', i: 'N9i. Фургон с сокровищами' }

// ─── склон ───
/** неровный круг: граница высоты */
const round = (r: number, seed: number): XY[] =>
  Array.from({ length: 90 }, (_, i) => polar(r * (1 + 0.012 * Math.sin((i * Math.PI) / 9 + seed) + 0.008 * Math.sin((i * Math.PI) / 5 + seed * 2)), i * 4))
/** высоты книги: +10, +20 и +30 футов */
export const HEIGHTS = [24, 18, 13.2]
/** крутые места: тёмные серпы вдоль границ высоты; у дороги, троп и домов прерываются */
const FOLDS: Pts[] = [26.4, 24, 21.2, 18, 15.6, 13.2].flatMap((r, ring) => {
  const lines: XY[][] = [[]]
  round(r, ring).forEach((p, i) => {
    const free = Math.abs(p[0]) < 29.4 && p[1] > -24.4 && p[1] < 29.4 && offTrail(p) > 1.9 && offHome(p) > 4.4 && (i * 4 + ring * 50) % 92 > 9
    if (free) lines.at(-1)!.push(p)
    else if (lines.at(-1)!.length) lines.push([])
  })
  return lines
    .filter((l) => l.length > 3)
    .map((l) => {
      const wide = ring % 2 ? 0.95 : 0.5
      const low = l.map(([x, y], i): XY => {
        const k = 1 + (wide * Math.sin((Math.PI * i) / (l.length - 1))) / Math.hypot(x, y)
        return [x * k, y * k]
      })
      return smooth(write([...l, ...low.reverse().slice(1, -1)]), true)
    })
})

const GRASS = 'B:terrain/grassmix_dark'
const SOIL = 'S:terrain/ch_dirtdark_detail'
const DIRT = 'N:terrain/ch_dirty'
const open = (name: string, pts: Pts, floor: string, alpha?: number): RoomRow => [name, CAMP, pts, floor, 1, false, alpha]
/** вытоптанная дуга вокруг шатра */
const arc = (r: number, from: number, to: number, half: number, wave: number): Pts =>
  ribbon(write(Array.from({ length: Math.round((to - from) / 12) + 1 }, (_, i) => polar(r, from + i * 12))), half, wave)

export const ROOMS: RoomRow[] = [
  open('Поляна', MAP, 'S:terrain/ch_dirtdark_base'),
  open('Поляна', MAP, GRASS),
  ...HEIGHTS.map((r, i) => open(`Склон холма, +${10 * (i + 1)} футов`, smooth(write(round(r, [1, 3, 5][i])), true), 'N:terrain/ch_grass_base', 0.2)),
  ...FOLDS.map((p) => open('Крутой склон', p, SOIL, 0.75)),
  open('Дорога на холм', ribbon(ROAD, 1.15, 0.12), SOIL),
  open('Дорога на холм', ribbon(ROAD, 0.8, 0.1), DIRT),
  ...FROM_DOORS.map((p) => open('Тропинка', ribbon(p, 0.5, 0.07), DIRT, 0.85)),
  open('Кольцо фургонов', arc(10.6, 0, 360, 1.35, 0.12), DIRT, 0.8),
  open('Вытоптанная земля', arc(5.2, 0, 360, 1.3, 0.14), DIRT, 0.8),
  ...STONES.map(([x, y], i) => open('N9d. Привязь', blob(x, y, 2.1, i * 2), DIRT, 0.8)),
  ['N9c. Шатёр вистани', CAMP, TENT, 'D:terrain/dirt_base', 0.35],
  ...WAGONS.map((w): RoomRow => [INDOORS[w.kind], CAMP, body(w), 'D:patterns/normal/wood', 0.4]),
  ...HOMES.map((h): RoomRow => [h.name, CAMP, outline(h), h === KASIMIR ? 'I:patterns/normal/wood_1b' : 'I:patterns/normal/wood_1d', 0.4]),
]

const at = (h: House, x: number, y: number, w: number) => door(...put(h, x, y), w)
export const WALLS: WallRow[] = [
  { on: CAMP, tex: null, tint: '#8f3a32', w: 11, ft: 12, closed: true, pts: TENT, holes: [[...TENT_DOOR, 1.75, 'gap']] },
  ...WAGONS.map((w): WallRow => ({
    on: CAMP,
    tex: null,
    tint: w.tint,
    w: 9,
    ft: 9,
    closed: true,
    pts: body(w),
    holes: [[...inWagon(w, 0, -LONG), 1, w.kind === 'i' ? 'iron' : 'wood']],
  })),
  ...HOMES.flatMap((h): WallRow[] => [
    outer(CAMP, outline(h), [at(h, 0, h.h / 2, 1)], 'I:walls/woodlog1b'),
    inner(CAMP, inside(h, '-2.2,1.2 2.2,1.2'), [[...put(h, 0, 1.2), 1.75, 'gap']]),
  ]),
]
