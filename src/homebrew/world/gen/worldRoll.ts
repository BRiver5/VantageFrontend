/**
 * Мир от сида (часть E1 плана): один номер броска задаёт форму суши, положение на планете,
 * тепло и влагу, число королевств и стиль названий. Каждая часть — от своего производного сида,
 * поэтому запертая часть (замок) не сдвигает остальные: листаешь миры, оставив, например, форму.
 * Тот же бросок и те же замки → тот же мир.
 */
import type { WorldRollPart } from '../../../api/homebrewTypes'
import { latitudeRange, latWord } from '../map/climate'
import { PRESET_LABEL, type Preset } from '../map/masks'
import { rng } from '../map/noise'
import { SETTLE_CULTURE_OPTIONS } from '../map/placeNames'
import { genrePreset } from '../map/preview'
import { subSeed } from './seed'

export interface WorldRoll {
  roll: number
  preset: Preset
  /** сид формы суши (map.seed) */
  terrain: number
  /** положение на планете: доля пути полюс—полюс и широта середины (−1…1) */
  share: number
  center: number
  temperature: number
  humidity: number
  /** королевств при «Заселить» */
  realms: number
  /** генератор названий городов; пусто — по жанру */
  culture: string
}

export const ROLL_PARTS: WorldRollPart[] = ['shape', 'place', 'warmth', 'peoples']
export const ROLL_PART_LABEL: Record<WorldRollPart, string> = {
  shape: 'Форма суши',
  place: 'Где на планете',
  warmth: 'Тепло и влага',
  peoples: 'Королевства и названия',
}

const PRESETS = Object.keys(PRESET_LABEL) as Preset[]
const step = (v: number, s = 0.05) => Math.round(v / s) * s
const fix = (v: number) => Math.round(v * 100) / 100

function part(roll: number, p: WorldRollPart, genre: string | null | undefined): Partial<WorldRoll> {
  const r = rng(subSeed(roll, 'roll', p))
  if (p === 'shape') {
    // форма к жанру выпадает вдвое чаще
    const fit = genrePreset(genre)
    const bag = [fit, ...PRESETS]
    return { preset: bag[Math.floor(r() * bag.length)], terrain: (subSeed(roll, 'terrain') % 999_983) + 1 }
  }
  if (p === 'place') {
    if (r() < 0.2) return { share: 1, center: 0 }
    const share = fix(step(0.2 + 0.4 * r()))
    // середина — так, чтобы карта помещалась между полюсами
    const mag = (0.1 + 0.9 * r()) * (1 - share)
    return { share, center: fix(step(r() < 0.7 ? mag : -mag)) }
  }
  if (p === 'warmth') {
    // чаще умеренно, крайности — реже
    return { temperature: fix(step((r() + r() - 1) * 0.7)), humidity: fix(step((r() + r() - 1) * 0.7)) }
  }
  // чаще — по жанру или набор культур (у народов разные), реже — одна культура на всех
  const sets = SETTLE_CULTURE_OPTIONS.map((c) => c.id).filter((id) => id.startsWith('set:'))
  const single = SETTLE_CULTURE_OPTIONS.map((c) => c.id).filter((id) => id && !id.startsWith('set:'))
  const realms = 2 + Math.floor(r() * 6)
  const t = r()
  const culture = t < 0.35 ? '' : t < 0.75 ? sets[Math.floor(r() * sets.length)] : single[Math.floor(r() * single.length)]
  return { realms, culture }
}

/** Мир броска roll: запертые части — из prev (если он есть), остальные — от сида */
export function rollWorld(roll: number, locks: ReadonlySet<WorldRollPart>, prev: WorldRoll | null, genre?: string | null): WorldRoll {
  const out = { roll } as WorldRoll
  for (const p of ROLL_PARTS) Object.assign(out, locks.has(p) && prev ? pick(prev, p) : part(roll, p, genre))
  return out
}

function pick(w: WorldRoll, p: WorldRollPart): Partial<WorldRoll> {
  if (p === 'shape') return { preset: w.preset, terrain: w.terrain }
  if (p === 'place') return { share: w.share, center: w.center }
  if (p === 'warmth') return { temperature: w.temperature, humidity: w.humidity }
  return { realms: w.realms, culture: w.culture }
}

/** Новый номер броска: случайный, 1…2³¹−1 */
export const newRoll = () => Math.floor(Math.random() * 0x7ffffffe) + 1

const word = (v: number, lo: string, mid: string, hi: string) => (v < -0.33 ? lo : v > 0.33 ? hi : mid)

/** Короткие подписи частей для панели броска */
export function rollText(w: WorldRoll): Record<WorldRollPart, string> {
  const [top, bottom] = latitudeRange({ latitude: 'globe', share: w.share, center: w.center })
  const culture = w.culture ? SETTLE_CULTURE_OPTIONS.find((c) => c.id === w.culture)?.label.split(':')[0] : null
  return {
    shape: PRESET_LABEL[w.preset],
    place: w.share >= 1 ? 'весь мир, от полюса до полюса' : `от ${top === 0 ? 'экватора' : latWord(top)} до ${bottom === 0 ? 'экватора' : latWord(bottom)}`,
    warmth: `${word(w.temperature, 'холодный', 'умеренный', 'жаркий')}, ${word(w.humidity, 'сухой', 'обычный', 'влажный')}`,
    peoples: `${w.realms} ${w.realms < 5 ? 'королевства' : 'королевств'} · ${culture ?? 'названия по жанру'}`,
  }
}
