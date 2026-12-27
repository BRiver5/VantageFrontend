/**
 * Боевая карта, описанная данными: стены, комнаты, мебель и бойцы в клетках плана книги.
 * battleMap() собирает из них обычную BattleMap, такую же, как из редактора. Как писать план — README.md.
 */
import type { BattleMap, MapLevel, MapObject, MapToken, Pt } from '../../maps/types'
import { pointInPolygon } from '../../maps/geometry'
import { tokenLevel } from '../../maps/levels'
import type { StairMark } from '../../maps/render/types'
import { blankMap } from '../../maps/newMaps'
import { seededRandom } from '../../lib/random'
import { objectFromBiome } from '../../scene-editor/sceneOps'
import type { BiomeSet } from '../biome'
import { rebuildWalls } from '../sceneWalls'
import { cumulative, flatten, nearest, polyLength, sampleAt, smoothHandles } from '../spline'
import { DEFAULT_WORLD, type DoorSlot, type SceneInterior, type SceneWall } from '../types'
import type { PackAssets } from './packAssets'

const CELL = 70

/** точки в клетках плана: «0,12 6,12 6,16» */
export type Pts = string
/** проём: середина, ширина в клетках, вид; true — дверь открыта */
export type Hole = [x: number, y: number, len: number, style: 'wood' | 'iron' | 'double' | 'bars' | 'glass' | 'gap', open?: boolean]
export interface WallRow {
  /** этаж; null — на всех */
  on: string | null
  pts: Pts
  closed?: boolean
  /** ссылка на текстуру; null — ровная полоса цвета tint */
  tex: string | null
  tint?: string
  /** толщина в пикселях; у внутренних перегородок не указывают */
  w?: number
  /** высота в футах, без неё — 20 */
  ft?: number
  /** через стену видно: перила, перегородка стойла */
  see?: boolean
  /** через линию можно пройти: край крыши, бордюр */
  pass?: boolean
  holes?: Hole[]
}
/** край крыши: только видно, где он; прыгать и спускаться не мешает. По нему же движок узнаёт крышу и не кладёт на неё тень */
export const roofEdge = (on: string, pts: Pts): WallRow => ({ on, tex: null, tint: '#3a322e', w: 6, ft: 1, see: true, pass: true, closed: true, pts })
/** light — доля дневного света внутри; roof: false — под открытым небом (балкон, улица, крыша соседа) */
export type RoomRow = [name: string, on: string | null, pts: Pts, floor: string, light: number, roof?: false]

export type Look = {
  name?: string
  scale?: number
  /** размер в клетках вместо родного */
  size?: [number, number]
  /** порядок, целое число: дробное комната не примет */
  z?: number
  /** светит: яркий радиус в футах */
  light?: number
  /** ровный свет без мерцания: карта не перерисовывается каждый кадр */
  steady?: boolean
  /** высота, фт: от 3 — укрытие */
  ft?: number
  sight?: boolean
  move?: boolean
  flip?: boolean
  tint?: string
  /** лежит на полу: ковёр, кровь — без тени */
  flat?: boolean
}
export type Item = [ref: string, x: number, y: number, rot?: number, look?: Look]

/** боец: место, сторона; sheet — имя листа кампании, оттуда берётся портрет */
export type Fighter = [label: string, x: number, y: number, side: MapToken['side'], more?: { on?: string; sheet?: string; size?: number }]

export interface BattlePlan {
  title: string
  /** сцена кампании, к которой карта прикреплена */
  scene: { campaign: string; act: number }
  cols: number
  rows: number
  /** где на карте точка плана (0, 0), в клетках */
  offset: [number, number]
  levels: MapLevel[]
  /** 0 день, 1 глухая ночь */
  darkness: number
  /** вся карта под землёй: солнце не светит, стены не бросают тень на породу */
  underground?: boolean
  /** земля вокруг комнат: текстура и оттенок (скала в подземелье); без неё — трава биома */
  ground?: [ref: string, tint: string]
  /** зерно сада: поворот и вид деревьев */
  seed: number
  walls: WallRow[]
  rooms: RoomRow[]
  /** дорожки: точки и ширина */
  paths: [Pts, number][]
  trees: Pts
  bushes: Pts
  items: Record<string, Item[]>
  fighters: Fighter[]
  sheets?: Record<string, { id: string; image?: string }>
  /** лестницы: где, с какого этажа и на какой; secret — стрелку видит только мастер (люк) */
  stairs: [name: string, pts: Pts, from: string, to: string, secret?: boolean][]
  /** выходы с карты: подпись со стрелкой, никуда не переносит. dir — градусы от севера по часовой; secret — видит только мастер */
  exits?: { on: string; at: Pts; label: string; dir: number; secret?: boolean }[]
  /** проём между этажами: hole — что видно внизу с верхнего этажа, gallery — что видно наверху с нижнего */
  open?: { lower: string; upper: string; hole: Pts; gallery: Pts }[]
}

