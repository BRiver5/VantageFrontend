/**
 * Названия для карты из генераторов имён (сервер /api/namegen): у каждого королевства своя «фонетика»
 * городов по жанру мира (северные земли — -вик и -хольм, пески — -абад), у гор, морей и лесов —
 * свои генераторы. Без сети — простые запасные названия, чтобы заселение всё равно сработало.
 */
import { generateNames } from '../../../api/namegen'
import type { MapLabelStyle, MapPinIcon } from '../../../api'
import type { LabelWhat, PlaceKind } from './settle'

/** Культуры городов по жанру мира: столица k-го королевства берёт k-ю (по кругу) */
const CULTURES: Record<string, string[]> = {
  classic: ['settlements-germanic', 'settlements-celtic', 'settlements-fantasy'],
  dark: ['settlements-slavic', 'settlements-germanic'],
  sea: ['settlements-mediterranean', 'settlements-celtic', 'settlements-nordic'],
  desert: ['settlements-eastern', 'settlements-mediterranean'],
  north: ['settlements-nordic', 'settlements-slavic'],
  magitech: ['settlements-germanic', 'settlements-fantasy'],
  highmagic: ['settlements-elf-markov', 'settlements-fantasy'],
  war: ['settlements-germanic', 'settlements-slavic', 'settlements-eastern'],
}
const DEFAULT_CULTURES = ['settlements-fantasy', 'settlements-germanic', 'settlements-slavic']

export const culturesFor = (genre: string | null | undefined) => CULTURES[genre ?? ''] ?? DEFAULT_CULTURES

/** «В каком духе» заселять: пусто — по жанру мира, у королевств разная фонетика */
export const CULTURE_OPTIONS: { id: string; label: string }[] = [
  { id: '', label: 'По жанру мира — у королевств разный' },
  { id: 'settlements-germanic', label: 'Германский: -бах, -штадт' },
  { id: 'settlements-celtic', label: 'Кельтский: Кил-, Пен-' },
  { id: 'settlements-slavic', label: 'Славянский: -ец, -но' },
  { id: 'settlements-nordic', label: 'Северный: -вик, -хольм' },
  { id: 'settlements-mediterranean', label: 'Южный, средиземноморский' },
  { id: 'settlements-eastern', label: 'Восточный: -абад, -зад' },
  { id: 'settlements-far-east', label: 'Дальневосточный' },
  { id: 'settlements-steppe', label: 'Степной' },
  { id: 'settlements-elf', label: 'Эльфийский' },
  { id: 'settlements-dwarf', label: 'Дварфийский' },
  { id: 'settlements-orc', label: 'Орочий' },
  { id: 'settlements-fantasy', label: 'Просто фэнтези' },
]

/** Генератор для места: города — по культуре королевства (или выбранной), остальное — своё */
export function placeGenerator(kind: PlaceKind, realm: number, genre: string | null | undefined, culture?: string | null): string {
  if (kind === 'castle') return 'settlements-fortress'
  if (kind === 'ruin') return 'settlements-ruins'
  if (culture) return culture
  const c = culturesFor(genre)
  return c[(realm < 0 ? 0 : realm) % c.length]
}

export const LABEL_GENERATOR: Record<LabelWhat, string> = {
  range: 'geography-range',
  sea: 'geography-sea',
  lake: 'geography-lake',
  forest: 'geography-forest',
  desert: 'geography-desert',
  swamp: 'geography-swamp',
  kingdom: 'geography-kingdom',
}

export const LABEL_STYLE: Record<LabelWhat, MapLabelStyle> = {
  range: 'mountains',
  sea: 'sea',
  lake: 'sea',
  forest: 'forest',
  desert: 'region',
  swamp: 'region',
  kingdom: 'realm',
}

export const PLACE_ICON: Record<PlaceKind, MapPinIcon> = {
  capital: 'capital',
  city: 'city',
  town: 'town',
  port: 'port',
  castle: 'castle',
  ruin: 'ruin',
}

/** Генератор для «Предложить название» у метки и подписи */
export function pinGenerator(icon: MapPinIcon, genre: string | null | undefined): string {
  switch (icon) {
    case 'capital':
      return 'settlements-capital'
    case 'port':
      return 'settlements-port'
    case 'castle':
      return 'settlements-fortress'
    case 'ruin':
      return 'settlements-ruins'
    case 'dungeon':
      return 'geography-dungeon'
    case 'temple':
      return 'settlements-holy-city'
    case 'camp':
      return 'settlements-camp'
    case 'poi':
      return 'settlements-descriptive'
    default:
      return culturesFor(genre)[0]
  }
}

export function labelGenerator(style: MapLabelStyle): string {
  switch (style) {
    case 'realm':
      return 'geography-kingdom'
    case 'region':
      return 'geography-region'
    case 'sea':
      return 'geography-sea'
    case 'mountains':
      return 'geography-range'
    case 'forest':
      return 'geography-forest'
    default:
      return 'settlements-city'
  }
}

const FALLBACK: Record<string, string> = {
  'geography-range': 'Горы',
  'geography-sea': 'Море',
  'geography-lake': 'Озеро',
  'geography-forest': 'Лес',
  'geography-desert': 'Пустыня',
  'geography-swamp': 'Топи',
  'geography-kingdom': 'Королевство',
  'settlements-fortress': 'Крепость',
  'settlements-ruins': 'Руины',
}
const SYL = ['ар', 'бел', 'вар', 'гор', 'дан', 'ел', 'зор', 'кам', 'лин', 'мор', 'нар', 'ост', 'рад', 'сел', 'тар', 'ул', 'хол', 'вен', 'дол', 'мир']
function fallbackName(gen: string, k: number): string {
  if (FALLBACK[gen]) return k ? `${FALLBACK[gen]} ${k + 1}` : FALLBACK[gen]
  const a = SYL[(k * 7 + 3) % SYL.length]
  const b = SYL[(k * 13 + 5) % SYL.length]
  const s = a + b + (k % 3 === 0 ? 'ск' : k % 3 === 1 ? 'ов' : 'ин')
  return s[0].toUpperCase() + s.slice(1)
}

/**
 * Названия пачкой: { генератор: сколько } → { генератор: [названия] }. Один запрос на генератор;
 * повторов внутри одной пачки нет (у генератора просим с запасом).
 */
export async function nameBatch(need: Map<string, number>, seed: number): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>()
  await Promise.all(
    [...need].map(async ([gen, count]) => {
      let names: string[] = []
      try {
        const r = await generateNames(gen, { count: Math.min(50, count + 4), gender: 'any', family: false, seed: (seed + gen.length * 977) % 2 ** 31 })
        names = [...new Set(r.items.map((x) => x.text.trim()).filter(Boolean))]
      } catch {
        names = []
      }
      for (let k = names.length; k < count; k++) names.push(fallbackName(gen, k))
      out.set(gen, names)
    }),
  )
  return out
}

/** Одно название (кнопка «Предложить») */
export async function suggestName(gen: string, exclude: string[] = []): Promise<string> {
  const r = await generateNames(gen, { count: 1, gender: 'any', family: false, exclude: exclude.filter(Boolean).slice(0, 50) })
  const t = r.items[0]?.text?.trim()
  if (!t) throw new Error('Генератор не ответил')
  return t
}
