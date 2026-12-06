/**
 * Погода сцены: дождь, снег, туман, пепел, искры, листья. Здесь — названия и правила
 * «идёт ли»; рисует шейдер (render/weatherGL.ts), без частиц на процессоре.
 */
import type { MapWeather, WeatherKind } from './types'

export const WEATHER: Record<Exclude<WeatherKind, 'none'>, { label: string }> = {
  rain: { label: 'Дождь' },
  snow: { label: 'Снег' },
  fog: { label: 'Туман' },
  ash: { label: 'Пепел' },
  embers: { label: 'Искры' },
  leaves: { label: 'Листья' },
}

export const WEATHER_KINDS: WeatherKind[] = ['none', 'rain', 'snow', 'fog', 'ash', 'embers', 'leaves']
export const weatherLabel = (k: WeatherKind) => (k === 'none' ? 'Ясно' : WEATHER[k].label)

export const NO_WEATHER: MapWeather = { kind: 'none', intensity: 0, wind_deg: 90, wind: 0 }

/** погода идёт: вид не «ясно» и сила больше нуля */
export const isWeatherOn = (w: MapWeather | null | undefined): w is MapWeather => !!w && w.kind !== 'none' && w.kind in WEATHER && w.intensity > 0
