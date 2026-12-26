/**
 * Генераторы имён и названий (сервер: /api/namegen). Движок, каталог и наборы НИП/таверна
 * считаются на сервере; здесь только запросы и типы.
 */
import { request } from './http'

export type Sex = 'm' | 'f'
export type GenderChoice = Sex | 'any'

export interface NamegenCategory {
  id: string
  label: string
  hint: string
  count: number
}

/** Карточка генератора — без рецепта */
export interface GeneratorMeta {
  id: string
  title: string
  category: string
  group: string
  description: string
  gendered: boolean
  /** подпись галочки «фамилия / прозвище»; null — у генератора её нет */
  family_label: string | null
  /** имя выдумывается — его можно получить латиницей (Skiatrax вместо Скиатракс) */
  latin?: boolean
  /** id набора вариантов, в который входит генератор (окрасы драконов, ветви эльфов); null — сам по себе */
  variant_of?: string | null
}

/** Варианты одного генератора: в каталоге — одна карточка, на странице — переключатель */
export interface VariantSet {
  id: string
  title: string
  /** подпись переключателя: «Окрас», «Ветвь» */
  label: string
  description: string
  /** первый — главный: его карточку и показывают в каталоге */
  members: { id: string; label: string }[]
}

export interface PeopleOption {
  key: string
  label: string
}

/** Настройка набора (народ, пол) — сервер описывает, клиент рисует */
export interface SetOption {
  key: string
  label: string
  default: string
  /** «look» — внешность НИП; пусто — общие настройки */
  group?: string
  choices: { key: string; label: string }[]
}

/** Готовый набор (НИП, таверна, лавка, поселение, банда, зацепка, корабль) — карточка для каталога */
export interface SetMeta {
  id: string
  title: string
  description: string
  /** пояснение под набором (например, про монеты) */
  note: string
  /** темы, которые подходят набору */
  themes: string[]
  options: SetOption[]
}

/** Тема набора: край, под который подбираются строки и народы */
export interface ThemeMeta {
  id: string
  label: string
  description: string
}

export interface NamegenCatalog {
  categories: NamegenCategory[]
  generators: GeneratorMeta[]
  /** нет у старого сервера */
  variants?: VariantSet[]
  peoples: PeopleOption[]
  sets: SetMeta[]
  themes: ThemeMeta[]
}

export interface Generated {
  text: string
  sex?: Sex
}

let catalogCache: Promise<NamegenCatalog> | null = null

/** Каталог грузится один раз за сессию; при ошибке следующий вызов попробует снова */
export function getNamegenCatalog(): Promise<NamegenCatalog> {
  return (catalogCache ??= request<NamegenCatalog>('/namegen/catalog').catch((e) => {
    catalogCache = null
    throw e
  }))
}

export const searchGenerators = (q: string, signal?: AbortSignal) =>
  request<{ ids: string[] }>(`/namegen/search?q=${encodeURIComponent(q)}`, { signal }).then((r) => r.ids)

export type LengthChoice = 'any' | 'short' | 'medium' | 'long'

export interface GenerateOpts {
  count: number
  gender: GenderChoice
  family: boolean
  /** фильтр по длине главного слова */
  length?: LengthChoice
  /** первая буква главного слова */
  starts?: string
  /** подобрать похожие на это имя */
  like?: string
  /** тексты, которых не должно быть в ответе (закреплённые) */
  exclude?: string[]
  /** зерно: с ним тот же запрос даёт те же результаты */
  seed?: number
  /** выдуманные имена латиницей (если генератор их выдумывает) */
  latin?: boolean
  /** смысл места (брод, гавань…): звучанием культуры; у генераторов без таблицы смыслов не влияет */
  meaning?: string
  /** имя реки у места: из него названия вроде «Вельск» */
  river?: string
}

export interface GenerateResult {
  items: Generated[]
  seed: number
}

export const generateNames = (id: string, opts: GenerateOpts) => request<GenerateResult>('/namegen/generate', { method: 'POST', body: { id, ...opts } })

/* ---------- наборы в общем формате ---------- */

export type SetValue = string | string[]

export interface SetField {
  key: string
  label: string
  value: SetValue
  /** у товаров (лавка, меню таверны): предмет на каждую строку value; null — строка не предмет (ночлег) */
  items?: (SetItem | null)[]
  /** люди в строках поля — для «Открыть как НИП» */
  persons?: SetPerson[]
}

export interface SetPerson {
  /** номер строки списка; null — поле-строка */
  line: number | null
  name: string
  /** народ, как его подписывает набор: «дварф», «северянин» */
  people: string
  sex: 'm' | 'f'
  /** генератор, из которого имя: по нему человеку достаётся внешность его края */
  gen: string
  /** кем приходится набору: «держит трактир «…»», «знаменосец» */
  role: string
  /** этот же человек в наборе «НИП»: зерно, внешность тегами и зерно лица */
  seed?: number
  look?: Record<string, string>
  face?: number | null
}