type XY = [number, number]
const xy = (pts: Pts): XY[] =>
  pts
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p.split(',').map(Number) as XY)

/** все ассеты плана: их надо найти в библиотеке до сборки */
export const refsOf = (p: BattlePlan): string[] => [
  ...new Set([
    ...(p.ground ? [p.ground[0]] : []),
    ...p.walls.flatMap((w) => w.tex ?? []),
    ...p.rooms.map((r) => r[3]),
    ...Object.values(p.items).flatMap((xs) => xs.map((i) => i[0])),
  ]),
]

const toMap =
  (p: BattlePlan) =>
  ([x, y]: XY): Pt => ({ x: Math.round((x + p.offset[0]) * CELL), y: Math.round((y + p.offset[1]) * CELL) })

export function battleMap(p: BattlePlan, set: BiomeSet | null, art: PackAssets): BattleMap {
  const at = toMap(p)
  const line = (pts: Pts) => xy(pts).map(at)
  const base = blankMap(p.title)
  const map = {
    ...base,
    id: 'battle',
    room_id: null,
    revision: 0,
    revealed: true,
    description: '',
    grid: { ...base.grid!, cols: p.cols, rows: p.rows, cell_px: CELL },
    levels: p.levels,
    scene: {
      biome: set?.id ?? 'summer',
      season: set?.season ?? null,
      ground: p.ground
        ? { base: art.get(p.ground[0])?.id ?? null, tile_px: CELL * 4, tint: p.ground[1] }
        : { base: set?.ground ?? null, tile_px: 512, tint: set?.ground ? null : '#5f7f3f' },
      paths: p.paths.map(([pts, width], i) => ({
        id: `bp${i}`,
        points: smoothHandles(line(pts), false),
        closed: false,
        width: width * CELL,
        texture: null,
        edge_soft: 0.4,
        opacity: 1,
        z: 0,
        segments: [],
        level_id: null,
      })),
      walls_art: p.walls.map((r, i) => wall(r, i, art, at)).sort((a, b) => a.z - b.z),
      world: { ...DEFAULT_WORLD, ...(set?.world ?? {}), ...(p.underground ? { shadow_length: 0 } : {}) },
      interiors: p.rooms.map(([name, on, pts, floor, light, roof], i): SceneInterior => ({
        id: `br${i}`,
        name,
        points: line(pts),
        light,
        level_id: on,
        roof: roof ?? true,
        floor: art.get(floor)?.id ?? null,
        floor_tile_px: CELL * 4,
      })),
    },
    objects: [
      ...garden(p, set, at),
      ...Object.entries(p.items).flatMap(([level, xs]) => xs.map((it, i) => thing(it, i, level, art, at)).filter((o): o is MapObject => !!o)),
    ],
    tokens: p.fighters.map(([label, x, y, side, more], i): MapToken => ({
      id: `bt${i}`,
      label,
      ...at([x, y]),
      elevation_ft: p.levels.find((l) => l.id === more?.on)?.bottom_ft ?? 0,
      size: more?.size ?? 1,
      rotation: 0,
      vision_mode: 'normal',
      senses: {},
      flying: false,
      hidden: false,
      side,
    })),
    zones: p.stairs.map(([name, pts, from, to], i) => ({
      id: `bz${i}`,
      name,
      shape: { kind: 'polygon', points: line(pts) },
      visible_to_players: false,
      enabled: true,
      level_id: from,
      stairs_to: to,
    })),
    ambient: { level: 'bright', color: null, darkness: p.darkness },
    fog: { mode: 'dynamic', honest: false, shared_party_vision: true },
  } as BattleMap
  return { ...map, walls: rebuildWalls([], map.scene) }
}

