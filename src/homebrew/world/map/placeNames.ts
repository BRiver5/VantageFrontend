/**
 * Названия для карты из генераторов имён (сервер /api/namegen): у каждого королевства своя «фонетика»
 * городов по жанру мира (северные земли — -вик и -хольм, пески — -абад), у гор, морей и лесов —
 * свои генераторы. Без сети — простые запасные названия, чтобы заселение всё равно сработало.
 */
import { generateNames } from '../../../api/namegen'
import type { MapLabelStyle, MapPinIcon } from '../../../api'
import type { LabelWhat, PlaceKind } from './settle'
import { CULTURE_SETS, cultureFor, type RealmKind } from './cultures'

/**
 * Культуры городов по жанру мира. Королевство берёт подходящую своему народу (горцы — дварфийскую или
 * кельтскую, кочевники — степную…), если в наборе жанра такая есть; иначе — k-ю по кругу.
 */
const CULTURES: Record<string, string[]> = {
  classic: ['settlements-germanic', 'settlements-celtic', 'settlements-fantasy', 'settlements-nordic', 'settlements-slavic', 'settlements-dwarf'],
  dark: ['settlements-slavic', 'settlements-germanic', 'settlements-orc', 'settlements-nordic'],
  sea: ['settlements-mediterranean', 'settlements-antique', 'settlements-celtic', 'settlements-nordic', 'settlements-eastern'],
  desert: ['settlements-eastern', 'settlements-mediterranean', 'settlements-steppe'],
  north: ['settlements-nordic', 'settlements-slavic', 'settlements-dwarf'],
  magitech: ['settlements-germanic', 'settlements-fantasy', 'settlements-dwarf', 'settlements-mediterranean'],
  highmagic: ['settlements-elf-markov', 'settlements-fantasy', 'settlements-elf', 'settlements-dwarf', 'settlements-halfling'],
  war: ['settlements-germanic', 'settlements-slavic', 'settlements-eastern', 'settlements-steppe', 'settlements-orc'],
}
const DEFAULT_CULTURES = ['settlements-fantasy', 'settlements-germanic', 'settlements-slavic', 'settlements-nordic', 'settlements-steppe']

export const culturesFor = (genre: string | null | undefined) => CULTURES[genre ?? ''] ?? DEFAULT_CULTURES

/** «В каком духе» заселять: пусто — по жанру мира, у королевств разная фонетика */
export const CULTURE_OPTIONS: { id: string; label: string }[] = [
  { id: '', label: 'По жанру мира — у королевств разный' },
  { id: 'settlements-germanic', label: 'Германский: -бах, -штадт' },
  { id: 'settlements-celtic', label: 'Кельтский: Кил-, Пен-' },
  { id: 'settlements-slavic', label: 'Славянский: -ец, -но' },
  { id: 'settlements-nordic', label: 'Северный: -вик, -хольм' },
  { id: 'settlements-mediterranean', label: 'Южный, средиземноморский' },
  { id: 'settlements-antique', label: 'Античный: -полис, -ум' },
  { id: 'settlements-eastern', label: 'Восточный: -абад, -зад' },
  { id: 'settlements-far-east', label: 'Дальневосточный' },
  { id: 'settlements-steppe', label: 'Степной' },
  { id: 'settlements-elf', label: 'Эльфийский' },
  { id: 'settlements-dwarf', label: 'Дварфийский' },
  { id: 'settlements-orc', label: 'Орочий' },
  { id: 'settlements-fantasy', label: 'Просто фэнтези' },
]

/** «В каком духе» заселять: по жанру, набор культур («set:…») или одна культура */
export const SETTLE_CULTURE_OPTIONS: { id: string; label: string }[] = [
  CULTURE_OPTIONS[0],
  ...Object.entries(CULTURE_SETS).map(([id, s]) => ({ id: `set:${id}`, label: `${s.label}: народ берёт подходящую культуру` })),
  ...CULTURE_OPTIONS.slice(1),
]

