/**
 * Профиль города: чем живёт, насколько богат и в какой теме собирать его таверны, лавки и людей.
 * Не хранится — выводится из карты мира вокруг метки (горы, лес, пустыня, берег, река, дороги,
 * столица ли, граница ли, народ королевства) и сида города. Хранится только правка мастера
 * (CityData.trades / wealth).
 *
 * Тема — тема серверных наборов (/api/namegen/sets): строки пулов с ней выпадают в разы чаще,
 * поэтому у шахтёров «Горняцкий припас» и кланы, у порта — снасти и контрабандисты.
 */
import type { CitySize, CityTrade, CityWealth } from '../../../api/worldCities'
import type { HomebrewWorldMap, RealmKind } from '../../../api/homebrewTypes'
import { subSeed } from '../gen/seed'
import { rng } from './cityGen'

export const TRADE_LABEL: Record<CityTrade, string> = {
  mining: 'рудники',
  fishing: 'рыболовство',
  harbor: 'морская торговля',
  trade: 'торговля на трактах',
  crafts: 'ремёсла',
  farming: 'хлеб и скот',
  timber: 'лес и древесина',
  hunting: 'охота и меха',
  herding: 'кони и стада',
  garrison: 'гарнизон',
  court: 'двор и власть',
  faith: 'святыни и паломники',
}
export const TRADES = Object.keys(TRADE_LABEL) as CityTrade[]

export const WEALTH_LABEL: Record<CityWealth, string> = { poor: 'бедный', modest: 'средней руки', rich: 'богатый' }

/** Земля вокруг города: доли 0…1 */
export interface CityLand {
  mountain: number
  forest: number
  desert: number
  snow: number
  swamp: number
  /** открытая ровная земля: поля и луга */
  open: number
}

/** Что известно о месте города на карте мира */
export interface CityContext {
  size: CitySize
  coast: boolean
  river: boolean
  /** дорог у города */
  roads: number
  capital: boolean
  /** рядом город другого королевства */
  border: boolean
  people: RealmKind | null
  culture: string | null
  /** null — карта без масок (загруженная картинка): только берег, река, дороги */
  land: CityLand | null
  /** что рядом на карте мира: руины, подземелье, замок (метки в округе) */
  near?: NearKind[]
}

/** Метки карты мира, которые дают городу свои задания */
export type NearKind = 'ruin' | 'dungeon' | 'castle'

export interface CityProfile {
  trades: CityTrade[]
  wealth: CityWealth
  /** тема наборов; null — без темы */
  theme: string | null
  /** местное для наборов (настройка local): занятия города и что рядом — задания и жители под них */
  local: string[]
  /** тропы доски заданий, уместные месту: выпадают чаще */
  tropes: string[]
}

/** Тропы доски заданий (/api/quests) по занятиям города и соседству */
const TROPES: Record<CityTrade | NearKind, string[]> = {
  fishing: ['smugglers', 'blackwater'],
  harbor: ['smugglers', 'heist', 'blackwater'],
  mining: ['expedition', 'monster', 'cult'],
  farming: ['siege', 'monster', 'fey'],
  herding: ['siege', 'monster', 'escort'],
  timber: ['monster', 'fey', 'commission'],
  hunting: ['monster', 'fey', 'commission'],
  trade: ['escort', 'heist', 'racket'],
  crafts: ['commission', 'seal', 'racket'],
  garrison: ['siege', 'infiltration'],
  court: ['wedding', 'seal', 'infiltration', 'murder', 'manor'],
  faith: ['cult', 'curse', 'ghost'],
  ruin: ['expedition', 'ghost', 'curse'],
  dungeon: ['monster', 'expedition', 'cult'],
  castle: ['manor', 'siege', 'infiltration'],
}

/** Местное и тропы по занятиям и соседству: сначала то, что рядом (руины — самое заметное) */
export function localOf(trades: CityTrade[], near: NearKind[] = []): { local: string[]; tropes: string[] } {
  const local = [...near, ...trades]
  return { local, tropes: [...new Set(local.flatMap((k) => TROPES[k as CityTrade | NearKind] ?? []))] }
}

const SIZE_RANK: Record<CitySize, number> = { village: 0, town: 1, city: 2, capital: 3 }

