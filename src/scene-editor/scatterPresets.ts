/**
 * Пресеты кисти россыпи: «Роща», «Лес», «Опушка», «Каменистая поляна».
 *
 * Пресет — слои (деревья, валуны, кусты, папоротники, трава…), у каждого плотность
 * на 10 клеток площади, разброс размера и «расталкивание»: новый объект не ставится
 * ближе K·(r1 + r2) к соседу. Мелочь (кусты, трава) может заходить под край кроны —
 * у неё своё K для деревьев. Учитываются и уже стоящие объекты, поэтому повторная
 * протяжка по засаженному месту не переполняет его, а дозаполняет пустоты:
 * мазок досыпает только недостающее до плотности слоя в круге кисти.
 *
 * Ассеты слоя — из набора биома по ключу («objects/trees_14d», «objects/rock_stone_07»)
 * и размеру следа в клетках; валуны — камни библиотеки («lib/boulder_stone_36»,
 * см. libraryRocks.ts). Слой с near ложится кучкой вокруг объектов другого слоя.
 */
import type { MapObject, Pt } from '../maps/types'
import type { BiomeAsset, BiomeSet } from '../scene/biome'
import { objectFromBiome } from './sceneOps'

export interface ScatterLayer {
  id: string
  /** ключ биома */
  match: RegExp
  /** размер следа (больший бок), клетки */
  minCells?: number
  maxCells?: number
  /** объектов на 10 клеток площади */
  density: number
  /** расталкивание с соседями того же уровня */
  spacing: number
  /** расталкивание с деревьями (мелочь заходит под край кроны) */
  under?: number
  scale: [number, number]
  /** кучкой вокруг объектов слоя layer: центр на расстоянии dist·(r1 + r2) */
  near?: { layer: string; dist: [number, number] }
}

export interface ScatterPreset {
  id: string
  label: string
  hint: string
  layers: ScatterLayer[]
}

const TREE = /^objects\/(trees|rtree|stree|ttree)[_-]/
const DEAD = /^objects\/dead_tree/
const ROCK = /^objects\/rock/
const BUSH = /^objects\/bush/
const FERN = /^objects\/(fern|plant)/
const GRASS = /^objects\/grass/
const BOULDER = /^lib\/boulder_/
const ROCK_ANY = /^(objects\/rock|lib\/rock_)/

