/** Языки D&D: GET /languages, /languages/{slug}, /languages/{slug}/speakers */
import { request } from '../api'
import type { ScriptId } from './fonts'

export interface LanguageSummary {
  slug: string
  /** тот же язык в глоссарии терминов: «lang-elvish» */
  term: string
  title: string
  en: string
  kind: string
  short: string
  speakers: string[]
  script: ScriptId | null
  script_title: string | null
  /** есть канонический шрифт для скачивания и письма */
  has_font?: boolean
  related: string[]
  dialect_of: string | null
  /** все написания для списков «Языки: …» */
  names: string[]
  mentions?: number
  documents?: number
}

export interface LanguagePage extends LanguageSummary {
  body: string
  related_languages: LanguageSummary[]
  dialects: LanguageSummary[]
  same_script: LanguageSummary[]
  mentioned_on: string[]
}

export interface SpeakerRef {
  id: string
  title: string
  /** как язык записан у этой записи: «понимает Драконий, но не говорит» */
  how: string
  cr?: number
}
export type SpeakerKind = 'races' | 'subraces' | 'backgrounds' | 'creatures'
export type Speakers = Record<SpeakerKind, { total: number; items: SpeakerRef[] }>

export interface LanguageList {
  total: number
  kinds: string[]
  scripts: Record<string, string>
  items: LanguageSummary[]
}

let listPromise: Promise<LanguageList | null> | null = null
export function loadLanguages(): Promise<LanguageList | null> {
  listPromise ??= request<LanguageList>('/languages').then(
    (r) => r ?? null,
    () => ((listPromise = null), null),
  )
  return listPromise
}

export const getLanguage = (slug: string) => request<LanguagePage>(`/languages/${encodeURIComponent(slug)}`)
export const getSpeakers = (slug: string) => request<Speakers>(`/languages/${encodeURIComponent(slug)}/speakers`)

/** Ссылка термина: языки ведут на свои страницы, остальное — в глоссарий */
export const termPath = (slug: string) => (slug.startsWith('lang-') ? `/languages/${slug.slice(5)}` : `/terms/${slug}`)
