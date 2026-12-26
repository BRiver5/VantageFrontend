/**
 * Стены старой башни. Кладка толщиной в клетку, круглая вокруг столба лестницы: 0° — восток, по часовой стрелке.
 * Столб проходит через все три этажа, по нему они и совмещены.
 */
import type { RoomRow, WallRow } from '../plan'

export const CELLAR = 'cellar'
export const GROUND = 'ground'
export const UPPER = 'upper'

export const CENTER = 0.5
export const OUT = 4.1
const IN = 3.1
const POST = 0.9
/** внешний край лестницы */
export const STAIR = 1.9

/** точка на круге башни */
export const polar = (r: number, deg: number): [number, number] =>
  [Math.cos, Math.sin].map((f) => Math.round((CENTER + r * f((deg * Math.PI) / 180)) * 100) / 100) as [number, number]
export const at = (r: number, deg: number) => polar(r, deg).join(',')
/** дуга точками через 7° */
export const arc = (r: number, from: number, to: number): string => {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / 7))
  return Array.from({ length: n + 1 }, (_, i) => at(r, from + ((to - from) * i) / n)).join(' ')
}
export const ring = (inner: number, outer: number, from: number, to: number) => `${arc(outer, from, to)} ${arc(inner, to, from)}`

/** шесть бойниц второго этажа: щель снаружи, раструб в клетку шириной внутри */
const SLITS = [-90, -46, 48, 90, 134, 228]
const [N, NE, SE, S, SW, NW] = SLITS
const slitPier = (a: number, b: number) => `${arc(OUT, a + 1.6, b - 1.6)} ${arc(IN, b - 9.2, a + 9.2)}`

/** очаг в западной стене: ниша и выступ трубы, на обоих этажах одинаково */
const CHIMNEY = '-4.2,2 -4.2,0'
const NICHE = '-3.45,0.5 -3.45,1.4'

/** прихожая снаружи: половина шестиугольника, приросшая к башне с севера */
const PORCH_WEST = '0,-7 -1.9,-7 -2.25,-6.85 -3.8,-3.75 -3.85,-3.55 -3.8,-3.35'
const PORCH_EAST = '4.8,-3.35 4.85,-3.55 4.8,-3.75 3.25,-6.85 2.9,-7 1,-7'
export const PORCH = `${PORCH_WEST} ${arc(OUT, 215.5, 324.5)} ${PORCH_EAST}`

const PIERS: Record<string, string[]> = {
  [GROUND]: [
    `${PORCH_WEST} ${arc(OUT, 215.5, 187)} ${CHIMNEY.split(' ').reverse().join(' ')} ${arc(OUT, 158.5, -35.5)} ${PORCH_EAST}
      1,-6 2.2,-6 2.75,-5.75 3,-5.2 3,-3 1,-3 ${arc(IN, -80.7, 163.1)} ${NICHE.split(' ').reverse().join(' ')} ${arc(IN, 180, 260.7)}
      0,-3 -2,-3 -2,-5.2 -1.75,-5.75 -1.2,-6 0,-6`,
  ],
  [UPPER]: [
    slitPier(N, NE),
    slitPier(NE, SE),
    slitPier(SE, S),
    slitPier(S, SW),
    `${arc(OUT, SW + 1.6, 158.5)} ${CHIMNEY} ${arc(OUT, 187, NW - 1.6)} ${arc(IN, NW - 9.2, 180)} ${NICHE} ${arc(IN, 163.1, SW + 9.2)}`,
    slitPier(NW, 270),
  ],
}

/** погреб одним контуром; в юго-западном углу к столбу спускается лестница */
export const VAULT = `0,-5 2,-5 2,-3 1,-3 1,-2 2.4,-2 3,-1.86 3.5,-1.52 3.86,-1 4,-0.4 4,2 2,2 ${arc(STAIR, 62, 145)} ${arc(POST, 145, 236.3)}`
const POST_RING = arc(POST, 0, 353)

/** лестницы вокруг столба: углы нижней и верхней ступени */
export const FLIGHT = { up: [318, 228], down: [145, 52] } as const

/** перила: вдоль дуги и поперёк дальнего конца, чтобы на ступени входили только с их начала */
const rail = (on: string, from: number, to: number): WallRow => ({
  on,
  tex: null,
  tint: '#3a332c',
  w: 7,
  ft: 3,
  see: true,
  pts: `${arc(STAIR, from, to)} ${at(POST, to)}`,
})

/** кладка снаружи: у каждого сезона своя */
export interface Stone {
  tex: string
  tint?: string
  fill: string
}

export const walls = ({ tex, tint }: Stone): WallRow[] => [
  ...Object.entries(PIERS).flatMap(([on, xs]) => xs.map((pts): WallRow => ({ on, tex, tint, w: 12, closed: true, pts }))),
  ...[GROUND, UPPER, CELLAR].map((on): WallRow => ({ on, tex, tint, w: 10, closed: true, pts: POST_RING })),
  { on: GROUND, tex, tint, w: 14, pts: '0,-6.5 1,-6.5', holes: [[0.5, -6.5, 0.85, 'wood']] },
  { on: GROUND, tex, tint, w: 14, pts: '0,-2.8 1,-2.8', holes: [[0.5, -2.8, 0.85, 'wood']] },
  ...SLITS.map((deg): WallRow => ({ on: UPPER, tex, tint, w: 8, pts: `${at(4, deg - 2.4)} ${at(4, deg + 2.4)}`, holes: [[...polar(4, deg), 0.3, 'glass']] })),
  rail(GROUND, ...FLIGHT.up),
  rail(GROUND, ...FLIGHT.down),
  rail(UPPER, 52, 145),
  { on: CELLAR, tex: 'I:walls/stones1c', w: 18, closed: true, pts: VAULT },
  { on: CELLAR, tex: 'I:walls/stones1c', w: 14, pts: '0,-2.5 1,-2.5', holes: [[0.5, -2.5, 0.85, 'iron']] },
]

/** заливка кладки: рисуется поверх полов, которые под неё заходят */
export const masonry = (fill: string): RoomRow[] => [
  ...Object.entries(PIERS).flatMap(([on, xs]) => xs.map((pts): RoomRow => ['Стена башни', on, pts, fill, 0.8])),
  ...[GROUND, UPPER, CELLAR].map((on): RoomRow => ['Столб', on, POST_RING, fill, 0.8]),
]
