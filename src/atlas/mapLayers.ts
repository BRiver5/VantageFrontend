/**
 * Ступени зума, вид меток и расстояния карты атласа.
 *
 * Ступень — на сколько уровней зума от общего плана (карта целиком в окне) слой
 * появляется на карте: столицы и государства видны сразу, сёла — только вблизи.
 * Считаем от общего плана, а не от абсолютного зума: карты разного размера
 * (Кринн 3000 px, Эксандрия 8192 px) тогда ведут себя одинаково.
 */
import type { AtlasLayer } from '../api/atlas'

/** Ступень по умолчанию для известных слоёв (у слоя в map.json может быть своя — tier) */
const TIER: Record<string, number> = {
  nations: 0, domains: 0, capitals: 0, portcapitals: 0, metropolis: 0,
  cities: 1, ports: 1, settlements: 1, castles: 1, fortresses: 1, temples: 1,
  regions: 1, waters: 1, islands: 1,
  towns: 1.5, forts: 1.5, ruins: 1.5, sites: 1.5, mistways: 1.5,
  villages: 2,
}

/** Слои, чьи подписи нарисованы на самой карте (государства, леса, моря): вместо булавки — русская подпись поверх */
const LABEL_LAYERS = new Set(['nations', 'domains', 'regions', 'waters', 'islands', 'mistways'])

export const tierOf = (l: Pick<AtlasLayer, 'id' | 'tier'>): number => l.tier ?? TIER[l.id] ?? 1
export const styleOf = (l: Pick<AtlasLayer, 'id' | 'style'>): 'pin' | 'label' => l.style ?? (LABEL_LAYERS.has(l.id) ? 'label' : 'pin')

/** С какой ступени у булавки постоянная подпись: у столиц — сразу, у остальных — ступенью позже, чем появилась сама */
export const labelLevel = (tier: number): number => (tier === 0 ? 0 : tier + 1)

/** Группы легенды */
const GROUPS: { id: string; name: string; layers: string[] }[] = [
  { id: 'lands', name: 'Земли', layers: ['nations', 'domains', 'regions', 'islands', 'waters', 'mistways'] },
  { id: 'settlements', name: 'Поселения', layers: ['capitals', 'portcapitals', 'metropolis', 'cities', 'ports', 'settlements', 'towns', 'villages'] },
  { id: 'forts', name: 'Твердыни и руины', layers: ['castles', 'fortresses', 'forts', 'ruins'] },
]
export function legendGroups<T extends AtlasLayer>(layers: T[]): { id: string; name: string; layers: T[] }[] {
  const used = new Set<string>()
  const out = GROUPS.map((g) => {
    // внутри группы — по ступени: что видно раньше, то и первым (sort стабилен)
    const ls = layers.filter((l) => g.layers.includes(l.id)).sort((a, b) => tierOf(a) - tierOf(b))
    ls.forEach((l) => used.add(l.id))
    return { id: g.id, name: g.name, layers: ls }
  })
  out.push({ id: 'places', name: 'Места', layers: layers.filter((l) => !used.has(l.id)) })
  return out.filter((g) => g.layers.length)
}

// ---------- расстояния ----------

export const METERS_PER_MILE = 1609.344
/** Обычный темп пешего путешествия D&D 5e — 24 мили в день */
export const MILES_PER_DAY = 24

export interface RoutePoint {
  /** пиксели исходной картинки */
  x: number
  y: number
  /** название метки, к которой точка примагнитилась */
  name?: string
}

export function routeMiles(points: RoutePoint[], metersPerPixel: number): number[] {
  const legs: number[] = []
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x
    const dy = points[i].y - points[i - 1].y
    legs.push((Math.hypot(dx, dy) * metersPerPixel) / METERS_PER_MILE)
  }
  return legs
}

const nf = (n: number, digits: number) =>
  n.toLocaleString('ru-RU', { maximumFractionDigits: digits, minimumFractionDigits: 0 })

/** «12,5 мили» / «240 миль»: до 10 — с десятыми */
export function fmtMiles(miles: number): string {
  const v = miles < 10 ? Math.round(miles * 10) / 10 : Math.round(miles)
  return `${nf(v, 1)} ${plural(v, 'миля', 'мили', 'миль')}`
}
export function fmtKm(miles: number): string {
  const km = (miles * METERS_PER_MILE) / 1000
  return `${nf(km < 10 ? Math.round(km * 10) / 10 : Math.round(km), 1)} км`
}
export function fmtDays(miles: number): string {
  const d = miles / MILES_PER_DAY
  if (d < 1) return `${nf(Math.max(1, Math.round(d * 8)), 0)} ч пути`
  const v = d < 10 ? Math.round(d * 2) / 2 : Math.round(d)
  return `${nf(v, 1)} ${Number.isInteger(v) ? plural(v, 'день', 'дня', 'дней') : 'дня'} пути`
}

export function plural(n: number, one: string, few: string, many: string): string {
  if (!Number.isInteger(n)) return few
  const a = Math.abs(n) % 100
  const b = a % 10
  if (a > 10 && a < 20) return many
  if (b === 1) return one
  if (b >= 2 && b <= 4) return few
  return many
}

/** Линейка масштаба: круглое число миль, которому соответствует не больше maxPx экранных пикселей */
export function scaleBar(metersPerScreenPx: number, maxPx = 110): { miles: number; px: number } {
  const maxMiles = (maxPx * metersPerScreenPx) / METERS_PER_MILE
  const pow = 10 ** Math.floor(Math.log10(maxMiles))
  const step = [5, 2, 1].map((k) => k * pow).find((v) => v <= maxMiles) ?? pow
  return { miles: step, px: (step * METERS_PER_MILE) / metersPerScreenPx }
}
