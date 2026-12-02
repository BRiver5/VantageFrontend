/**
 * Атлас мира (сервер: /api/atlas, данные — scripts/atlas): интерактивная карта
 * с метками, хронология по годам и лор. Тексты — Markdown базы знаний со
 * ссылками [[Статья вики|текст]]; куда ведёт ссылка, решает atlas/links.ts.
 */
import { request } from './http'

export interface AtlasWorld {
  world: string
  /** английское название сеттинга, по нему мир привязан к странице сеттинга */
  setting_en: string
  title_ru: string
  has: { map: boolean; timeline: boolean; lore: boolean }
  /** летоисчисление мира: Экзандрия — «П.Р.» (после Расхождения); нет — Фаэрун, «ЛД» */
  calendar?: AtlasCalendar
  /** вики, из которой взяты тексты; нет — Forgotten Realms Wiki */
  wiki?: AtlasWiki
  /** примеры в подсказках поиска хронологии; нет — фаэрунские */
  hints?: { search: string; year: number }
  counts:{ markers: number; articles: number; events: number; eras: number; lore: number }
  sources: { name: string; url: string }[]
}

export interface AtlasCalendar {
  after: string
  before: string
  name?: string
  /** шкала «лет назад» (Spelljammer): год −N = N лет назад, «К году: 300» ведёт к −300 */
  ago?: boolean
}

export interface AtlasWiki {
  name: string
  /** начало адреса статьи: base + «Название_статьи» */
  base: string
  /** лицензия текстов («CC BY-SA»); null — вики её не указывает */
  license?: string | null
  /** страница-летопись (годовые статьи) */
  years?: string
}

export const FR_WIKI: AtlasWiki = {
  name: 'Forgotten Realms Wiki',
  base: 'https://forgottenrealms.fandom.com/wiki/',
  license: 'CC BY-SA',
  years: 'https://forgottenrealms.fandom.com/wiki/Category:Years',
}

/** Летоисчисление Долин (Фаэрун) — по умолчанию */
export const DALE_RECKONING: AtlasCalendar = { after: 'ЛД', before: 'до ЛД', name: 'Летоисчисление Долин' }

export interface AtlasLayer {
  id: string
  name_ru: string
  color: string
  count: number
  /** ступень зума от общего плана, с которой слой виден (src/atlas/mapLayers.ts; нет — по id слоя) */
  tier?: number
  /** pin — булавка; label — подпись поверх нарисованной на карте (нет — по id слоя) */
  style?: 'pin' | 'label'
}

export interface AtlasMarker {
  id: string
  name: string
  name_ru?: string
  layer: string
  /** пиксели исходной картинки карты */
  x: number
  y: number
  /** статья вики мира (world.wiki); null — статьи нет */
  wiki: string | null
  summary?: string
  summary_ru?: string
  image?: string | null
}

export interface AtlasMap {
  image: {
    width: number
    height: number
    tiles_url: string
    max_zoom: number
    /** null — масштаба у карты нет (Флогистон Spelljammer): ни линейки, ни маршрута */
    meters_per_pixel: number | null
    attribution: string
  }
  layers: AtlasLayer[]
  markers: AtlasMarker[]
}

export interface Infobox {
  image: string | null
  caption: string | null
  groups: { title: string | null; rows: { label: string; value: string }[] }[]
}

export interface AtlasArticle {
  title: string
  url: string
  infobox: Infobox | null
  summary: string
  body: string
  images: { src: string; caption: string | null }[]
  categories: string[]
  /** перевод (scripts/atlas/translate.py); нет — показываем оригинал */
  summary_ru?: string
  body_ru?: string
  infobox_ru?: Infobox
}

export interface LoreSection extends Partial<AtlasArticle> {
  id: string
  name_ru: string
  topic: string
  title: string
  url: string
  summary: string
}

export interface AtlasEra {
  index: number
  title: string
  name_ru: string
  /** подпись периода, если годы словами («ок. 100 лет до Расхождения») */
  range?: string
  start: number | null
  end: number | null
  url: string | null
  summary: string
  body?: string
  summary_ru?: string
  body_ru?: string
  image: string | null
  years: number
  events: number
}

