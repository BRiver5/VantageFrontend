/** Монастырь Священного Камня, контуры. Клетки – как на плане книги, клетка книги (10 футов) – две клетки карты. */
import type { Pts } from '../plan'
import { back, beside, box, read, ribbon, round, show, type XY } from '../princes-keep/shape'

export { back, beside, box, read, ribbon, round }

export const ABBEY = 'abbey'
export const MINES = 'mines'

/** ломаная плавной линией: углы срезаны дважды; у открытой концы на месте */
export const soft = (pts: Pts, closed = false): Pts => {
  const cut = (all: XY[]): XY[] => {
    const at = ([x, y]: XY, [X, Y]: XY, k: number): XY => [x + (X - x) * k, y + (Y - y) * k]
    if (closed) return all.flatMap((a, i) => [at(a, all[(i + 1) % all.length], 0.25), at(a, all[(i + 1) % all.length], 0.75)])
    const inside = all.slice(1).flatMap((b, i) => [at(all[i], b, 0.25), at(all[i], b, 0.75)])
    return [all[0], ...inside.slice(1, -1), all[all.length - 1]]
  }
  return show(cut(cut(read(pts))))
}

/** подножие скал: замкнутая чаша, на юге ущелье. Идём по часовой, чаша справа */
export const CANYON: Pts = soft(
  '20.4,45.8 20.1,44.4 18.4,43.1 13,43.3 7.4,42.3 3.4,40.2 1.2,37.2 0.5,34 2.2,33 1.8,30 0.1,29.3 -0.1,26 -0.2,20 -0.1,14 0.1,11.3 0.6,10 2.4,10 3.2,10.9 4,10 6.4,10.2 7.1,8.9 7.8,5.4 11.1,4 15.1,2.5 16.2,0.75 22,-0.2 30,-0.5 38,-0.2 45.2,0.75 48.3,2.5 52.3,4.7 54.9,4.7 57.8,6.7 61.5,8.1 64.2,8.3 64.8,14 65,20 64.7,26 64.4,31.7 62.4,33.3 61.1,35.7 58,36.2 56.2,37.9 53.6,39 52.7,40.8 49.8,42.6 45,43.3 38,43 34,43.4 29.4,43.2 27.9,44.4 27.6,45.8',
)

/** кладка святилища: четыре угла и простенок между бойницами */
export const MASONRY: Pts[] = [
  '16,8 20.7,8 20.7,10 18,10 18,16 16,16',
  box(21.3, 8, 26.5, 10),
  '27.1,8 32,8 32,16 30,16 30,10 27.1,10',
  '16,18 18,18 18,26 22,26 22,28 16,28',
  '32,18 30,18 30,26 26,26 26,28 32,28',
]
export const COLUMNS: XY[] = [
  [20.9, 14.9],
  [27, 14.9],
  [20.9, 20.9],
  [27, 20.9],
]
export const KITCHEN: Pts = '6,14 12,14 12,12 16,12 16,16 14,16 14,20 6,20'
export const BEDS: Pts[] = [
  '34.6,12.6 36,11.4 38.6,11.7 40.6,11.9 42.4,11.6 43.6,13 43,14.7 40.6,14.8 39,14.4 37.6,15.2 35.4,14.9 34.2,13.9',
  '44.6,11.2 46.6,11 46.9,12.4 45.2,12.3',
  '44.1,14.1 45.4,13.4 46.4,14.2 46.3,15.4 45,15.7 44.1,15.2',
  '34.8,17.6 35.2,16.6 36.6,16 38,16.6 38.3,17.6',
  '40,17.6 40.2,16.4 41.6,15.9 43,16.4 43.7,17.6',
  '32.4,12.2 33.4,11.2 33,14.6 32.4,15.4',
].map((pts) => soft(pts, true))

// ─── лестницы, рисунок общий для обоих ярусов: середина полосы и ширина в клетках ───
export const FLIGHTS: [Pts, number][] = [
  ['24,16 24,14', 3.9],
  ['36,25 34,25', 1.9],
  ['34,27 36,27', 1.9],
  ['49,16 49,14', 1.9],
]