/** бойцы других этажей, которых с этажа level видно через проём */
export function othersInView(p: BattlePlan, m: BattleMap, level: string | null): MapToken[] {
  const seen = (p.open ?? []).flatMap((o) =>
    level === o.upper ? [{ on: o.lower, area: xy(o.hole).map(toMap(p)) }] : level === o.lower ? [{ on: o.upper, area: xy(o.gallery).map(toMap(p)) }] : [],
  )
  return seen.length ? m.tokens.filter((t) => seen.some((s) => tokenLevel(m, t) === s.on && pointInPolygon(t, s.area))) : []
}

/** зоны тайных лестниц */
export const secretStairs = (p: BattlePlan) => new Set(p.stairs.flatMap((s, i) => (s[4] ? [`bz${i}`] : [])))

/** стрелки лестниц этажа; m — карта одного этажа (mapOnLevel), hide — зоны, которых игроки не видят */
export function stairMarks(m: BattleMap, hide?: ReadonlySet<string>): StairMark[] {
  const floor = new Map((m.levels ?? []).map((l) => [l.id, l]))
  return m.zones.flatMap((z) => {
    const to = z.stairs_to && floor.get(z.stairs_to)
    const pts = z.shape.points ?? []
    if (!to || !pts.length || hide?.has(z.id)) return []
    const mid = (k: 'x' | 'y') => (Math.min(...pts.map((q) => q[k])) + Math.max(...pts.map((q) => q[k]))) / 2
    return [{ at: { x: mid('x'), y: mid('y') }, up: to.bottom_ft > (floor.get(z.level_id ?? '')?.bottom_ft ?? 0), label: to.name }]
  })
}

/** выходы с карты на этаже level; глазами игрока — без тайных */
export const exitMarks = (p: BattlePlan, level: string | null, asPlayer: boolean): StairMark[] =>
  (p.exits ?? [])
    .filter((e) => e.on === level && !(asPlayer && e.secret))
    .map((e) => ({ at: toMap(p)(xy(e.at)[0]), up: e.dir === 0, label: e.label, exit: e.dir }))

/** портреты бойцов: id жетона → картинка листа */
export const portraitsOf = (p: BattlePlan): Record<string, string> =>
  Object.fromEntries(
    p.fighters.flatMap(([, , , , more], i) => {
      const image = more?.sheet && p.sheets?.[more.sheet]?.image
      return image ? [[`bt${i}`, image]] : []
    }),
  )

/** в круглой стене проём попадает на стык отрезков, и дверь вышла бы из двух створок: под ним стена идёт прямо */
function straighten(points: Pt[], closed: boolean, holes: Hole[], at: (p: XY) => Pt): Pt[] {
  const poly = flatten(points, closed)
  const acc = cumulative(poly)
  const total = acc[acc.length - 1]
  const spans = holes
    .filter(([, , , style]) => style !== 'gap')
    .map(([x, y, len]) => {
      const s = nearest(poly, at([x, y])).t * total
      // прямая короче дуги, поэтому с запасом
      const half = (len * CELL) / 2 + 4
      return [Math.max(0, s - half), Math.min(total, s + half)]
    })
    .filter(([a, b]) => acc.some((d) => d > a + 0.5 && d < b - 0.5))
  if (!spans.length) return points
  const kept = points.map((p, k) => ({ p, s: acc[k] })).filter(({ s }) => !spans.some(([a, b]) => s > a && s < b))
  const ends = spans.flat().map((s) => ({ p: sampleAt(poly, acc, s).p, s }))
  return [...kept, ...ends].sort((a, b) => a.s - b.s).map((v) => v.p)
}

function wall(r: WallRow, i: number, art: PackAssets, at: (p: XY) => Pt): SceneWall {
  const points = straighten(xy(r.pts).map(at), !!r.closed, r.holes ?? [], at)
  const poly = flatten(points, !!r.closed)
  const total = polyLength(poly)
  const doors = (r.holes ?? []).map(([x, y, len, style, open], k): DoorSlot => {
    const { t } = nearest(poly, at([x, y]))
    const half = (len * CELL) / 2 / total
    const kind = style === 'gap' ? 'gap' : style === 'glass' ? 'window' : 'door'
    return { id: `bd${i}-${k}`, from_t: Math.max(0, t - half), to_t: Math.min(1, t + half), kind, style, open: !!open, swing: 1 }
  })
  const opaque = !r.see
  return {
    id: `bw${i}`,
    shape: 'free',
    points,
    closed: !!r.closed,
    texture: (r.tex && art.get(r.tex)?.id) || null,
    width: r.w ?? 18,
    tint: r.tint ?? null,
    decor: [],
    blocks: { move: !r.pass, sight: opaque, light: opaque, sound: opaque },
    height_ft: r.ft ?? 20,
    doors,
    // наружная стена рисуется поверх перегородок, которые в неё упираются
    z: r.w ? 1 : 0,
    level_id: r.on,
  }
}

