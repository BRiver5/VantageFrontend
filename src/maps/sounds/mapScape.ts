/**
 * Что звучит на карте само: погода, вода, водопад, лес, огонь, кузница, таверна. Чистая функция — карта в список
 * источников; громкость у слушателя — scapeLevels. Ничего не хранится: убрали камин — пропал и звук.
 *
 * Звуки не двоятся: у каждого вида один голос, сколько бы камней костра или деревьев ни было, а из одной семьи
 * (огонь: очаг, костёр, факел; ветер: снег, пепел) слышен самый громкий вид.
 */
import { gridSize } from '../hex'
import { pxPerFt } from '../geometry'
import type { BattleMap, MapWall, Pt } from '../types'
import { interiorAt, innerPoint, pointInPolygon, roofed } from '../../scene/interiors'
import { heightAt, reliefField } from '../../scene/relief'
import { sceneWater, waterField } from '../../scene/water'
import { isWeatherOn } from '../weather'
import { falloff, mapDarkness, occlusion, wallsBetween } from './volume'

export type SoundFamily = 'rain' | 'wind' | 'water' | 'fall' | 'forest' | 'fire' | 'forge' | 'tavern'

export interface ScapeSource {
  id: string
  family: SoundFamily
  /** название звука в библиотеке */
  title: string
  volume: number
  /** где звучит; нет — везде (погода) */
  points?: Pt[]
  radius_ft?: number
  /** помещение, внутри которого звук слышен целиком */
  room?: Pt[]
  /** изредка поверх: названия коротких звуков */
  extras?: string[]
}

export interface MapScape {
  sources: ScapeSource[]
  /** таверны карты: внутри играет их музыка */
  taverns: { poly: Pt[]; at: Pt }[]
}

const word = (list: string) => new RegExp(`(^|[^a-zа-яё])(${list})($|[^a-zа-яё])`, 'i')
const HEARTH = word('камин[а-яё]*|очаг[а-яё]*|печь|печи|печка|fireplaces?|hearths?|oven|stove')
const CAMPFIRE = word('кост[её]р[а-яё]*|кострищ[а-яё]*|camp ?fires?|bonfires?|fire ?pits?')
const TORCH = word('факел[а-яё]*|жаровн[а-яё]*|torch(es)?|braziers?|sconces?')
const FORGE = word('горн|наковальн[а-яё]*|кузниц[а-яё]*|кузнечн[а-яё]*|forge|anvils?|furnaces?')
const FALL = word('водопад[а-яё]*|waterfalls?')
const FOUNTAIN = word('фонтан[а-яё]*|fountains?')
const BAR = word('барн[а-яё]+ стойк[а-яё]*|стойка бара|bar counters?|tavern bar')
export const TAVERN = word('таверн[а-яё]*|трактир[а-яё]*|корчм[а-яё]*|кабак[а-яё]*|tavern|inn|pub')
const TREE_KEY = /^objects\/trees?_/
const TREE = word('дерево|деревья|дуб|дубы|сосна|сосны|ель|ели|берёза|берёзы|trees?|oaks?|pines?')

/** деревьев меньше — ещё не лес */
const GROVE = 4
/** столько точек вида достаточно, чтобы понять, откуда звук */
const MAX_POINTS = 400

function thin(points: Pt[]): Pt[] {
  if (points.length <= MAX_POINTS) return points
  const step = points.length / MAX_POINTS
  return Array.from({ length: MAX_POINTS }, (_, i) => points[Math.floor(i * step)])
}

function weatherSources(m: BattleMap): ScapeSource[] {
  const w = m.weather
  if (!isWeatherOn(w)) return []
  const k = Math.min(1, w.intensity)
  if (w.kind === 'rain') return [{ id: 'rain', family: 'rain', title: k >= 0.55 ? 'Ливень' : 'Тихий дождь', volume: 0.35 + 0.45 * k }]
  if (w.kind === 'snow') return [{ id: 'wind', family: 'wind', title: 'Вой ветра 2', volume: 0.3 + 0.4 * k }]
  if (w.kind === 'ash') return [{ id: 'wind', family: 'wind', title: 'Ветер в пустыне 1', volume: 0.2 + 0.3 * k }]
  if (w.kind === 'leaves') return [{ id: 'wind', family: 'wind', title: 'Вой ветра 2', volume: 0.15 + 0.2 * k }]
  return []
}

