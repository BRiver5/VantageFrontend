/**
 * Вкладки страницы мира: Обзор (книги и нововведения) · Лор · Карта · Хронология.
 * Атлас есть не у каждого мира — тогда вкладка честно говорит, что данных нет.
 */
import { lazy, Suspense, useState, type ReactNode } from 'react'
import { BookOpen, Flower2, Hourglass, Library, Map as MapIcon, ScrollText } from 'lucide-react'
import { getAtlasWorlds } from '../api/atlas'
import type { AtlasWorld } from '../api/atlas'
import { AtlasProvider, useAtlas, useWorldParams, type WorldTab } from './AtlasContext'
import { useAsync } from '../hooks/useAsync'
import { Segmented, Tabs } from '../ui/kit'

const AtlasMap = lazy(() => import('./AtlasMap'))
const AtlasTimeline = lazy(() => import('./AtlasTimeline'))
const AtlasLore = lazy(() => import('./AtlasLore'))
const AtlasGraph = lazy(() => import('./AtlasGraph'))
const AtlasReader = lazy(() => import('./AtlasReader'))
const WorldLibrary = lazy(() => import('../library/WorldLibrary'))

let worldsPromise: Promise<AtlasWorld[]> | null = null
const loadWorlds = () =>
  (worldsPromise ??= getAtlasWorlds().catch((e: unknown) => {
    worldsPromise = null
    throw e
  }))

/** Атлас мира по английскому названию сеттинга; null — атласа нет, undefined — ещё грузится */
export function useAtlasWorld(settingEn: string | null | undefined): AtlasWorld | null | undefined {
  const [world, setWorld] = useState<AtlasWorld | null | undefined>(undefined)
  useAsync(
    [settingEn],
    () => {
      setWorld(undefined)
      return loadWorlds()
    },
    (list) => setWorld(list.find((w) => settingEn && w.setting_en.toLowerCase() === settingEn.toLowerCase()) ?? null),
    () => setWorld(null),
  )
  return world
}

const TABS: { id: WorldTab; label: string; icon: typeof MapIcon }[] = [
  { id: 'overview', label: 'Обзор', icon: BookOpen },
  { id: 'library', label: 'Библиотека', icon: Library },
  { id: 'lore', label: 'Лор', icon: ScrollText },
  { id: 'graph', label: 'Связи', icon: Flower2 },
  { id: 'map', label: 'Карта', icon: MapIcon },
  { id: 'timeline', label: 'Хронология', icon: Hourglass },
]

export function WorldTabs({
  world,
  worldName,
  settingEn,
  overview,
}: {
  world: AtlasWorld | null | undefined
  worldName: string
  /** английское название сеттинга: по нему находится библиотека мира */
  settingEn?: string
  overview: ReactNode
}) {
  const { tab, set } = useWorldParams()
  // связи строятся из лора и статей меток — есть лор, есть и граф
  const has = (id: WorldTab) => id === 'overview' || id === 'library' || Boolean(world?.has[(id === 'graph' ? 'lore' : id) as keyof AtlasWorld['has']])

  const bar = (
    <Tabs
      variant="box"
      className="atlas-tabs"
      label="Разделы мира"
      data-tour="world-tabs"
      value={tab}
      onChange={(id) => set({ tab: id, place: null, section: null, year: null, era: null, q: null, cat: null, link: null, page: null, article: null, node: null })}
      options={TABS.map(({ id, label, icon: Icon }) => ({
        value: id,
        icon: <Icon aria-hidden="true" />,
        label: (
          <>
            {label}
            {world && id === 'map' && <small>{world.counts.markers}</small>}
            {world && id === 'timeline' && <small>{world.counts.events}</small>}
          </>
        ),
        title: has(id) ? undefined : `${label}: для этого мира пока нет данных`,
        className: has(id) ? undefined : 'is-empty',
        'data-tour': `world-tab-${id}`,
      }))}
    />
  )

  if (tab === 'overview') {
    return (
      <>
        {bar}
        {overview}
      </>
    )
  }
  if (tab === 'library') {
    return (
      <>
        {bar}
        <Suspense fallback={<p className="status-line">Снимаем книги с полок…</p>}>
          <WorldLibrary settingEn={settingEn ?? ''} worldName={worldName} />
        </Suspense>
      </>
    )
  }
  if (world === undefined) {
    return (
      <>
        {bar}
        <p className="status-line">Открываем атлас…</p>
      </>
    )
  }
  if (!world || !has(tab)) {
    return (
      <>
        {bar}
        <EmptyAtlas tab={tab} worldName={worldName} />
      </>
    )
  }
  return (
    <AtlasProvider world={world}>
      <div className="atlas-tabs-row">
        {bar}
        <LangToggle />
      </div>
      <AtlasBody tab={tab} />
    </AtlasProvider>
  )
}

function LangToggle() {
  const { lang, setLang, world } = useAtlas()
  return (
    <Segmented
      className="atlas-lang"
      label="Язык текстов"
      data-tour="atlas-lang"
      value={lang}
      onChange={setLang}
      options={[
        { value: 'ru', label: 'RU', title: 'Перевод на русский' },
        { value: 'en', label: 'EN', title: `Английский оригинал (${world.wiki?.name ?? 'Forgotten Realms Wiki'})` },
      ]}
    />
  )
}

function AtlasBody({ tab }: { tab: WorldTab }) {
  const { error, world } = useAtlas()
  const { params } = useWorldParams()
  const page = params.get('page')
  const article = params.get('article')
  const reading = Boolean(page || article)
  if (error) return <p className="status-line is-error">Атлас не загрузился: {error}</p>
  return (
    <Suspense fallback={<p className="status-line">Открываем атлас…</p>}>
      {reading && <AtlasReader key={`${article ?? ''}|${page ?? ''}`} page={page} article={article} />}
      {!reading && tab === 'map' && <AtlasMap />}
      {!reading && tab === 'timeline' && <AtlasTimeline />}
      {!reading && tab === 'lore' && <AtlasLore />}
      {!reading && tab === 'graph' && <AtlasGraph />}
      <footer className="atlas-sources">
        Источники:{' '}
        {world.sources.map((s, i) => (
          <span key={s.url}>
            {i > 0 && ' · '}
            <a href={s.url} target="_blank" rel="noreferrer noopener">
              {s.name}
            </a>
          </span>
        ))}
        . Переключатель RU / EN над вкладками показывает перевод или английский оригинал; где перевода ещё нет — оригинал.
      </footer>
    </Suspense>
  )
}

const EMPTY: Record<Exclude<WorldTab, 'overview' | 'library'>, { icon: typeof MapIcon; what: string }> = {
  lore: { icon: ScrollText, what: 'летописей и статей о мире' },
  graph: { icon: Flower2, what: 'связей между статьями' },
  map: { icon: MapIcon, what: 'интерактивной карты' },
  timeline: { icon: Hourglass, what: 'хронологии' },
}

function EmptyAtlas({ tab, worldName }: { tab: WorldTab; worldName: string }) {
  if (tab === 'overview' || tab === 'library') return null
  const { icon: Icon, what } = EMPTY[tab]
  return (
    <div className="atlas-empty">
      <Icon aria-hidden="true" />
      <h3>У мира «{worldName}» пока нет {what}</h3>
      <p>
        Атлас собирается из открытых источников по миру — карт, вики и летописей. Для Забытых Королевств их много; для
        этого мира подходящих источников пока не нашлось.
      </p>
    </div>
  )
}