function thing([ref, x, y, rot = 0, o = {}]: Item, i: number, level: string, art: PackAssets, at: (p: XY) => Pt): MapObject | null {
  const a = art.get(ref)
  if (!a) return null
  const { size, name, z, light, steady, ft, sight, move, flip, tint, flat } = o
  const k = o.scale ?? 1
  const w = size?.[0] ?? a.footprint.w_cells * k
  const h = size?.[1] ?? a.footprint.h_cells * k
  const low = ft ?? 0
  return {
    id: `bo-${level}-${i}`,
    asset_id: a.id,
    image_url: a.urls.original,
    name: name ?? 'Мебель',
    ...at([x, y]),
    w: Math.round(w * CELL),
    h: Math.round(h * CELL),
    rotation: ((rot % 360) + 360) % 360,
    z: z ?? (flat ? 1 : 3),
    height_ft: low,
    base_ft: 0,
    climbable: low > 0 && low <= 4,
    cover: low >= 6 ? 'full' : low >= 3 ? 'half' : 'none',
    blocks_move: !!move,
    blocks_sight: !!sight,
    blocks_light: !!sight,
    walkable_top: false,
    container: false,
    interactions: [],
    hidden: false,
    flip_x: flip,
    tint: tint ?? null,
    shadow: flat ? 'none' : 'auto',
    level_id: level,
    light: light
      ? {
          enabled: true,
          bright_ft: light,
          dim_ft: light,
          color: steady ? '#ff8a2c' : '#ffc58a',
          flicker: !steady,
          animation: steady ? 'none' : 'torch',
          elevation_ft: 4,
        }
      : null,
  }
}

/** деревья и кусты биома на указанных местах */
function garden(p: BattlePlan, set: BiomeSet | null, at: (p: XY) => Pt): MapObject[] {
  const rnd = seededRandom(p.seed)
  const list = (re: RegExp) =>
    Object.entries(set?.assets ?? {})
      .filter(([k]) => re.test(k))
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
  const trees = list(/^objects\/tree/).filter(([k]) => !/shadow/.test(k))
  const bushes = list(/^objects\/(bush|fern)/)
  const put = (from: typeof trees, x: number, y: number, size: number, extra: Partial<MapObject>) => {
    if (!from.length) return []
    const [k, a] = from[Math.floor(rnd() * from.length)]
    const big = Math.max(a.footprint.w_cells, a.footprint.h_cells)
    const s = (size * CELL) / big
    return [
      objectFromBiome(k, a, at([x, y]), CELL, {
        id: `bg${x}-${y}`,
        w: Math.round(a.footprint.w_cells * s),
        h: Math.round(a.footprint.h_cells * s),
        rotation: Math.round(rnd() * 360),
        ...extra,
      }),
    ]
  }
  return [
    ...xy(p.trees).flatMap(([x, y], i) => put(trees, x, y, 3 + (i % 3) * 0.5, { name: 'Дерево', height_ft: 25, cover: 'half' })),
    ...xy(p.bushes).flatMap(([x, y]) => put(bushes, x, y, 1.1, { name: 'Куст', height_ft: 3 })),
  ]
}

/** открыть или закрыть дверь: игровая стена и нарисованный проём вместе */
export function toggleDoor(m: BattleMap, gameId: string): BattleMap {
  const game = m.walls.find((w) => w.id === gameId)
  if (!m.scene || !game?.door) return m
  const open = !game.door.open
  const mid = { x: (game.a.x + game.b.x) / 2, y: (game.a.y + game.b.y) / 2 }
  const walls_art = m.scene.walls_art.map((w) => {
    if (w.id !== game.source_id) return w
    const { t } = nearest(flatten(w.points, w.closed), mid)
    return { ...w, doors: w.doors.map((d) => (d.kind === 'door' && t >= d.from_t && t <= d.to_t ? { ...d, open } : d)) }
  })
  return { ...m, scene: { ...m.scene, walls_art }, walls: m.walls.map((w) => (w.id === gameId && w.door ? { ...w, door: { ...w.door, open } } : w)) }
}
