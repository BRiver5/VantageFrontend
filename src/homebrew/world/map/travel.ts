/**
 * Линза «Путешествие» по правилам D&D 5e. Путь ищется A* по местности (дороги, лес, горы, броды) на той же
 * сетке, что и заселение; дальше — чистый расчёт: темп (быстрый 30 / обычный 24 / медленный 18 миль за
 * 8 часов), труднопроходимая местность вдвое медленнее, брод — час, ночлеги — в городе, если он рядом,
 * иначе лагерь. Сложность навигации — по таблице «Заблудиться» из Руководства мастера.
 */
import type { TravelMode, TravelPace } from '../../../api'
import { astar, grid, rasterRivers, type Grid } from './settle'

export type Terrain = 'road' | 'open' | 'hills' | 'desert' | 'forest' | 'swamp' | 'snow' | 'mountain' | 'water'

export const TERRAIN_LABEL: Record<Terrain, string> = {
  road: 'дорога',
  open: 'равнина',
  hills: 'холмы',
  desert: 'пустыня',
  forest: 'лес',
  swamp: 'болото',
  snow: 'снега и льды',
  mountain: 'горы',
  water: 'море',
}

/** Труднопроходимая местность (PHB: вдвое медленнее) */
export const DIFFICULT: ReadonlySet<Terrain> = new Set(['forest', 'swamp', 'snow', 'mountain'])

export const MODES: { id: TravelMode; label: string; note: string }[] = [
  { id: 'foot', label: 'Пешком', note: 'Темп по правилам 5e; лес, болото, снега и горы — вдвое медленнее.' },
  { id: 'horse', label: 'Верхом', note: 'По правилам 5e дневной переход тот же; лошадь может час скакать галопом вдвое быстрее.' },
  { id: 'cart', label: 'Повозка', note: 'Только дороги, равнины, холмы и пустыня — в лес, болото и горы не проедет.' },
  { id: 'ship', label: 'Корабль', note: 'Парусник: 2 мили в час, команда сменами — 48 миль в сутки. Только по морю.' },
]

export const PACES: { id: TravelPace; label: string; mph: number; note: string }[] = [
  { id: 'fast', label: 'Быстрый', mph: 4, note: '30 миль в день; −5 к пассивной Мудрости (Внимательность)' },
  { id: 'normal', label: 'Обычный', mph: 3, note: '24 мили в день' },
  { id: 'slow', label: 'Медленный', mph: 2, note: '18 миль в день; можно идти скрытно' },
]

const KM_PER_MILE = 1.609344

/** Местность клетки сетки */
function terrainOf(g: Grid, i: number, road: Uint8Array): Terrain {
  if (g.z[i] <= 0) return 'water'
  if (road[i]) return 'road'
  if (g.mountain[i] > 0.5 || g.z[i] > 2200) return 'mountain'
  if (g.snow[i] > 0.5) return 'snow'
  if (g.swamp[i] > 0.5) return 'swamp'
  if (g.forest[i] > 0.5) return 'forest'
  if (g.desert[i] > 0.5) return 'desert'
  if (g.z[i] > 700) return 'hills'
  return 'open'
}

/** Цена шага по клетке для A* (в «часах на клетку» с точностью до множителя); Infinity — нельзя */
function stepCost(mode: TravelMode, t: Terrain, ford: boolean): number {
  if (mode === 'ship') return t === 'water' ? 1 : Infinity
  if (t === 'water') return Infinity
  if (mode === 'cart' && (t === 'forest' || t === 'swamp' || t === 'snow' || t === 'mountain')) return Infinity
  const base: Record<Terrain, number> = { road: 0.9, open: 1, hills: 1.2, desert: 1.1, forest: 2, swamp: 2.2, snow: 2.2, mountain: 3, water: Infinity }
  return base[t] * (mode === 'cart' && t !== 'road' ? 1.3 : 1) + (ford ? 3 : 0)
}

export interface Leg {
  /** точки пути в долях карты (центры клеток) */
  pts: [number, number][]
  terr: Terrain[]
  ford: boolean[]
}

export interface RouteInput {
  stops: [number, number][]
  mode: TravelMode
  roads: [number, number][][]
  rivers: [number, number][][]
}

