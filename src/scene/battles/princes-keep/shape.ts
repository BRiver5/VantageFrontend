/**
 * Ривергард, контуры. Точка (0, 0) и клетки – как на плане книги, клетка книги (10 футов) – две клетки карты.
 * Углы: 0° – восток, 90 – юг, 180 – запад, 270 – север.
 */
import type { Pts } from '../plan'

export type XY = [number, number]
const r2 = (v: number) => Math.round(v * 100) / 100
export const read = (pts: Pts): XY[] =>
  pts
    .trim()
    .split(/\s+/)
    .map((p) => p.split(',').map(Number) as XY)
export const show = (pts: XY[]): Pts => pts.map(([x, y]) => `${r2(x)},${r2(y)}`).join(' ')
export const back = (pts: Pts): Pts => pts.trim().split(/\s+/).reverse().join(' ')
export const box = (x: number, y: number, X: number, Y: number): Pts => `${x},${y} ${X},${y} ${X},${Y} ${x},${Y}`

type Round = { at: (r: number, deg: number) => Pts; arc: (r: number, from: number, to: number) => Pts; ring: (r: number) => Pts }
export const round = (cx: number, cy: number): Round => {
  const at = (r: number, deg: number) => show([[cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)]])
  const arc = (r: number, from: number, to: number) => {
    const n = Math.max(1, Math.ceil(Math.abs(to - from) / 8))
    return Array.from({ length: n + 1 }, (_, i) => at(r, from + ((to - from) * i) / n)).join(' ')
  }
  return { at, arc, ring: (r) => arc(r, 0, 352) }
}

/** линия, сдвинутая вбок: плюс – влево по ходу */
export const beside = (pts: Pts, d: number): Pts => {
  const all = read(pts)
  return show(
    all.map(([x, y], i) => {
      const [a, b] = [all[Math.max(0, i - 1)], all[Math.min(all.length - 1, i + 1)]]
      const k = d / Math.hypot(b[0] - a[0], b[1] - a[1])
      return [x + (b[1] - a[1]) * k, y - (b[0] - a[0]) * k]
    }),
  )
}
/** дорожка шириной w со скруглёнными поворотами */
export const ribbon = (pts: Pts, w: number): Pts => {
  // срезаем углы трижды: ломаная становится плавной, концы на месте
  const cut = (all: XY[]): XY[] => {
    const at = ([x, y]: XY, [X, Y]: XY, k: number): XY => [x + (X - x) * k, y + (Y - y) * k]
    const inside = all.slice(1).flatMap((b, i) => [at(all[i], b, 0.25), at(all[i], b, 0.75)])
    return [all[0], ...inside.slice(1, -1), all[all.length - 1]]
  }
  const soft = show(cut(cut(cut(read(pts)))))
  return `${beside(soft, w / 2)} ${back(beside(soft, -w / 2))}`
}

export const RIVER = 'river'
export const YARD = 'yard'
export const TOP = 'walls'

// ─── обрыв: бровка наверху, подножие у воды, между ними склон ───
export const RIM_EAST = '50.2,3 49.9,5.5 50.5,8 50.4,11 50.2,14 49.7,16.4'
export const FOOT_EAST = '53,3 52.4,6 52.8,10 52.2,14 51.2,17 50.2,19.6 49.8,21.6'
const RIM_NORTH = '46.9,18.3 45,18.7 43,20 40,20.6 37,22 35,24 34,26 33,28 32.9,28.9'
const RIM_SOUTH = '30.7,30.6 30.9,32 30.4,33.3 28.8,35.4 27.2,38 26.4,41 26,44'
const RIM_OUT = '26,46 26.6,49 25.4,51.5 25,54'
export const FOOT_NORTH = '47.8,21.6 45.5,22 43.5,23.3 41,23.4'
const FOOT_STAIRS = '37,27 37.6,28.8 36.4,30.5 35.4,31.9'
const FOOT_SOUTH = '33.4,33.7 32.6,35 31.4,38 30.6,41 30,44'
export const FOOT_OUT = '30,46 30.6,49 29.6,51.5 30,54'
export const RIMS = [RIM_EAST, RIM_NORTH, RIM_SOUTH, RIM_OUT]
/** всё восточнее бровки */
export const BELOW_RIM = `${RIM_EAST} ${RIM_NORTH} ${RIM_SOUTH} ${RIM_OUT} 58,54 58,3`
/** всё восточнее подножия */
export const LOWLAND = `${FOOT_EAST} ${FOOT_NORTH} ${FOOT_STAIRS} ${FOOT_SOUTH} ${FOOT_OUT} 58,54 58,3`
export const WATER = `${FOOT_EAST} ${FOOT_NORTH} 37,27 37.6,28.8 37.5,30 37.8,38 38,40 41,45 41,50.4 39.8,52 39,54 58,54 58,3`
/** ступени в обрыве, снизу вверх */
export const CUT = '34.4,32.8 31.8,29.75'
export const CUT_SIDES = '35.4,31.9 32.9,28.9 30.7,30.6 33.4,33.7'