export interface AtlasYear {
  year: number
  era: number
  /** название из Свитка Лет: «Year of Shadows» */
  name: string | null
  name_ru?: string
  headline: string | null
  headline_ru?: string
  count: number
  cats: string[]
  /** дата словами вместо числа («Незадолго до Бедствия»): у таких годов число — только порядок */
  label?: string
  label_ru?: string
}

export interface AtlasEvent {
  id: number
  era: number
  year: number
  cat: string
  approx: boolean
  /** вложенный пункт — продолжение предыдущего события */
  sub: boolean
  text: string
  text_ru?: string
  links: string[]
}

export interface AtlasTimeline {
  eras: AtlasEra[]
  categories: Record<string, string>
  years: AtlasYear[]
  total: number
}

export interface EventQuery {
  era?: number
  from?: number
  to?: number
  cat?: string[]
  q?: string
  link?: string
  skip?: number
  limit?: number
}

const base = (world: string) => `/atlas/${encodeURIComponent(world)}`

export const getAtlasWorlds = () => request<AtlasWorld[]>('/atlas')
export const getAtlasMap = (world: string) => request<AtlasMap>(`${base(world)}/map`)
export const getAtlasArticle = (world: string, id: string) => request<AtlasArticle>(`${base(world)}/articles/${encodeURIComponent(id)}`)
/** Статья по названию ссылки: target — она есть в атласе, page — статья вики (сервер кэширует) */
export interface AtlasPageResult {
  target: { kind: 'place'; id: string } | { kind: 'lore'; id: string } | { kind: 'era'; index: number } | null
  page: AtlasArticle | null
}
export const getAtlasPage = (world: string, title: string) =>
  request<AtlasPageResult>(`${base(world)}/page?title=${encodeURIComponent(title)}`)
export const getLoreIndex = (world: string) => request<LoreSection[]>(`${base(world)}/lore`)
export const getLoreSection = (world: string, id: string) => request<LoreSection>(`${base(world)}/lore/${encodeURIComponent(id)}`)
export const getTimeline = (world: string) => request<AtlasTimeline>(`${base(world)}/timeline`)
export const getEra = (world: string, index: number) => request<AtlasEra>(`${base(world)}/timeline/eras/${index}`)

export function getEvents(world: string, query: EventQuery): Promise<{ total: number; skip: number; items: AtlasEvent[] }> {
  const p = new URLSearchParams()
  if (query.era != null) p.set('era', String(query.era))
  if (query.from != null) p.set('from', String(query.from))
  if (query.to != null) p.set('to', String(query.to))
  if (query.cat?.length) p.set('cat', query.cat.join(','))
  if (query.q) p.set('q', query.q)
  if (query.link) p.set('link', query.link)
  p.set('skip', String(query.skip ?? 0))
  p.set('limit', String(query.limit ?? 200))
  return request(`${base(world)}/timeline/events?${p}`)
}

/** Год для подписи: −339 → «339 до ЛД», 1358 → «1358 ЛД»; у Экзандрии — «П.Р.» */
export function formatDR(year: number, cal: AtlasCalendar = DALE_RECKONING): string {
  return year < 0 ? `${Math.abs(year).toLocaleString('ru-RU')} ${cal.before}` : `${year} ${cal.after}`
}

/** Узел графа связей — статья атласа (раздел лора и/или метка карты) */
export interface GraphNode {
  id: string
  title: string
  name: string
  name_ru?: string | null
  /** тема лора или слой карты */
  group?: string | null
  summary?: string | null
  summary_ru?: string | null
  image?: string | null
  /** id раздела лора, если статья — раздел лора */
  lore?: string
  /** id метки карты */
  place?: string
  layer?: string
  /** сколько событий хронологии ссылается на статью */
  events: number
  degree: number
}

/** Ссылка из статьи source на статью target; quote — фраза, где она стоит */
export interface GraphEdge {
  source: string
  target: string
  weight: number
  quote?: string | null
  quote_ru?: string | null
}

export interface AtlasGraph {
  nodes: GraphNode[]
  edges: GraphEdge[]
}

export function getGraph(world: string): Promise<AtlasGraph> {
  return request(`${base(world)}/graph`)
}