/**
 * Генератор для места: города — по культуре королевства. culture — одна культура на всех, набор
 * («set:european») или пусто (набор жанра); из набора — подходящая типу народа (people).
 */
export function placeGenerator(kind: PlaceKind, realm: number, genre: string | null | undefined, culture?: string | null, people?: RealmKind | null): string {
  if (kind === 'castle') return 'settlements-fortress'
  if (kind === 'ruin') return 'settlements-ruins'
  if (culture && !culture.startsWith('set:')) return culture
  const pool = (culture && CULTURE_SETS[culture.slice(4)]?.cultures) || culturesFor(genre)
  return cultureFor(pool, realm < 0 ? null : people, realm)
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

/** Ключ сравнения названий: без регистра, ё = е, без лишних пробелов */
export const nameKey = (t: string) => t.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ')

/** Все названия, что уже стоят на карте: метки и подписи */
export function namesOnMap(v: { pins: { label: string }[]; labels: { text: string }[] }): string[] {
  return [...v.pins.map((p) => p.label), ...v.labels.map((l) => l.text)].map((t) => t.trim()).filter(Boolean)
}

/** Сервер принимает до 50 исключений — отдаём последние (недавние ближе всего к делу), остальное отсеиваем здесь */
const serverExclude = (taken: string[]) => taken.slice(-50)

/**
 * Названия пачкой: { генератор: сколько } → { генератор: [названия] }. Один запрос на генератор;
 * повторов нет ни внутри пачки, ни с тем, что уже на карте (taken), ни между генераторами.
 */
/** Ключ генератора со смыслом места: «settlements-germanic~ford» (nameBatch передаёт смысл серверу) */
export const withMeaning = (gen: string, meaning: string) => `${gen}~${meaning}`
const splitMeaning = (key: string): [string, string | undefined] => {
  const [gen, meaning] = key.split('~')
  return [gen, meaning]
}

export async function nameBatch(need: Map<string, number>, seed: number, taken: string[] = []): Promise<Map<string, string[]>> {
  const used = new Set(taken.map(nameKey))
  const got = new Map<string, string[]>()
  await Promise.all(
    [...need].map(async ([gen, count]) => {
      try {
        const [id, meaning] = splitMeaning(gen)
        const r = await generateNames(id, {
          ...(meaning ? { meaning } : {}),
          count: Math.min(50, count + 6),
          gender: 'any',
          family: false,
          seed: (seed + gen.length * 977) % 2 ** 31,
          exclude: serverExclude(taken),
        })
        got.set(
          gen,
          r.items.map((x) => x.text.trim()),
        )
      } catch {
        got.set(gen, [])
      }
    }),
  )
  // разбор по порядку пачки: одинаковое имя от двух генераторов достаётся первому
  const out = new Map<string, string[]>()
  for (const [gen, count] of need) {
    const names: string[] = []
    for (const t of got.get(gen) ?? []) {
      if (names.length >= count) break
      const k = nameKey(t)
      if (!t || used.has(k)) continue
      used.add(k)
      names.push(t)
    }
    for (let k = 0; names.length < count; k++) {
      const t = fallbackName(splitMeaning(gen)[0], k)
      if (used.has(nameKey(t))) continue
      used.add(nameKey(t))
      names.push(t)
    }
    out.set(gen, names)
  }
  return out
}

/** Одно название (кнопка «Предложить», новая метка, новое озеро) — не из тех, что уже есть (taken) */
export async function suggestName(gen: string, taken: string[] = []): Promise<string> {
  const used = new Set(taken.map(nameKey))
  const r = await generateNames(gen, { count: 6, gender: 'any', family: false, exclude: serverExclude(taken.filter(Boolean)) })
  const t = r.items.map((x) => x.text.trim()).find((x) => x && !used.has(nameKey(x)))
  if (!t) throw new Error('Генератор не ответил')
  return t
}
