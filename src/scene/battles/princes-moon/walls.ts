/** Стены Чертогов Алой Луны: руины вокруг башни, леса и пять ярусов самой башни. */
import { roofEdge, type Hole, type Pts, type WallRow } from '../plan'
import * as G from './shape'
import { ATTIC, BUNKS, GATE, HIGH, HILL, STUDY, box } from './shape'

const STONE = 'I:walls/stones1a'
const RUBBLE = 'N:paths/SEASON_rock_3'
const SCAFFOLD = 'B:paths/roof_wooddarkedge'

const drawn = (on: string, pts: Pts, tex: string | null, w: number, tint?: string): WallRow => ({ on, tex, w, tint, ft: 0, see: true, pass: true, pts })
const brink = (on: string, pts: Pts, closed = false): WallRow => ({ on, tex: null, tint: '#4a3f33', w: 5, ft: 1, see: true, pass: true, closed, pts })
const tower = (on: string, holes: Hole[] = []): WallRow => ({ on, tex: STONE, w: 26, closed: true, pts: G.INNER, holes })
const slits = (on: string): WallRow[] => ['28.2,15.8 28.8,15.8', '31.8,12.2 31.8,12.8'].map((pts) => ({ on, tex: null, tint: '#8fb3bd', w: 9, see: true, pts }))

export const WALLS: WallRow[] = [
  // склон и руины: на вершине – преграда, с высоты – рисунок
  ...G.WALLED.map((pts): WallRow => ({ on: HILL, tex: STONE, w: 24, ft: 10, pts })),
  ...G.RUINED.map((pts): WallRow => ({ on: HILL, tex: RUBBLE, tint: '#c9c2b4', w: 40, ft: 4, see: true, pts })),
  ...HIGH.flatMap((on) => [...G.WALLED.map((pts) => drawn(on, pts, STONE, 24, '#8d8a86')), ...G.RUINED.map((pts) => drawn(on, pts, RUBBLE, 40, '#8d8a86'))]),
  brink(HILL, '35.2,10 35.6,8.2'),
  drawn(HILL, G.RAMP, 'B:paths/stairsdark2', 104, '#a08d6d'),

  // леса снизу: настилы над головой, стойки и связи между ними
  ...G.DECKS.flatMap((pts): WallRow[] => [{ ...drawn(HILL, pts, SCAFFOLD, 18), closed: true }]),
  drawn(HILL, '23.1,10.7 24.9,14.2 23.1,17.7', SCAFFOLD, 12),
  drawn(HILL, '26.6,17.7 28.4,16.1 30.2,17.7 32,16.1 33.9,17.7', SCAFFOLD, 12),
  drawn(HILL, '33.9,9.3 32.1,11.4 33.9,13.4 32.1,15.6', SCAFFOLD, 12),
  ...HIGH.map((on) => brink(on, G.DECK_RIM)),

  tower(HILL),
  tower(GATE, [[25.2, 13, 0.95, 'wood']]),
  tower(BUNKS),
  tower(STUDY),
  // дыра в крыше выходит на площадку
  tower(ATTIC, [[25.2, 12.5, 1.1, 'gap']]),
  ...[GATE, BUNKS, STUDY].flatMap(slits),
  brink(GATE, G.HOLE, true),
  ...[BUNKS, ATTIC].map((on) => ({ ...drawn(on, G.ROTTEN, 'B:paths/roof_wooddetail', 9, '#7c5a48'), closed: true })),
  brink(ATTIC, '25,11.5 23.2,11.5 23.2,13.5 25,13.5'),
  roofEdge(ATTIC, G.TOWER),
  // скаты кровли сходятся к коньку
  ...['25.3,9.3 26.4,10.4', '31.7,9.3 30.6,10.4', '25.3,15.7 26.4,14.6', '31.7,15.7 30.6,14.6'].map((pts) => drawn(ATTIC, pts, SCAFFOLD, 12)),
  { ...drawn(ATTIC, box(26.4, 10.4, 30.6, 14.6), SCAFFOLD, 10), closed: true },

  ...G.FLIGHTS.flatMap(([on, pts]) => on.map((l) => drawn(l, pts, 'B:paths/stairsdark2', 98, '#cfc8bd'))),
]