export const PRESETS: ScatterPreset[] = [
  {
    id: 'grove',
    label: 'Роща',
    hint: 'Редкие деревья, валуны и кусты, между ними поляна',
    layers: [
      { id: 'tree', match: TREE, minCells: 1.6, maxCells: 4.5, density: 0.55, spacing: 1.1, scale: [0.85, 1.15] },
      { id: 'big', match: BOULDER, density: 0.06, spacing: 1.3, under: 0.9, scale: [0.9, 1.3] },
      { id: 'boulder', match: ROCK, minCells: 0.8, density: 0.25, spacing: 1.2, under: 0.9, scale: [0.8, 1.2] },
      { id: 'bush', match: BUSH, density: 0.6, spacing: 1.15, under: 0.55, scale: [0.8, 1.2] },
      { id: 'pebble', match: ROCK, maxCells: 0.8, density: 0.45, spacing: 1.3, under: 0.7, scale: [0.8, 1.2] },
      { id: 'grass', match: GRASS, density: 0.7, spacing: 1.1, under: 0.5, scale: [0.8, 1.2] },
    ],
  },
  {
    id: 'forest',
    label: 'Лес',
    hint: 'Густые кроны внахлёст, папоротник и кусты в подлеске, редкие камни и сухостой',
    layers: [
      { id: 'tree', match: TREE, minCells: 2, density: 1.8, spacing: 0.6, scale: [0.9, 1.25] },
      { id: 'dead', match: DEAD, density: 0.08, spacing: 0.8, under: 0.6, scale: [0.85, 1.1] },
      { id: 'big', match: BOULDER, density: 0.04, spacing: 1.2, under: 0.75, scale: [0.8, 1.2] },
      { id: 'boulder', match: ROCK, minCells: 0.8, density: 0.12, spacing: 1.2, under: 0.75, scale: [0.8, 1.15] },
      { id: 'bush', match: BUSH, density: 0.8, spacing: 0.95, under: 0.45, scale: [0.85, 1.2] },
      { id: 'fern', match: FERN, density: 1.4, spacing: 0.95, under: 0.4, scale: [0.8, 1.2] },
    ],
  },
  {
    id: 'edge',
    label: 'Опушка',
    hint: 'Кусты и папоротник, пара молодых деревьев: край леса и живые изгороди',
    layers: [
      { id: 'tree', match: TREE, maxCells: 3, density: 0.25, spacing: 1.0, scale: [0.75, 1.0] },
      { id: 'bush', match: BUSH, density: 1.4, spacing: 0.9, under: 0.5, scale: [0.85, 1.25] },
      { id: 'fern', match: FERN, density: 1.2, spacing: 0.95, under: 0.45, scale: [0.8, 1.2] },
      { id: 'grass', match: GRASS, density: 0.7, spacing: 1.1, under: 0.5, scale: [0.8, 1.2] },
    ],
  },
  {
    id: 'rocks',
    label: 'Камни',
    hint: 'Валуны и галька в траве: каменистая поляна, осыпь у утёса',
    layers: [
      { id: 'big', match: BOULDER, density: 0.15, spacing: 1.1, scale: [0.85, 1.3] },
      { id: 'boulder', match: ROCK, minCells: 0.8, density: 0.6, spacing: 1.05, scale: [0.8, 1.3] },
      { id: 'pebble', match: ROCK, maxCells: 0.8, density: 1.2, spacing: 1.15, under: 0.8, scale: [0.7, 1.2] },
      { id: 'grass', match: GRASS, density: 0.6, spacing: 1.1, under: 0.6, scale: [0.8, 1.2] },
    ],
  },
  {
    id: 'boulders',
    label: 'Валуны',
    hint: 'Крупные валуны в 2–4 клетки, вокруг каждого камни поменьше и галька',
    layers: [
      { id: 'big', match: BOULDER, density: 0.3, spacing: 1.15, scale: [1.0, 1.6] },
      { id: 'boulder', match: ROCK_ANY, minCells: 0.8, density: 0.7, spacing: 0.75, near: { layer: 'big', dist: [0.8, 1.25] }, scale: [0.7, 1.15] },
      { id: 'pebble', match: ROCK_ANY, maxCells: 0.8, density: 1.0, spacing: 1.0, near: { layer: 'big', dist: [0.9, 2.2] }, scale: [0.7, 1.2] },
      { id: 'grass', match: GRASS, density: 0.5, spacing: 1.1, under: 0.6, scale: [0.8, 1.2] },
    ],
  },
]

const sizeOf = (a: BiomeAsset) => Math.max(a.footprint?.w_cells ?? 1, a.footprint?.h_cells ?? 1)

/** Ассеты биома для слоя: по ключу и размеру следа */
export function layerPool(biome: BiomeSet | null, l: Pick<ScatterLayer, 'match' | 'minCells' | 'maxCells'>): [string, BiomeAsset][] {
  return Object.entries(biome?.assets ?? {}).filter(([k, a]) => l.match.test(k) && sizeOf(a) >= (l.minCells ?? 0) && sizeOf(a) <= (l.maxCells ?? Infinity))
}

/** Какие слои пресета биом может заполнить (для подписи «нет деревьев в биоме») */
export const presetLayersIn = (p: ScatterPreset, biome: BiomeSet | null) => p.layers.filter((l) => layerPool(biome, l).length > 0)

/** Дорога: кисть на неё не сажает (ломаная и полуширина, px) */
export type Avoid = { poly: Pt[]; half: number }

function distToPoly(p: Pt, poly: readonly Pt[]): number {
  let best = Infinity
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1]
    const b = poly[i]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const l2 = dx * dx + dy * dy
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
    best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t))
  }
  return best
}

/** уже стоящий объект относится к слою: ключ и размер следа без масштаба */
const inLayer = (o: MapObject, l: ScatterLayer, cell: number) => {
  if (!o.biome_key || !l.match.test(o.biome_key)) return false
  const c = Math.max(o.w, o.h) / cell
  return c >= (l.minCells ?? 0) - 0.05 && c <= (l.maxCells ?? Infinity) + 0.05
}

const radiusOf = (o: Pick<MapObject, 'w' | 'h' | 'scale'>) => (Math.max(o.w, o.h) * (o.scale ?? 1)) / 2
const isTree = (o: Pick<MapObject, 'biome_key'>) => !!o.biome_key && (TREE.test(o.biome_key) || DEAD.test(o.biome_key))