// ─── шахты: каждая выработка – прямоугольник в целых клетках ───
type Cut = [x: number, y: number, X: number, Y: number]
export const TUNNELS: Cut[] = [
  [12, 8, 14, 20],
  [14, 8, 16, 10],
  [30, 8, 38, 10],
  [44, 14, 46, 22],
  [10, 18, 22, 20],
  [16, 16, 18, 18],
  [16, 20, 18, 40],
  [20, 20, 22, 22],
  [16, 22, 30, 24],
  [28, 18, 30, 24],
  [28, 18, 54, 20],
  [26, 18, 28, 20],
  [32, 13, 34, 18],
  [34, 14, 36, 16],
  [40, 16, 42, 18],
  [34, 20, 36, 21],
  [26, 22, 28, 40],
  [22, 24, 24, 28],
  [21, 26, 22, 28],
  [4, 28, 16, 30],
  [10, 30, 12, 34],
  [8, 32, 10, 40],
  [8, 38, 18, 40],
  [16, 30, 38, 32],
  [18, 36, 28, 38],
  [36, 30, 38, 41],
  [32, 34, 36, 36],
  [32, 36, 34, 37],
  [38, 34, 56, 36],
  [42, 30, 44, 34],
  [52, 16, 54, 25],
  [52, 16, 60, 18],
  [58, 7, 60, 22],
  [60, 12, 62, 14],
  [54, 22, 58, 24],
  [56, 20, 60, 22],
  [56, 22, 58, 26],
  [56, 24, 64, 26],
  [62, 18, 64, 28],
  [36, 26, 40, 28],
  [50, 32, 52, 34],
  [52, 36, 54, 38],
]
/** левый край карты: здесь стены нет, ход продолжается */
const EDGE = -2
/** скрытый туннель: уходит за край карты */
export const HIDDEN: Cut[] = [
  [EDGE, 22, 14, 24],
  [12, 24, 16, 26],
]
export const HALL: Cut[] = [
  [16, 6, 20, 14],
  [20, 4, 28, 14],
  [28, 6, 30, 12],
]
export const CRYPT: Cut[] = [
  [38, 6, 56, 12],
  [40, 4, 46, 14],
  [48, 4, 54, 14],
]
export const GUARD: Cut[] = [
  [42, 22, 48, 26],
  [40, 24, 42, 30],
  [42, 26, 46, 30],
]
export const PENS: Cut[] = [
  [48, 28, 54, 32],
  [56, 30, 60, 36],
  [50, 38, 58, 42],
]
export const ANCIENT: Cut[] = [
  [4, 4, 14, 6],
  [12, 6, 14, 8],
  [4, 6, 6, 14],
  [6, 12, 10, 14],
  [8, 10, 10, 12],
]
export const WELLS: Cut[] = [
  [22, 14, 26, 16],
  [32, 24, 36, 28],
  [48, 14, 50, 16],
]
export const PILLAR = '42.2,6.3 43.4,6 44,6.8 43.8,7.7 42.6,8 42,7.2'
export const RED_EARTH = '22,3.9 28.2,3.9 28.1,10 26,10.1 26.1,12 24.2,11.8 22,12.1 21.8,8'

/** пол выработки чуть заходит под камень, чтобы у стен не было щелей */
export const floorOf = ([x, y, X, Y]: Cut): Pts => box(x - 0.2, y - 0.2, X + 0.2, Y + 0.2)

/** разброс, одинаковый для одной и той же точки */
const wobble = (x: number, y: number) => {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return n - Math.floor(n)
}
/**
 * Стены вокруг выработок: обходим клетки пола по краю (пол справа) и слегка ломаем линию.
 * Точки сдвигаются только в камень, поэтому проход нигде не уже плана.
 */
export const dig = (cuts: Cut[]): { pts: Pts; closed: boolean }[] => {
  const cells = new Set(
    cuts.flatMap(([x, y, X, Y]) => Array.from({ length: (X - x) * (Y - y) }, (_, i) => `${x + (i % (X - x))},${y + Math.floor(i / (X - x))}`)),
  )
  const next = new Map<string, XY[]>()
  const edge = (from: XY, to: XY) => {
    if (from[0] === EDGE && to[0] === EDGE) return
    next.set(`${from}`, [...(next.get(`${from}`) ?? []), to])
  }
  for (const cell of cells) {
    const [x, y] = cell.split(',').map(Number)
    if (!cells.has(`${x},${y - 1}`)) edge([x, y], [x + 1, y])
    if (!cells.has(`${x + 1},${y}`)) edge([x + 1, y], [x + 1, y + 1])
    if (!cells.has(`${x},${y + 1}`)) edge([x + 1, y + 1], [x, y + 1])
    if (!cells.has(`${x - 1},${y}`)) edge([x, y + 1], [x, y])
  }
  const loops: { pts: Pts; closed: boolean }[] = []
  // с края карты – первым делом: эта линия не замкнута
  for (const start of [...next.keys()].sort((a, b) => Number(b.startsWith(`${EDGE},`)) - Number(a.startsWith(`${EDGE},`)))) {
    const loop: XY[] = []
    let at = start.split(',').map(Number) as XY
    while (next.get(`${at}`)?.length) {
      loop.push(at)
      at = next.get(`${at}`)!.pop()!
    }
    if (loop.length < 4) continue
    const closed = `${at}` === start
    if (!closed) loop.push(at)
    const rough = loop.map(([x, y], i): XY => {
      const a = loop.at(closed ? i - 1 : Math.max(0, i - 1))!
      const b = loop[closed ? (i + 1) % loop.length : Math.min(loop.length - 1, i + 1)]
      const far = 0.12 * wobble(x, y)
      // камень слева по ходу
      return [x + (b[1] - a[1]) * far, y - (b[0] - a[0]) * far]
    })
    loops.push({ pts: soft(show(rough), closed), closed })
  }
  return loops
}
const gap = ([x, y]: XY, [a, b]: [XY, XY]) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k)
}
/** линия камня за краем: сдвиг вбок без петель на острых углах */
export const behind = (pts: Pts, d: number, closed = false): Pts => {
  const all = pts.split(' ')
  const line = closed ? [all.at(-1), ...all, all[0], all[1]].join(' ') : pts
  const way = read(line)
  const edges = way.slice(1).map((b, i): [XY, XY] => [way[i], b])
  const moved = read(beside(line, d))
  const clear = (closed ? moved.slice(1, -2) : moved).filter((p) => edges.every((e) => gap(p, e) > d * 0.93))
  // короткие звенья на крутом повороте дают шипы: оставляем редкие точки и сглаживаем
  const rare = clear.reduce<XY[]>((kept, p) => (kept.length && Math.hypot(p[0] - kept.at(-1)![0], p[1] - kept.at(-1)![1]) < 0.6 ? kept : [...kept, p]), [])
  // у открытой линии конец остаётся на месте: ход доходит до края карты
  const end = clear.at(-1)
  if (!closed && end && rare.at(-1) !== end) rare.splice(rare.length > 1 ? -1 : 0, 1, end)
  return rare.length > 3 ? soft(show(rare), closed) : ''
}
