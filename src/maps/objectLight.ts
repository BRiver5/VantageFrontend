/**
 * Свет объектов: факел, лампа, свеча светят сами — свет хранится в объекте (MapObject.light),
 * а для расчёта освещения превращается в обычный MapLight в центре объекта на его этаже.
 * Так же делает сервер (app/maps/lighting.py: object_lights).
 */
import type { BattleMap, MapLight, MapObject, ObjectLight } from './types'

/** id света объекта — по нему не найти запись в map.lights */
export const OBJECT_LIGHT_PREFIX = 'obj:'

export function objectLight(o: MapObject): MapLight | null {
  const s = o.light
  if (!s || o.hidden) return null
  return {
    id: OBJECT_LIGHT_PREFIX + o.id,
    x: o.x,
    y: o.y,
    elevation_ft: (o.base_ft ?? 0) + (s.elevation_ft ?? 5),
    bright_ft: s.bright_ft,
    dim_ft: s.dim_ft,
    color: s.color ?? null,
    angle: 360,
    rotation: 0,
    flicker: s.flicker,
    animation: s.animation ?? 'none',
    enabled: s.enabled,
    level_id: o.level_id ?? null,
  }
}

/** все источники карты: свои и светящиеся объекты */
export function allLights(m: Pick<BattleMap, 'lights' | 'objects'>): MapLight[] {
  let out: MapLight[] | null = null
  for (const o of m.objects) {
    const l = objectLight(o)
    if (l) (out ??= [...m.lights]).push(l)
  }
  return out ?? m.lights
}

const OFF = /незажж|потух|погас|сломан|unlit|broken|extinguish/
const FLAME_RU = ['факел', 'свеч', 'канделябр', 'жаровн', 'костер', 'костёр', 'кострищ', 'лампад', 'камин', 'очаг']
const STEADY_RU = ['ламп', 'фонар', 'светильник', 'люстр', 'бра']
const FLAME_EN = ['torch', 'candle', 'candelabra', 'candlestick', 'brazier', 'campfire', 'bonfire', 'fireplace', 'hearth']
const STEADY_EN = ['lamp', 'lantern', 'chandelier', 'sconce', 'lamppost']

/** 'flame' — пламя, 'steady' — ровный свет, null — по названию не светит */
export function lightKind(text: string): 'flame' | 'steady' | null {
  const t = text.toLowerCase()
  if (OFF.test(t)) return null
  const ws = t
    .replace(/[_/\-.]+/g, ' ')
    .split(/[^a-zа-яё0-9]+/)
    .filter(Boolean)
  // «бра» — только целым словом, иначе ловит «брат», «браслет»
  const ru = (stems: string[]) => ws.some((w) => stems.some((s) => (s === 'бра' ? w === s : w.startsWith(s))))
  const en = (list: string[]) => ws.some((w) => list.some((s) => w === s || w === `${s}s` || w === `${s}es`))
  if (ru(FLAME_RU) || en(FLAME_EN)) return 'flame'
  if (ru(STEADY_RU) || en(STEADY_EN)) return 'steady'
  return null
}

/** свет по умолчанию: яркий 5 фт, тусклый ещё 15; огонь дрожит */
export function defaultLight(flame: boolean): ObjectLight {
  return flame
    ? { enabled: true, bright_ft: 5, dim_ft: 15, color: '#ff9a48', flicker: true, animation: 'torch' }
    : { enabled: true, bright_ft: 5, dim_ft: 15, color: '#ffd88a', flicker: false, animation: 'none' }
}

/** свет для нового объекта по названию; null — не светит */
export function lightFor(o: Pick<MapObject, 'name' | 'biome_key'>): ObjectLight | null {
  const kind = lightKind(`${o.name} ${o.biome_key ?? ''}`)
  return kind ? defaultLight(kind === 'flame') : null
}