/** Пути между соседними остановками (в воркере). null у ноги — пути нет */
export function routeLegs(z: Float32Array, A: Uint8ClampedArray, B: Uint8ClampedArray, w: number, h: number, inp: RouteInput): (Leg | null)[] {
  const g = grid(z, A, B, w, h)
  const { w: gw, h: gh } = g
  const n = gw * gh
  const road = rasterRivers(inp.roads, gw, gh)
  const river = rasterRivers(inp.rivers, gw, gh)
  const terr: Terrain[] = new Array(n)
  for (let i = 0; i < n; i++) terr[i] = terrainOf(g, i, road)
  const cost = (i: number) => stepCost(inp.mode, terr[i], !!river[i] && !road[i])
  const cellOf = ([x, y]: [number, number]) => Math.min(gh - 1, Math.max(0, Math.floor(y * gh))) * gw + Math.min(gw - 1, Math.max(0, Math.floor(x * gw)))
  /** Ближайшая проходимая клетка (порт для корабля, берег для пешехода) */
  const snap = (c: number): number => {
    if (cost(c) < Infinity) return c
    const cx = c % gw
    const cy = (c - cx) / gw
    for (let r = 1; r <= 8; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
          const x = cx + dx
          const y = cy + dy
          if (x < 0 || y < 0 || x >= gw || y >= gh) continue
          const j = y * gw + x
          if (cost(j) < Infinity) return j
        }
    return -1
  }
  const legs: (Leg | null)[] = []
  for (let k = 1; k < inp.stops.length; k++) {
    const a = snap(cellOf(inp.stops[k - 1]))
    const b = snap(cellOf(inp.stops[k]))
    if (a < 0 || b < 0) {
      legs.push(null)
      continue
    }
    const path = a === b ? [a] : astar(gw, gh, cost, a, b, inp.mode === 'ship' ? 1 : 0.9)
    if (!path) {
      legs.push(null)
      continue
    }
    const pts: [number, number][] = path.map((c) => [((c % gw) + 0.5) / gw, (Math.floor(c / gw) + 0.5) / gh])
    // концы — точно в остановках (город, а не центр клетки)
    pts[0] = inp.stops[k - 1]
    pts.push(inp.stops[k])
    const t = path.map((c) => terr[c])
    t.push(t[t.length - 1])
    const f = path.map((c) => !!river[c] && !road[c] && inp.mode !== 'ship')
    f.push(false)
    legs.push({ pts, terr: t, ford: f })
  }
  return legs
}

// ---------- расчёт по правилам ----------

export interface Night {
  x: number
  y: number
  day: number
  /** «в «Белой Гавани»» или «лагерь: лес» */
  where: string
  town: boolean
}

export interface Plan {
  km: number
  miles: number
  /** часов в пути (с бродами) */
  hours: number
  days: number
  byTerrain: Partial<Record<Terrain, number>>
  fords: number
  nights: Night[]
  /** сложность навигации (Мудрость (Выживание)) по местностям маршрута */
  nav: { terrain: Terrain; dc: number }[]
  /** галлонов воды на человека: вдвое в пустыне */
  water: number
  broken: boolean
  /** переходы по дням: км, часы по местностям и где отряд к вечеру (доли карты) */
  dayLegs: DayLeg[]
}

export interface DayLeg {
  day: number
  km: number
  hours: Partial<Record<Terrain, number>>
  /** где отряд к концу дня */
  x: number
  y: number
}

/** Главная местность дня — где шли дольше всего */
export function mainTerrain(d: DayLeg): Terrain {
  let best: Terrain = 'open'
  let bh = -1
  for (const [t, h] of Object.entries(d.hours) as [Terrain, number][])
    if (h > bh) {
      bh = h
      best = t
    }
  return best
}

const NAV_DC: Partial<Record<Terrain, number>> = { forest: 15, swamp: 15, mountain: 15, snow: 10, desert: 10, hills: 10, open: 5, water: 10 }

export interface PlanPlace {
  x: number
  y: number
  name: string
}

/** Сколько миль за час и часов в сутки при этом способе и темпе */
export function speedOf(mode: TravelMode, pace: TravelPace): { mph: number; hoursPerDay: number } {
  if (mode === 'ship') return { mph: 2, hoursPerDay: 24 }
  return { mph: PACES.find((p) => p.id === pace)!.mph, hoursPerDay: 8 }
}