/** НИП одной ссылкой: по ней сервер соберёт того же человека — в генераторе, в городе, в задании */
export interface NpcRef {
  seed: number
  theme: ThemeChoice
  options?: Record<string, string>
  /** известное заранее: имя и занятие */
  fixed?: Record<string, string>
  /** народ, пол и край имени человека из другого набора */
  state?: Record<string, string>
  rolls?: string[]
}

/** Товар набора как предмет: его можно сохранить в «Своё» и выдать игроку */
export interface SetItem {
  name: string
  /** «7 мм» */
  price: string
  cost_copper: number | null
  /** настоящий предмет каталога: «equipment:<slug>» или «item:<имя>»; null — свой */
  ref: string | null
  /** чья картинка у товара: сам предмет каталога или похожий на вид (у своего) */
  look: string | null
  /** штук предмета каталога в одном товаре («Бумага, двадцать листов» — 20) */
  qty: number
  description: string
  /** редкость своего магического товара; null — обычная вещь */
  rarity: string | null
  attunement: boolean
  type: string
}

export interface ItemRef {
  kind: 'equipment' | 'magic_item'
  id: string
  name: string
  cost_copper: number | null
  /** картинка предмета каталога */
  image: string | null
  /** фунты */
  weight?: number | null
  /** «Снаряжение», «Чудесный предмет»… */
  category?: string | null
  rarity?: string | null
  attunement?: boolean
  /** начало описания из справочника */
  description?: string
}

/** Ссылки товаров → предметы каталога (null — в каталоге не нашлось) */
export const resolveItemRefs = (refs: string[]) =>
  request<{ refs: Record<string, ItemRef | null> }>('/namegen/items/resolve', { method: 'POST', body: { refs } }).then((r) => r.refs)

export interface GeneratedSet {
  kind: string
  title: string
  /** поле, которое показывается крупным заголовком */
  title_field: string
  /** зерно: с ним (и той же темой и настройками) набор повторяется; null — когда набор уже не повторить */
  seed: number | null
  /** переброшенные поля по порядку: зерно и rolls повторяют набор целиком; нет у старого сервера */
  rolls?: string[]
  /** НИП: слаг подходящего статблока */
  stat?: string | null
  /** тема, в которой собран набор; null — без темы */
  theme: string | null
  theme_label: string
  options: Record<string, string>
  /** служебное состояние сервера — вернуть как есть при перебросе */
  state: Record<string, string>
  /** НИП: внешность тегами (eyes: «серые», left_eye: «слепой») — для портретов; нет у старого сервера */
  look?: Record<string, string>
  /** зерно лица: меняется вместе с внешностью, переброс имени или характера его не трогает */
  face?: number | null
  /** НИП: ready — портрет уже нарисован, engine — версия движка портретов для браузера; нет у старого сервера */
  portrait?: { ready: boolean; engine: string }
  fields: SetField[]
}

/** «random» — тема наугад, «none» — без темы, иначе id темы */
export type ThemeChoice = string

export const generateSet = (
  kind: string,
  /** fixed — готовые значения полей, state — начальное состояние (имя, народ, пол), avoid — недавние строки: их не повторять */
  opts: Partial<NpcRef> & { avoid?: string[] } = {},
) => request<GeneratedSet>(`/namegen/set/${encodeURIComponent(kind)}`, { method: 'POST', body: opts })

/** Типаж НИП: от него занятие, характер, желание, тайна, голос и внешность */
export interface NpcType {
  id: string
  label: string
}

export const getNpcTypes = (sex: string, age = '') =>
  request<{ types: NpcType[] }>(`/namegen/npc-types?${new URLSearchParams({ sex, age })}`).then((r) => r.types)

/** npcType — собрать НИП вокруг этого типажа (поле appearance) */
export const rerollSet = (set: GeneratedSet, field: string, npcType?: string) =>
  request<GeneratedSet>(`/namegen/set/${encodeURIComponent(set.kind)}/reroll`, {
    method: 'POST',
    body: {
      values: Object.fromEntries(set.fields.map((f) => [f.key, f.value])),
      field,
      theme: set.theme ?? 'none',
      options: set.options,
      state: set.state,
      npc_type: npcType,
      seed: set.seed ?? undefined,
      rolls: set.rolls ?? [],
    },
  })

/** Фон раздела генераторов (ставит админ): картинка, какая её часть видна и насколько она заметна */
export interface GeneratorArt {
  image: string
  /** CSS object-position: «50% 30%» */
  position: string
  /** 10–100: насколько фон проступает */
  strength: number
}

export const getGeneratorArt = () => request<{ art: Record<string, GeneratorArt> }>('/namegen/art').then((r) => r.art)