function waterSources(m: BattleMap, night: boolean): ScapeSource[] {
  const water = sceneWater(m.scene?.water)
  if (!water) return []
  const cell = m.grid.cell_px
  const { w, h } = gridSize(m.grid)
  const f = waterField(water.strokes, w + m.grid.offset_x, h + m.grid.offset_y, Math.max(8, cell / 2))
  const relief = m.scene?.relief?.strokes?.length ? reliefField(m.scene.relief.strokes, w + m.grid.offset_x, h + m.grid.offset_y, f.texel) : null
  const wet: Pt[] = []
  const falls: Pt[] = []
  for (let y = 0; y < f.gh; y++)
    for (let x = 0; x < f.gw; x++) {
      if (f.sd[y * f.gw + x] <= 0) continue
      const p = { x: (x + 0.5) * f.texel, y: (y + 0.5) * f.texel }
      wet.push(p)
      if (!relief) continue
      const here = heightAt(relief, p)
      const drop = (dx: number, dy: number) =>
        x + dx < f.gw &&
        y + dy < f.gh &&
        f.sd[(y + dy) * f.gw + x + dx] > 0 &&
        Math.abs(heightAt(relief, { x: p.x + dx * f.texel, y: p.y + dy * f.texel }) - here) >= 5
      if (drop(1, 0) || drop(0, 1)) falls.push(p)
    }
  if (!wet.length) return []
  const kinds = {
    river: { title: 'Ручей 1', volume: 0.6, radius: 45 },
    lake: night ? { title: 'Озеро ночью 1', volume: 0.4, radius: 40 } : { title: 'Ручей 2', volume: 0.35, radius: 35 },
    sea: { title: 'Морской прибой', volume: 0.65, radius: 90 },
    swamp: { title: 'Болото 1', volume: 0.5, radius: 50 },
  }
  const k = kinds[water.style ?? 'lake'] ?? kinds.lake
  const out: ScapeSource[] = [{ id: 'water', family: 'water', title: k.title, volume: k.volume, points: thin(wet), radius_ft: k.radius }]
  if (falls.length) out.push({ id: 'fall', family: 'fall', title: 'Водопад 1', volume: 0.75, points: thin(falls), radius_ft: 80 })
  return out
}

function objectSources(m: BattleMap, night: boolean): ScapeSource[] {
  const at: Record<'hearth' | 'campfire' | 'torch' | 'forge' | 'fall' | 'fountain' | 'tree', Pt[]> = {
    hearth: [],
    campfire: [],
    torch: [],
    forge: [],
    fall: [],
    fountain: [],
    tree: [],
  }
  for (const o of m.objects) {
    if (o.hidden) continue
    const p = { x: o.x, y: o.y }
    const name = o.name ?? ''
    if (TREE_KEY.test(o.biome_key ?? '') || TREE.test(name)) at.tree.push(p)
    else if (FALL.test(name)) at.fall.push(p)
    else if (FOUNTAIN.test(name)) at.fountain.push(p)
    // погашенный огонь молчит
    else if (o.light && !o.light.enabled) continue
    else if (HEARTH.test(name)) at.hearth.push(p)
    else if (CAMPFIRE.test(name)) at.campfire.push(p)
    else if (TORCH.test(name)) at.torch.push(p)
    else if (FORGE.test(name)) at.forge.push(p)
  }
  const out: ScapeSource[] = []
  const add = (points: Pt[], s: Omit<ScapeSource, 'points'>) => points.length && out.push({ ...s, points: thin(points) })
  add(at.hearth, { id: 'hearth', family: 'fire', title: 'Огонь в очаге', volume: 0.6, radius_ft: 35 })
  add(at.campfire, { id: 'campfire', family: 'fire', title: 'Костёр', volume: 0.65, radius_ft: 40 })
  add(at.torch, { id: 'torch', family: 'fire', title: 'Факел 1', volume: 0.3, radius_ft: 15 })
  add(at.forge, { id: 'forge', family: 'forge', title: 'Кузница 1', volume: 0.55, radius_ft: 45 })
  add(at.fall, { id: 'fall-object', family: 'fall', title: 'Водопад 1', volume: 0.75, radius_ft: 80 })
  add(at.fountain, { id: 'fountain', family: 'water', title: 'Ручей 1', volume: 0.5, radius_ft: 30 })
  if (at.tree.length >= GROVE)
    add(at.tree, {
      id: 'forest',
      family: 'forest',
      title: night ? 'Сверчки ночью' : 'Лес днём',
      volume: 0.25 + 0.35 * Math.min(1, at.tree.length / 16),
      radius_ft: 50,
      extras: night ? ['Вой волка', 'Уханье совы', 'Сова 1'] : ['Карканье вороны', 'Ворон 1', 'Хлопанье крыльев 1'],
    })
  return out
}