/**
 * Один мазок кисти: объекты пресета в круге r вокруг center, с учётом уже
 * стоящих existing. density — множитель плотности (0.25..3). rnd — для тестов.
 */
/** Прямоугольник карты в пикселях: россыпь не выходит за край */
export type Bounds = { x0: number; y0: number; x1: number; y1: number }

export const mapBounds = (g: { offset_x: number; offset_y: number; cols: number; rows: number; cell_px: number }): Bounds => ({
  x0: g.offset_x,
  y0: g.offset_y,
  x1: g.offset_x + g.cols * g.cell_px,
  y1: g.offset_y + g.rows * g.cell_px,
})

/** центр внутри карты с отступом inset от края (крона не свешивается наружу больше чем на половину) */
export const inBounds = (p: Pt, b: Bounds | null | undefined, inset = 0) => !b || (p.x >= b.x0 + inset && p.x <= b.x1 - inset && p.y >= b.y0 + inset && p.y <= b.y1 - inset)

export function scatterPreset(
  center: Pt,
  r: number,
  preset: ScatterPreset,
  biome: BiomeSet | null,
  existing: readonly MapObject[],
  cell: number,
  density = 1,
  rnd: () => number = Math.random,
  avoid: readonly Avoid[] = [],
  bounds: Bounds | null = null,
): MapObject[] {
  const area = (Math.PI * r * r) / (cell * cell)
  // соседи — только рядом с кистью (с запасом на крупные кроны)
  const near = existing.filter((o) => Math.hypot(o.x - center.x, o.y - center.y) < r + radiusOf(o) + cell * 4)
  const placed: { o: MapObject; layer: ScatterLayer | null }[] = near.map((o) => ({ o, layer: null }))
  const out: MapObject[] = []
  for (const l of preset.layers) {
    const pool = layerPool(biome, l)
    if (!pool.length) continue
    const want = (area * l.density * density) / 10
    // уже есть в круге — досыпаем только недостающее
    const have = near.filter((o) => inLayer(o, l, cell) && Math.hypot(o.x - center.x, o.y - center.y) <= r).length
    let n = Math.floor(want) + (rnd() < want - Math.floor(want) ? 1 : 0) - have
    const nearL = l.near ? preset.layers.find((x) => x.id === l.near!.layer) : undefined
    const anchors = nearL ? placed.filter(({ o, layer }) => (layer ? layer === nearL : inLayer(o, nearL, cell)) && Math.hypot(o.x - center.x, o.y - center.y) <= r + radiusOf(o)).map(({ o }) => o) : []
    for (let tries = n * 10; n > 0 && tries > 0; tries--) {
      const [key, a] = pool[Math.floor(rnd() * pool.length)]
      const scale = Math.round((l.scale[0] + rnd() * (l.scale[1] - l.scale[0])) * 100) / 100
      const o = objectFromBiome(key, a, center, cell, { rotation: Math.round(rnd() * 360), scale, flip_x: rnd() < 0.5 })
      const ri = radiusOf(o)
      const ang = rnd() * Math.PI * 2
      if (anchors.length) {
        // кучкой: у случайного валуна, вплотную к нему
        const q = anchors[Math.floor(rnd() * anchors.length)]
        const d = (l.near!.dist[0] + rnd() * (l.near!.dist[1] - l.near!.dist[0])) * (ri + radiusOf(q))
        o.x = Math.round(q.x + Math.cos(ang) * d)
        o.y = Math.round(q.y + Math.sin(ang) * d)
      } else {
        const d = Math.sqrt(rnd()) * r
        o.x = Math.round(center.x + Math.cos(ang) * d)
        o.y = Math.round(center.y + Math.sin(ang) * d)
      }
      if (!inBounds(o, bounds, ri * 0.5)) continue
      // на дорогу не сажаем: ствол и камень — в стороне, мелочь может заходить на кромку
      if (avoid.some((a) => distToPoly(o, a.poly) < a.half + ri * (l.id === 'grass' || l.id === 'fern' ? 0 : 0.45))) continue
      const ok = placed.every(({ o: q, layer }) => {
        const k = isTree(q) && l.id !== 'tree' ? (l.under ?? l.spacing) : layer && layer !== l ? Math.min(l.spacing, layer.spacing) : l.spacing
        return Math.hypot(q.x - o.x, q.y - o.y) >= k * (ri + radiusOf(q))
      })
      if (!ok) continue
      placed.push({ o, layer: l })
      out.push(o)
      n--
    }
  }
  return out
}