/** Профиль по месту; сид города даёт немного случайности, правка мастера — поверх */
export function cityProfile(ctx: CityContext, seed: number, own?: { trades?: CityTrade[] | null; wealth?: CityWealth | null }): CityProfile {
  const r = rng(subSeed(seed, 'profile'))
  const L = ctx.land ?? { mountain: 0, forest: 0.2, desert: 0, snow: 0, swamp: 0, open: 0.5 }
  const rank = SIZE_RANK[ctx.size]
  const score: Record<CityTrade, number> = {
    mining: 2.6 * L.mountain + (ctx.people === 'highland' ? 0.5 : 0),
    fishing: ctx.coast ? 0.75 + (rank <= 1 ? 0.3 : 0) : ctx.river ? 0.15 : 0,
    harbor: ctx.coast ? (rank >= 2 ? 1.15 : 0.35) + (ctx.people === 'naval' ? 0.4 : 0) : 0,
    trade: 0.3 * ctx.roads + (ctx.river ? 0.35 : 0) + (ctx.roads >= 3 ? 0.4 : 0) + (rank >= 2 ? 0.2 : 0),
    crafts: rank >= 2 ? 0.55 : 0.2,
    farming: 1.1 * L.open + (rank === 0 ? 0.35 : 0),
    timber: 1.5 * L.forest,
    hunting: 0.9 * (L.forest + L.snow) + (ctx.people === 'hunter' ? 0.6 : 0),
    herding: 0.9 * L.desert + 0.35 * L.open + (ctx.people === 'nomad' ? 0.9 : 0),
    garrison: (ctx.border ? 0.9 : 0) + (ctx.capital ? 0.2 : 0),
    court: ctx.capital ? 2 : 0,
    faith: 0.15,
  }
  for (const t of TRADES) score[t] += r() * 0.18
  const ranked = TRADES.filter((t) => score[t] > 0.45).sort((a, b) => score[b] - score[a])
  const trades = own?.trades?.length ? own.trades : ranked.length ? ranked.slice(0, rank >= 2 ? 3 : 2) : ['farming' as const]

  const rich = trades.filter((t) => t === 'trade' || t === 'harbor' || t === 'court' || t === 'mining').length
  const w = rank * 0.45 + rich * 0.45 - (ctx.people === 'nomad' || ctx.people === 'hunter' ? 0.25 : 0) + (r() - 0.5) * 0.5
  const wealth: CityWealth = own?.wealth ?? (w < 0.45 ? 'poor' : w < 1.35 ? 'modest' : 'rich')
  return { trades, wealth, theme: themeOf(ctx, L, trades), ...localOf(trades, ctx.near) }
}

/** Тема наборов: сначала край (пустыня, болота, север, облик народа), потом главное занятие */
function themeOf(ctx: CityContext, L: CityLand, trades: CityTrade[]): string | null {
  const c = ctx.culture ?? ''
  const top = trades[0]
  // город, что живёт морем, — побережье, даже среди песков
  if (top === 'harbor' || top === 'fishing') return 'coast'
  if (L.desert > 0.3 || ctx.people === 'nomad') return 'desert'
  if (top === 'mining' || ctx.people === 'highland') return 'mountain'
  if (L.swamp > 0.25) return 'swamp'
  if (c.includes('elf')) return 'elven'
  if (/eastern|far-east|cathay/.test(c)) return 'east'
  if (ctx.people === 'naval') return 'coast'
  if (L.snow > 0.2 || c.includes('nordic')) return 'north'
  if (ctx.size === 'capital' || (ctx.size === 'city' && (top === 'court' || top === 'trade' || top === 'crafts'))) return 'city'
  if (top === 'timber' || top === 'hunting' || L.forest > 0.45) return 'forest'
  return null
}

/** Земля вокруг точки (доли карты) по маскам карты: A — суша, горы, лес; B — пустыня, снег, болото */
export function sampleLand(A: Uint8ClampedArray, B: Uint8ClampedArray, w: number, h: number, x: number, y: number, radius = 0.035): CityLand | null {
  const cx = x * w
  const cy = y * h
  const rr = Math.max(2, radius * w)
  let n = 0
  const s = { mountain: 0, forest: 0, desert: 0, snow: 0, swamp: 0, open: 0 }
  for (let py = Math.max(0, Math.floor(cy - rr)); py <= Math.min(h - 1, Math.ceil(cy + rr)); py++)
    for (let px = Math.max(0, Math.floor(cx - rr)); px <= Math.min(w - 1, Math.ceil(cx + rr)); px++) {
      if ((px - cx) ** 2 + (py - cy) ** 2 > rr * rr) continue
      const i = (py * w + px) * 4
      if (A[i] < 128) continue
      n++
      const m = A[i + 1] / 255
      const f = A[i + 2] / 255
      const d = B[i] / 255
      const sn = B[i + 1] / 255
      const sw = B[i + 2] / 255
      s.mountain += m
      s.forest += f
      s.desert += d
      s.snow += sn
      s.swamp += sw
      s.open += Math.max(0, 1 - Math.max(m, f, d, sn, sw))
    }
  if (!n) return null
  return { mountain: s.mountain / n, forest: s.forest / n, desert: s.desert / n, snow: s.snow / n, swamp: s.swamp / n, open: s.open / n }
}

