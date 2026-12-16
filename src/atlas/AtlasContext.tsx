/**
 * Данные атласа одного мира и навигация между вкладками. Карта (метки),
 * оглавление лора и указатель лет грузятся один раз — по ним разрешаются
 * ссылки во всех текстах. Состояние вкладок живёт в адресе (?tab=map&place=…),
 * так что любую метку, год или раздел можно открыть по ссылке.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { DALE_RECKONING, FR_WIKI, formatDR, getAtlasMap, getLoreIndex, getTimeline } from '../api/atlas'
import type { AtlasMap, AtlasTimeline, AtlasWorld, LoreSection } from '../api/atlas'
import { makeResolver, type LinkResolver, type LinkTarget } from './links'
import { readString, writeString } from '../lib/storage'

export type WorldTab = 'overview' | 'library' | 'lore' | 'graph' | 'map' | 'timeline'
export type AtlasLang = 'ru' | 'en'

const LANG_KEY = 'atlas-lang'

interface AtlasState {
  world: AtlasWorld
  map: AtlasMap | null
  lore: LoreSection[] | null
  timeline: AtlasTimeline | null
  error: string | null
  links: LinkResolver | null
  /** перейти по ссылке из текста */
  go: (target: LinkTarget) => void
  /** язык текстов: перевод или английский оригинал */
  lang: AtlasLang
  setLang: (lang: AtlasLang) => void
  /** перевод, если он есть и выбран русский; иначе оригинал */
  pick: <T>(ru: T | null | undefined, en: T) => T
  /** подпись года в летоисчислении мира; дата словами («Незадолго до Бедствия») — как есть */
  fmtYear: (year: number) => string
}

const Ctx = createContext<AtlasState | null>(null)

export function useAtlas(): AtlasState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAtlas вне AtlasProvider')
  return v
}

/** Параметры вкладок в адресе: tab, place, section, year, era; page / article — открытая статья на всю страницу */
export function useWorldParams() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as WorldTab | null) ?? 'overview'
  const set = useCallback(
    (next: Record<string, string | number | null>, replace = false) =>
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(next)) {
            if (v == null || v === '') p.delete(k)
            else p.set(k, String(v))
          }
          if (p.get('tab') === 'overview') p.delete('tab')
          return p
        },
        { replace },
      ),
    [setParams],
  )
  return { params, tab, set }
}

export function AtlasProvider({ world, children }: { world: AtlasWorld; children: ReactNode }) {
  const [map, setMap] = useState<AtlasMap | null>(null)
  const [lore, setLore] = useState<LoreSection[] | null>(null)
  const [timeline, setTimeline] = useState<AtlasTimeline | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { set } = useWorldParams()
  const [lang, setLangState] = useState<AtlasLang>(() => (readString(LANG_KEY) === 'en' ? 'en' : 'ru'))
  const setLang = useCallback((next: AtlasLang) => {
    writeString(LANG_KEY, next)
    setLangState(next)
  }, [])
  const pick = useCallback(<T,>(ru: T | null | undefined, en: T): T => (lang === 'ru' && ru ? ru : en), [lang])

  useEffect(() => {
    let alive = true
    setMap(null)
    setLore(null)
    setTimeline(null)
    setError(null)
    Promise.all([
      world.has.map ? getAtlasMap(world.world) : Promise.resolve(null),
      world.has.lore ? getLoreIndex(world.world) : Promise.resolve([]),
      world.has.timeline ? getTimeline(world.world) : Promise.resolve(null),
    ])
      .then(([m, l, t]) => {
        if (!alive) return
        setMap(m)
        setLore(l)
        setTimeline(t)
      })
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      alive = false
    }
  }, [world])

  const links = useMemo(
    () =>
      map || lore || timeline
        ? makeResolver(
            map?.markers ?? [],
            lore ?? [],
            timeline?.eras ?? [],
            new Set((timeline?.years ?? []).map((y) => y.year)),
            world.wiki ?? FR_WIKI,
          )
        : null,
    [map, lore, timeline, world.wiki],
  )

  const go = useCallback(
    (target: LinkTarget) => {
      switch (target.kind) {
        case 'place':
          set({ tab: 'map', place: target.id, page: null, article: null })
          break
        case 'lore':
          set({ tab: 'lore', section: target.id, page: null, article: null })
          break
        case 'year':
          set({ tab: 'timeline', year: target.year, era: null, page: null, article: null })
          break
        case 'era':
          set({ tab: 'timeline', era: target.index, year: null, page: null, article: null })
          break
        case 'page':
          set({ page: target.title, article: null })
          break
        case 'wiki':
          window.open(target.url, '_blank', 'noopener,noreferrer')
          break
      }
    },
    [set],
  )

  const fmtYear = useMemo(() => {
    const labels = new Map((timeline?.years ?? []).filter((y) => y.label).map((y) => [y.year, pick(y.label_ru, y.label as string)]))
    const cal = world.calendar ?? DALE_RECKONING
    return (year: number) => labels.get(year) ?? formatDR(year, cal)
  }, [timeline, world.calendar, pick])

  const value = useMemo(
    () => ({ world, map, lore, timeline, error, links, go, lang, setLang, pick, fmtYear }),
    [world, map, lore, timeline, error, links, go, lang, setLang, pick, fmtYear],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
