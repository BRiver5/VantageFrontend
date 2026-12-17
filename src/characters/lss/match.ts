/** Импорт из Long Story Short: сопоставление героя с каталогом нечётким поиском сервера. */
import { request } from '../../api'
import type { LssHero } from './parse'

export interface Candidate {
  id: string
  title: string
  /** где совпало: название, синоним или только описание */
  match: string
  score: number
  sure: boolean
}

interface SearchHit {
  id: string
  title: string
  alias?: string | null
  search?: { match?: string; score?: number }
  match?: string
  score?: number
}

/** Основы слов (первые 4–5 букв): «дротиков» → «дрот», чтобы падеж не мешал */
const stems = (s: string) =>
  s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .split(/[^\p{L}]+/u)
    .filter((w) => w.length >= 3 && !['для', 'или'].includes(w))
    .map((w) => w.slice(0, Math.min(5, Math.max(3, w.length - 2))))
/** Название каталога покрывает все слова из LSS */
const covers = (query: string, title: string) => {
  const t = title.toLowerCase().replace(/ё/g, 'е')
  const ws = stems(query)
  return ws.length > 0 && ws.every((w) => t.includes(w))
}

/** Старые и народные названия → как в нашем каталоге */
const SYNONYMS: Record<string, string> = {
  служитель: 'Прислужник',
  послушник: 'Прислужник',
  'народный герой': 'Народный герой',
  беспризорник: 'Беспризорник',
  отшельник: 'Отшельник',
  'набор искателя приключений': 'Набор путешественника',
}

/**
 * Нечёткий поиск раздела; уверенно — совпадение по названию или синониму.
 * strict — для предметов: ещё и все слова из LSS должны быть в названии.
 * loose — запасные запросы (первое слово): их результат только «похоже».
 */
async function find(
  section: string,
  queries: (string | null | undefined)[],
  extra = '',
  opts: { strict?: boolean; loose?: number } = {},
): Promise<Candidate[]> {
  const seen = new Map<string, Candidate>()
  const original = queries.find((q) => q?.trim())?.trim() ?? ''
  const syn = SYNONYMS[original.toLowerCase()]
  const list = syn ? [syn, ...queries] : queries
  for (let qi = 0; qi < list.length; qi++) {
    const query = list[qi]?.trim()
    if (!query) continue
    const isLoose = opts.loose != null && qi - (syn ? 1 : 0) >= opts.loose
    const res = await request<{ items: SearchHit[] }>(`/search/${section}?q=${encodeURIComponent(query)}&limit=5${extra}`).catch(() => null)
    for (const h of res?.items ?? []) {
      const match = h.match ?? h.search?.match ?? 'description'
      const score = h.score ?? h.search?.score ?? 0
      const sure = (match === 'title' || match === 'alias') && score >= 0.3 && !isLoose && (!opts.strict || covers(syn && qi === 0 ? syn : original, h.title))
      const prev = seen.get(h.id)
      if (!prev || score > prev.score) seen.set(h.id, { id: h.id, title: h.title, match, score, sure })
    }
    if ([...seen.values()].some((c) => c.sure)) break
  }
  return [...seen.values()].sort((a, b) => Number(b.sure) - Number(a.sure) || b.score - a.score).slice(0, 5)
}

/** Подклассы — фильтром по классу: список раздела с нечётким q */
async function findSubclass(classId: string, name: string): Promise<Candidate[]> {
  const res = await request<{ items: { id: string; subclass_name: string; search?: { match?: string; score?: number } }[] }>(
    `/subclasses?q=${encodeURIComponent(name)}&parent_class_id=${classId}&limit=5`,
  ).catch(() => null)
  return (res?.items ?? []).map((s) => {
    const match = s.search?.match ?? 'description'
    const score = s.search?.score ?? 0
    return { id: s.id, title: s.subclass_name, match, score, sure: (match === 'title' || match === 'alias') && score >= 0.3 }
  })
}

export interface Matched {
  classes: { lss: LssHero['classes'][number]; cands: Candidate[]; pick: string | null }[]
  subclass: { cands: Candidate[]; pick: string | null } | null
  race: { cands: Candidate[]; pick: string | null } | null
  subrace: { cands: Candidate[]; pick: string | null } | null
  background: { cands: Candidate[]; pick: string | null } | null
  feats: { lss: string; cands: Candidate[]; pick: string | null }[]
  gear: { lss: { name: string; qty: number }; kind: 'equipment' | 'items'; cands: Candidate[]; pick: string | null }[]
}

const auto = (cands: Candidate[]) => cands.find((c) => c.sure)?.id ?? null
// английские id LSS («sorcerer», «soldier», «dwarf») ищем как синонимы
const enOf = (id: string | null | undefined) => (id && /^[a-z0-9-]+$/i.test(id) ? id.replace(/-/g, ' ') : null)

export async function matchHero(h: LssHero): Promise<Matched> {
  const classes = await Promise.all(
    h.classes.map(async (c) => {
      const cands = await find('classes', [enOf(c.id), c.name])
      return { lss: c, cands, pick: auto(cands) }
    }),
  )
  const mainClass = classes[0]?.pick
  const subCands = h.subclass?.name && mainClass ? await findSubclass(mainClass, h.subclass.name) : []
  const [race, background] = await Promise.all([
    h.race ? find('races', [enOf(h.race.id), h.race.name]) : Promise.resolve([]),
    h.background ? find('backgrounds', [enOf(h.background.id), h.background.name]) : Promise.resolve([]),
  ])
  const subrace = h.subrace?.name ? await find('subraces', [enOf(h.subrace.id), h.subrace.name]) : []
  const feats = await Promise.all(
    h.feats.map(async (f) => {
      const cands = await find('feats', [f.hint, f.name])
      return { lss: f.name, cands, pick: auto(cands) }
    }),
  )
  const gear = await Promise.all([
    ...h.gear.map(async (g) => {
      const cands = await find('equipment', [g.name, g.name.split(/\s+/)[0]], '', { strict: true, loose: 1 })
      return { lss: g, kind: 'equipment' as const, cands, pick: auto(cands) }
    }),
    ...h.magic.map(async (g) => {
      const cands = await find('items', [g.name], '', { strict: true })
      return { lss: g, kind: 'items' as const, cands, pick: auto(cands) }
    }),
  ])
  return {
    classes,
    subclass: h.subclass?.name ? { cands: subCands, pick: auto(subCands) } : null,
    race: h.race ? { cands: race, pick: auto(race) } : null,
    subrace: h.subrace?.name ? { cands: subrace, pick: auto(subrace) } : null,
    background: h.background ? { cands: background, pick: auto(background) } : null,
    feats,
    gear,
  }
}