// ─── подземная река ───
export const BANK_WEST = '-3,17.6 1,18.2 3.4,17.8 6,18.6'
export const BANK_NORTH = '14,18.6 18,18.8 24,18.9 30,19.6 35,21 38.2,22.6 41,23.4'
export const BANK_SOUTH = '-3,23.6 2,24.2 8,24.1 14,24.6 22,24.5 28,25.2 33,25.8 37,27'
export const HIDDEN = '6,18.6 6,13.4 14,13.4'
export const TUNNEL = `${BANK_WEST} ${BANK_NORTH} ${back(BANK_SOUTH)}`
export const LAIR_WALL = `${HIDDEN} 14,14 16,14 16,16 14,16 14,18.6`
/** берег от камня у пирса до лестницы в обрыве и дальше до стены: одна линия */
export const SHORE_WALL = `${BANK_SOUTH} 37.6,28.8 36.8,30.2 36,31.2 35.1,31.55 ${CUT_SIDES.split(' ').slice(1).join(' ')} ${FOOT_SOUTH.split(' ').slice(1).join(' ')} 26,44 26,46 ${FOOT_OUT}`

// ─── крепость ───
export const K = round(12, 14)
export const GATE = round(12.9, 45)
export const NORTH = round(44.9, 11)
export const WET = round(41, 45)
export const KEEP: Pts = `${K.arc(6, 90, 270)} 26,8 26,20`
export const GATEHOUSE: Pts = `9.7,36 15.9,36 15.9,41 ${GATE.arc(5, -53, 230)}`
export const NORTH_TOWER = NORTH.ring(4.95)
export const WET_TOWER = WET.ring(5)

export const WEST_WALK = box(12, 20, 14, 36)
export const NORTH_WALK = box(26, 10, 40.1, 12)
export const SOUTH_WALK = box(17.8, 44, 30, 46)
export const LOW_WALK = box(30, 44, 36.2, 46)
export const PIER = '47.9,21.6 49.7,21.6 49.7,34.4 48.9,35.8 47.3,34.3 47.9,33.6'
export const LANDING = '45.9,16 47.6,15.2 49.7,16.4 49.75,18.3 46.9,18.3 45.9,18'

export const CHAPEL = box(29.9, 12, 37.9, 18)
export const BARRACKS = box(19.9, 24, 29.9, 32)
export const STABLE = box(21.9, 32, 25.9, 43.9)

/** «Речная дева» */
export const HULL = '45.6,23.2 46.5,24.6 47,26 47.1,27.6 47,29 46.5,30.4 45.6,31.7 44.7,30.4 44.2,29 44,27.6 44.1,26 44.7,24.6'
export const CABIN = box(45.2, 26.1, 46.9, 28.9)

/**
 * Толстая кладка: простенки между бойницами и дверями. Каждый – замкнутый контур, снаружи внутрь.
 * Бойница – щель в полклетки, перед ней ниша.
 */
