/**
 * Солнце по времени суток: куда и насколько длинно падают тени, какого цвета дневной свет.
 *
 * Время — из календаря комнаты (общее для всех). Солнце встаёт на востоке (справа на карте),
 * в полдень на юге, садится на западе: тени утром смотрят влево, в полдень вверх и коротки,
 * вечером — вправо и длинные. Вокруг рассвета и заката тени тают, ночью — короткие лунные.
 * Свет утром и вечером тёплый, ночью холодный и тусклый. Темноту карты по времени
 * считает сервер (link_darkness) — здесь та же формула, для предпросмотра.
 */
import type { BattleMap } from '../maps/types'
import type { SceneWorld } from './types'

export const DAY = 24 * 60

/** Темнота по времени суток — как darkness_at сервера (app/rooms/calendar.py). */
export function darknessAt(minute: number, dawn = 360, dusk = 1080, twilight = 60, night = 1, day = 0): number {
  const m = ((minute % DAY) + DAY) % DAY
  const half = Math.max(0, twilight) / 2
  const ramp = (center: number, start: number, end: number): number | null => {
    const delta = ((((m - center + DAY / 2) % DAY) + DAY) % DAY) - DAY / 2
    if (half === 0 || Math.abs(delta) >= half) return null
    return start + (end - start) * ((delta + half) / (2 * half))
  }
  for (const [c, s, e] of [
    [dawn, night, day],
    [dusk, day, night],
  ] as const) {
    const v = ramp(c, s, e)
    if (v !== null) return Math.round(v * 1e4) / 1e4
  }
  const inDay = dawn <= dusk ? dawn <= m && m < dusk : !(dusk <= m && m < dawn)
  return inDay ? day : night
}

export interface Sun {
  /** высота светила 0..1 (1 — полдень) */
  height: number
  /** 0 — день, 1 — ночь, между — сумерки */
  night: number
  shadow_angle: number
  shadow_length: number
  light_color: string
  light_intensity: number
}

type RGB = [number, number, number]
const NOON: RGB = [255, 255, 255]
const GOLD: RGB = [255, 196, 140]
const LOW: RGB = [255, 150, 110]
const MOON: RGB = [150, 170, 220]
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const mix = (a: RGB, b: RGB, k: number): RGB => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as RGB
const hex = (c: RGB) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')

/** Доля пути светила по небу: 0 — восход, 1 — заход; за пределами — другое светило. */
const arc = (m: number, from: number, to: number) => {
  const len = (((to - from) % DAY) + DAY) % DAY || DAY
  return ((((m - from) % DAY) + DAY) % DAY) / len
}

export function sunAt(minute: number, dawn = 360, dusk = 1080): Sun {
  const m = ((minute % DAY) + DAY) % DAY
  // сумерки шире, чем у темноты: свет теплеет заранее
  const night = darknessAt(m, dawn, dusk, 90)
  const td = arc(m, dawn, dusk)
  const tn = arc(m, dusk, dawn)
  const isDay = td <= 1
  const t = isDay ? td : tn
  const height = Math.sin(Math.PI * Math.min(1, Math.max(0, t)))
  // тени от светила: восток → запад, поворот через север (тень вверх в полдень)
  const shadow_angle = (180 + 180 * Math.min(1, Math.max(0, t))) % 360
  const dayLen = 0.35 + 1.5 * (1 - height) ** 2
  const nightLen = 0.3 + 0.4 * (1 - height)
  // у горизонта тени тают и меняют сторону незаметно
  const fade = smooth(0.0, 0.12, height)
  const shadow_length = (isDay ? dayLen : nightLen) * fade
  const dayColor = mix(mix(LOW, GOLD, smooth(0, 0.18, height)), NOON, smooth(0.15, 0.55, height))
  const color = isDay ? mix(dayColor, MOON, night) : mix(LOW, MOON, smooth(0.2, 0.8, night))
  const light_intensity = 1 - 0.55 * night
  return { height, night, shadow_angle, shadow_length, light_color: hex(color), light_intensity }
}

/** Мировой свет сцены в эту минуту: солнце поверх настроек сцены (их яркость и цвет — множители). */
export function worldAt(world: SceneWorld, minute: number, dawn?: number, dusk?: number): SceneWorld {
  const s = sunAt(minute, dawn, dusk)
  const base = /^#?([0-9a-f]{6})$/i.exec(world.light_color ?? '')
  const bn = base ? parseInt(base[1], 16) : 0xffffff
  const sc = /^#([0-9a-f]{6})$/i.exec(s.light_color)!
  const sn = parseInt(sc[1], 16)
  const ch = (n: number, sh: number) => (n >> sh) & 255
  const light: RGB = [16, 8, 0].map((sh) => (ch(bn, sh) * ch(sn, sh)) / 255) as RGB
  return {
    ...world,
    light_color: hex(light),
    light_intensity: world.light_intensity * s.light_intensity,
    shadow_angle: s.shadow_angle,
    shadow_length: world.shadow_length > 0 ? (s.shadow_length * world.shadow_length) / 0.5 : 0,
  }
}

export interface DayClock {
  minute: number
  dawn?: number
  dusk?: number
  twilight?: number
  night_darkness?: number
  link_darkness?: boolean
}

/**
 * Карта, как она выглядит в эту минуту: солнце в мировом свете сцены.
 * preview — время тянут в меню, сервер ещё не знает: темнота (если связана со временем) тоже по нему, сразу.
 */
export function mapAtTime<M extends Pick<BattleMap, 'scene' | 'ambient'>>(map: M, clock: DayClock | null, preview = false): M {
  if (!clock) return map
  const scene = map.scene ? { ...map.scene, world: worldAt(map.scene.world, clock.minute, clock.dawn, clock.dusk) } : map.scene
  const ambient =
    preview && clock.link_darkness
      ? { ...map.ambient, darkness: darknessAt(clock.minute, clock.dawn, clock.dusk, clock.twilight, clock.night_darkness ?? 1), darkness_started_at: null, darkness_duration_s: 0 }
      : map.ambient
  return { ...map, scene, ambient }
}