export type CoastSide = 'n' | 's' | 'e' | 'w'

/**
 * Берег по маске суши вокруг метки (A < 128 — вода): в какую сторону воды больше, ближняя весит больше.
 * null — воды рядом почти нет. Порт ищет море дальше.
 */
export function sampleCoast(A: Uint8ClampedArray, w: number, h: number, x: number, y: number, radius = 0.03): CoastSide | null {
  const cx = x * w
  const cy = y * h
  const rr = Math.max(3, radius * w)
  let n = 0
  let wet = 0
  let sx = 0
  let sy = 0
  for (let py = Math.max(0, Math.floor(cy - rr)); py <= Math.min(h - 1, Math.ceil(cy + rr)); py++)
    for (let px = Math.max(0, Math.floor(cx - rr)); px <= Math.min(w - 1, Math.ceil(cx + rr)); px++) {
      const dx = px - cx
      const dy = py - cy
      const d = Math.hypot(dx, dy)
      if (d > rr) continue
      n++
      if (A[(py * w + px) * 4] >= 128 || d < 0.5) continue
      wet++
      const k = (1.3 - d / rr) / d
      sx += dx * k
      sy += dy * k
    }
  if (!n || wet / n < 0.05 || (!sx && !sy)) return null
  return Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 'e' : 'w') : sy > 0 ? 's' : 'n'
}

/** Река карты мира у метки: направление русла в градусах (0 — восток, 90 — юг, как на карте); null — реки рядом нет */
export function riverNear(map: HomebrewWorldMap | null | undefined, pinId: string | null): number | null {
  const pin = map?.pins.find((p) => p.id === pinId)
  if (!map || !pin) return null
  const W = map.width || 1
  const H = map.height || 1
  const px = pin.x * W
  const py = pin.y * H
  const tol = Math.max(18, 0.012 * Math.max(W, H))
  let best = tol
  let dir: number | null = null
  for (const l of map.lines ?? []) {
    if (l.kind !== 'river') continue
    const pts = l.points
    for (let i = 1; i < pts.length; i++) {
      const ax = pts[i - 1][0] * W
      const ay = pts[i - 1][1] * H
      const dx = pts[i][0] * W - ax
      const dy = pts[i][1] * H - ay
      const l2 = dx * dx + dy * dy
      const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0
      const d = Math.hypot(px - ax - t * dx, py - ay - t * dy)
      if (d >= best) continue
      best = d
      // хорда по соседним точкам: направление без зубцов ломаной
      const a = pts[Math.max(0, i - 3)]
      const b = pts[Math.min(pts.length - 1, i + 2)]
      dir = Math.round((Math.atan2((b[1] - a[1]) * H, (b[0] - a[0]) * W) * 180) / Math.PI)
    }
  }
  return dir
}

/** Контекст города по карте мира: метка, её королевство, дороги и соседи (маски — отдельно, их надо загрузить) */
export function cityContext(
  map: HomebrewWorldMap | null | undefined,
  pinId: string | null,
  recipe: { size: CitySize; coast: string; river?: boolean | null; culture?: string | null },
  land: CityLand | null,
): CityContext {
  const pin = map?.pins.find((p) => p.id === pinId)
  const realm = pin?.realm ? map?.realms?.find((r) => r.id === pin.realm) : undefined
  const near = (pts: [number, number][], d: number) => !!pin && pts.some(([x, y]) => Math.hypot(x - pin.x, y - pin.y) < d)
  const roads = pin ? (map?.lines ?? []).filter((l) => l.kind === 'road' && near(l.points, 0.025)).length : 0
  const border = !!pin && !!pin.realm && (map?.pins ?? []).some((p) => p.realm && p.realm !== pin.realm && Math.hypot(p.x - pin.x, p.y - pin.y) < 0.12)
  // руины, подземелья и замки в округе (до ~6 % стороны карты)
  const around = pin
    ? (['ruin', 'dungeon', 'castle'] as const).filter((k) => (map?.pins ?? []).some((p) => p.id !== pin.id && p.icon === k && Math.hypot(p.x - pin.x, p.y - pin.y) < 0.06))
    : []
  return {
    size: recipe.size,
    coast: recipe.coast !== 'none' && recipe.coast !== 'auto',
    river: !!recipe.river,
    roads,
    capital: pin?.icon === 'capital' || recipe.size === 'capital',
    border,
    people: realm?.kind ?? null,
    culture: recipe.culture ?? realm?.culture ?? null,
    land,
    near: [...around],
  }
}