export function plan(legs: (Leg | null)[], o: { kmPerPx: number; W: number; H: number; mode: TravelMode; pace: TravelPace; places: PlanPlace[] }): Plan {
  const { mph, hoursPerDay } = speedOf(o.mode, o.pace)
  const out: Plan = { km: 0, miles: 0, hours: 0, days: 0, byTerrain: {}, fords: 0, nights: [], nav: [], water: 0, broken: legs.some((l) => !l), dayLegs: [] }
  let today: DayLeg = { day: 1, km: 0, hours: {}, x: 0, y: 0 }
  const spend = (t: Terrain, h: number, km: number, x: number, y: number) => {
    today.hours[t] = (today.hours[t] ?? 0) + h
    today.km += km
    today.x = x
    today.y = y
  }
  let dayHours = 0
  let desertHours = 0
  const seen = new Set<Terrain>()
  const near = (x: number, y: number) => {
    let best: PlanPlace | null = null
    let bd = Infinity
    for (const p of o.places) {
      const d = Math.hypot((p.x - x) * o.W, (p.y - y) * o.H) * o.kmPerPx
      if (d < bd) {
        bd = d
        best = p
      }
    }
    // до города рукой подать (≤ 2 часов пути) — ночуем в таверне
    return best && bd <= 2 * mph * KM_PER_MILE ? best : null
  }
  for (const leg of legs) {
    if (!leg) continue
    let inFord = false
    for (let i = 1; i < leg.pts.length; i++) {
      const km = Math.hypot((leg.pts[i][0] - leg.pts[i - 1][0]) * o.W, (leg.pts[i][1] - leg.pts[i - 1][1]) * o.H) * o.kmPerPx
      const t = leg.terr[i - 1]
      seen.add(t)
      out.km += km
      out.byTerrain[t] = (out.byTerrain[t] ?? 0) + km
      let h = (km / KM_PER_MILE / mph) * (DIFFICULT.has(t) ? 2 : 1)
      if (leg.ford[i - 1] && !inFord) {
        out.fords++
        h += 1
      }
      inFord = leg.ford[i - 1]
      if (t === 'desert') desertHours += h
      // ночёвка там, где кончился дневной переход (на отрезке их может быть несколько)
      const total = h
      let used = 0
      while (h > 0 && dayHours + h >= hoursPerDay) {
        const step = hoursPerDay - dayHours
        used += step
        const part = total ? used / total : 1
        const x = leg.pts[i - 1][0] + (leg.pts[i][0] - leg.pts[i - 1][0]) * part
        const y = leg.pts[i - 1][1] + (leg.pts[i][1] - leg.pts[i - 1][1]) * part
        spend(t, step, total ? (km * step) / total : 0, x, y)
        out.dayLegs.push(today)
        today = { day: today.day + 1, km: 0, hours: {}, x, y }
        h -= step
        out.hours += step
        dayHours = 0
        const town = o.mode === 'ship' ? null : near(x, y)
        out.nights.push({
          x,
          y,
          day: out.nights.length + 1,
          where: o.mode === 'ship' ? 'на борту' : town ? `в «${town.name}»` : `лагерь: ${TERRAIN_LABEL[t]}`,
          town: !!town,
        })
      }
      if (h > 0) spend(t, h, total ? (km * h) / total : km, leg.pts[i][0], leg.pts[i][1])
      dayHours += h
      out.hours += h
    }
  }
  if (today.km > 0 || !out.dayLegs.length) out.dayLegs.push(today)
  out.miles = out.km / KM_PER_MILE
  out.days = out.hours / hoursPerDay
  // последняя ночёвка ровно в пункте назначения — не ночёвка в пути
  if (out.nights.length && dayHours < 0.05) out.nights.pop()
  out.nav = [...seen]
    .filter((t) => NAV_DC[t] !== undefined && !(t === 'water' && o.mode !== 'ship'))
    .map((t) => ({ terrain: t, dc: NAV_DC[t]! }))
    .sort((a, b) => b.dc - a.dc)
  const days = Math.max(1, Math.ceil(out.days))
  out.water = Math.round(days + desertHours / hoursPerDay)
  return out
}

/** Слово при числе: plural(3, 'день', 'дня', 'дней') → «дня» */
export const plural = (n: number, one: string, few: string, many: string) =>
  n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many

/** «2 дня 5 ч», «7 ч» */
export function fmtDuration(hours: number, hoursPerDay: number): string {
  const d = Math.floor(hours / hoursPerDay + 1e-6)
  const h = Math.round(hours - d * hoursPerDay)
  const dw = (n: number) => plural(n, 'день', 'дня', 'дней')
  if (!d) return `${Math.max(1, h)} ч`
  return h ? `${d} ${dw(d)} ${h} ч` : `${d} ${dw(d)}`
}