export const PIERS: Record<string, Pts[]> = {
  [RIVER]: [
    // башня у воды; на северо-востоке труба для цепи
    `${WET.arc(5, 218, 292)} 43.9,38.8 44.55,39.35 42.3,41.9 38,41.9`,
    `44.75,39.55 45.45,40.1 ${WET.arc(5, -44, -3)} 45,44.75 45,44.1 43.9,44.1 ${WET.arc(3, -17, -60)}`,
    `${WET.arc(5, 3, 87)} 41.25,48.9 41.9,48.9 41.9,47.9 ${WET.arc(3, 73, 17)} 45,45.9 45,45.25`,
    `${WET.arc(5, 93, 191.5)} 38,44 ${WET.arc(3, 180, 109)} 40,48.9 40.75,48.9`,
  ],
  [YARD]: [
    // главная башня
    `${K.arc(6, 227.5, 270)} 16.75,8 16.75,9 16,9 16,10 ${K.arc(4, 270, 237)} ${K.at(5, 237)} ${K.at(5, 227.5)}`,
    '17.25,8 26,8 26,12.9 25.6,12.9 25.6,12 24,12 24,10 18,10 18,9 17.25,9',
    '17.25,20 26,20 26,15.1 25.6,15.1 25.6,16 24,16 24,18 18,18 18,19 17.25,19',
    `${K.arc(6, 132.5, 90)} 16.75,20 16.75,19 16,19 16,18 ${K.arc(4, 90, 123)} ${K.at(5, 123)} ${K.at(5, 132.5)}`,
    `${K.arc(6, 137.5, 222.5)} ${K.at(5, 222.5)} ${K.at(5, 213)} ${K.arc(4, 213, 147)} ${K.at(5, 147)} ${K.at(5, 137.5)}`,
    // ворота и нижняя сторожка
    box(9.7, 36, 15.9, 37.9),
    '13.15,40 15.9,40 15.9,42.6 15.6,42.6 15.6,41.9 13.8,41.9 13.8,41 13.15,41',
    `15.9,44 17.8,44 ${GATE.arc(5, -8, 87)} 13.15,48.9 13.8,48.9 13.8,47.9 ${GATE.arc(3, 72, 25)} 15.6,45.8 15.6,44`,
    `${GATE.arc(5, 93, 177)} 9,45.25 9,45.9 10,45.9 ${GATE.arc(3, 162, 108)} 12,48.9 12.65,48.9`,
    `${GATE.arc(5, 183, 230)} 9.7,40 12.65,40 12.65,41 12,41 12,42.1 ${GATE.arc(3, 253, 198)} 9,44.1 9,44.75`,
    // северная башня
    `${NORTH.arc(4.95, 267, 168.3)} 42.1,12 ${NORTH.arc(3, 160, 253)} 44,7.1 44.65,7.1`,
    `${NORTH.arc(4.95, 273, 357)} 48.8,10.7 48.8,10.1 47.8,10.1 ${NORTH.arc(3, -17, -72)} 45.8,7.1 45.15,7.1`,
    `${NORTH.arc(4.95, 3, 144)} 42.1,13.9 45,14 ${NORTH.arc(3, 80, 17)} 48.8,11.8 48.8,11.2`,
  ],
  [TOP]: [
    // второй этаж главной башни: стены тоньше
    `${K.arc(6, 218.5, 270)} 15.05,8 15.05,9 ${K.arc(5, 270, 218.5)}`,
    '15.55,8 17.05,8 17.05,9 15.55,9',
    '17.55,8 26,8 26,12.9 26,15.1 26,20 17.55,20 17.55,19 18.2,19 18.2,18 24,18 24,16 25.6,16 25.6,12 24,12 24,10 18.2,10 18.2,9 17.55,9',
    '15.55,20 17.05,20 17.05,19 15.55,19',
    '13.7,20 15.05,20 15.05,19 13.7,19',
    `${K.arc(6, 141.5, 90)} 12.4,20 12.4,19 ${K.arc(5, 90, 141.5)}`,
    `${K.arc(6, 146.5, 177.5)} ${K.arc(5, 177.5, 146.5)}`,
    `${K.arc(6, 182.5, 213.5)} ${K.arc(5, 213.5, 182.5)}`,
    // верхняя сторожка
    `13.8,40.1 15.9,40.1 15.9,41 ${GATE.arc(5, -50, -10.5)} 15.8,44.1 ${GATE.arc(3.1, -20, -72)} 13.8,42.1`,
    `${GATE.arc(5, 10.5, 92.5)} ${GATE.at(4, 92.5)} ${GATE.at(4, 85)} ${GATE.arc(3.1, 85, 17)} 15.9,45.9`,
    `${GATE.arc(5, 97.5, 147.5)} ${GATE.at(4, 147.5)} ${GATE.at(4, 140)} ${GATE.arc(3.1, 140, 105)} ${GATE.at(4, 105)} ${GATE.at(4, 97.5)}`,
    `${GATE.arc(5, 152.5, 230)} 9.7,40.1 12,40.1 12,42.1 ${GATE.arc(3.1, 253, 160)} ${GATE.at(4, 160)} ${GATE.at(4, 152.5)}`,
  ],
}