export function mapScape(m: BattleMap, night = mapDarkness(m.ambient?.level) >= 0.5): MapScape {
  const rooms = (m.scene?.interiors ?? []).filter((r) => r.points.length >= 3)
  const bars = m.objects.filter((o) => !o.hidden && BAR.test(o.name ?? ''))
  const taverns: MapScape['taverns'] = []
  for (const r of rooms) {
    if (!TAVERN.test(r.name ?? '') && !bars.some((b) => pointInPolygon(b, r.points))) continue
    const at = innerPoint(r.points)
    if (at) taverns.push({ poly: r.points, at })
  }
  return {
    taverns,
    sources: [
      ...weatherSources(m),
      ...waterSources(m, night),
      ...objectSources(m, night),
      ...taverns.map((t, i): ScapeSource => ({
        id: `tavern-${i}`,
        family: 'tavern',
        title: 'Гул таверны',
        volume: 0.45,
        points: [t.at],
        radius_ft: 30,
        room: t.poly,
        extras: ['Звон кружек', 'Смех в зале'],
      })),
    ],
  }
}

/** Слушатель: точка и — у мастера, который смотрит на карту сверху, — радиус видимого, px */
export interface Ear {
  at: Pt
  view?: number
}

/** погода под крышей */
const UNDER_ROOF = 0.3
const NEAREST = 5

/** Громкость источника у слушателя, 0…1 */
export function scapeVolume(s: ScapeSource, ear: Ear, map: Pick<BattleMap, 'walls' | 'grid' | 'scene'>): number {
  const inside = interiorAt(map.scene, ear.at)
  const roof = !!inside && roofed(inside)
  if (!s.points) return s.volume * (roof ? UNDER_ROOF : 1)
  if (s.room && pointInPolygon(ear.at, s.room)) return s.volume
  const ppf = pxPerFt(map.grid) || 1
  const near = s.points
    .map((p) => ({ p, d: Math.hypot(p.x - ear.at.x, p.y - ear.at.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, NEAREST)
  const reach = (s.radius_ft ?? 30) * ppf
  // сверху слышно то, что на экране: у середины громче, за краем стихает
  if (ear.view) return s.volume * falloff(near[0].d, Math.max(reach, ear.view * 1.2), true)
  let best = 0
  for (const { p, d } of near) best = Math.max(best, falloff(d, reach, true) * occlusion(wallsBetween(map.walls as MapWall[], ear.at, p)))
  return s.volume * best
}

const FAMILY_NAMES: [SoundFamily, RegExp][] = [
  ['rain', /дожд|ливень|ливн|гроз|rain/i],
  ['wind', /ветер|ветр|метель|вьюг|буря|wind|blizzard/i],
  ['fall', /водопад|waterfall/i],
  ['water', /ручей|ручь|рек[аи]|прибой|озеро|болото|river|stream|surf/i],
  ['forest', /лес|сверчк|джунгл|forest|cricket/i],
  ['fire', /огонь|кост[её]р|камин|очаг|факел|fire|torch/i],
  ['forge', /кузниц|forge/i],
  ['tavern', /таверн|трактир|tavern/i],
]

/** семьи, которые уже звучат из другого места: атмосфера комнаты, звуки, расставленные руками */
export function familiesOf(names: readonly string[]): Set<SoundFamily> {
  return new Set(FAMILY_NAMES.filter(([, re]) => names.some((n) => re.test(n))).map(([f]) => f))
}

/** Что слышно: по одному голосу на семью — самый громкий */
export function scapeLevels(
  scape: MapScape,
  ear: Ear | null,
  map: BattleMap,
  busy: ReadonlySet<SoundFamily>,
): Map<SoundFamily, { source: ScapeSource; volume: number }> {
  const out = new Map<SoundFamily, { source: ScapeSource; volume: number }>()
  if (!ear) return out
  for (const source of scape.sources) {
    if (busy.has(source.family)) continue
    const volume = scapeVolume(source, ear, map)
    if (volume > 0.01 && volume > (out.get(source.family)?.volume ?? 0)) out.set(source.family, { source, volume })
  }
  return out
}

/** Таверна, музыку которой слышит этот слушатель: он внутри или (мастер) она посреди экрана */
export function tavernVolume(scape: MapScape, ear: Ear | null): number {
  if (!ear) return 0
  let best = 0
  for (const t of scape.taverns) {
    if (pointInPolygon(ear.at, t.poly)) return 1
    if (ear.view) best = Math.max(best, falloff(Math.hypot(t.at.x - ear.at.x, t.at.y - ear.at.y), ear.view * 1.2, true))
  }
  return best
}
