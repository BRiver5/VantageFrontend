/**
 * Ассеты в нижней панели «Объектов» — компактно: строка поиска, кнопка «Каталог» и лента плиток.
 * Лента показывает недавние, избранное или объекты биома (с ключом: при смене биома подменяются, по группам);
 * при наборе текста — сразу находки по биому и библиотеке. Всё остальное — разделы библиотеки, подборки
 * «по атмосфере», крупные плитки с подписями — в большом окне каталога (AssetCatalog), оно открывается
 * поверх редактора с тем же запросом. Клик — выбрать, Ctrl+клик — в россыпь, перетащить — на карту.
 */
import { Clock, LayoutGrid, Search, Star, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { BiomeSet } from '../scene/biome'
import { AssetCatalog, type CatalogView } from './AssetCatalog'
import { biomeHits, biomeObjects, biomePick, groupLabel, groupOf, libPick, useLibrary } from './assetData'
import { rememberAsset, useFavs, useRecent } from './assetPrefs'
import { AssetTile } from './AssetTile'
import { pickId, type Pick } from './pick'

type Props = {
  biome: BiomeSet | null
  picked: Pick | null
  onPick: (p: Pick | null) => void
  scatterSet: Pick[]
  onScatter: (list: Pick[]) => void
}

type Strip = 'recent' | 'fav' | 'biome'

export function AssetBrowser({ biome, picked, onPick, scatterSet, onScatter }: Props) {
  const recent = useRecent()
  const favs = useFavs()
  const [strip, setStrip] = useState<Strip>(() => (recent.length ? 'recent' : 'biome'))
  const [group, setGroup] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [catalog, setCatalog] = useState(false)
  const [view, setView] = useState<CatalogView>({ kind: 'vibe', id: 'forest' })
  const root = useRef<HTMLElement>(null)
  const input = useRef<HTMLInputElement>(null)

  const objects = useMemo(() => biomeObjects(biome), [biome])
  const groups = useMemo(() => {
    const m = new Map<string, number>()
    for (const [k] of objects) m.set(groupOf(k), (m.get(groupOf(k)) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [objects])

  const searching = q.trim().length > 0
  const { items, busy, more, loadMore, terms } = useLibrary(q, undefined, searching && !catalog)

  const scatterIds = new Set(scatterSet.map(pickId))
  const favIds = new Set(favs.map(pickId))
  const choose = (p: Pick, e: React.MouseEvent | null) => {
    if (e && (e.ctrlKey || e.metaKey)) {
      const id = pickId(p)
      onScatter(scatterIds.has(id) ? scatterSet.filter((x) => pickId(x) !== id) : [...scatterSet, p])
      return
    }
    const off = !!picked && pickId(picked) === pickId(p)
    if (!off) rememberAsset(p)
    onPick(off ? null : p)
  }

  let list: Pick[]
  let empty: string
  if (searching) {
    const ids = new Set(objects.map(([, a]) => a.id))
    list = [...biomeHits(objects, terms).map(biomePick), ...items.filter((a) => !ids.has(a.id)).map(libPick)]
    empty = busy ? 'Ищем…' : 'Ничего не нашлось — откройте каталог'
  } else if (strip === 'recent') {
    list = recent
    empty = 'Здесь появится то, что вы ставили — или откройте каталог'
  } else if (strip === 'fav') {
    list = favs
    empty = 'Отмечайте ассеты звёздочкой в каталоге'
  } else {
    list = objects.filter(([k]) => !group || groupOf(k) === group).map(biomePick)
    empty = biome ? 'Пусто' : 'Набор биома загружается или недоступен'
  }

  const openCatalog = () => setCatalog(true)
  const shell = root.current?.closest('.se-shell')
  const onWheel = (e: React.WheelEvent<HTMLElement>) => Math.abs(e.deltaY) > Math.abs(e.deltaX) && (e.currentTarget.scrollLeft += e.deltaY)

  return (
    <section ref={root} className="se-assets" aria-label="Ассеты" data-tour="map-editor-assets">
      <header className="se-assets-head">
        <label className="se-search-box">
          <Search className="se-search-ico" aria-hidden="true" />
          <input
            ref={input}
            className="se-search"
            type="text"
            placeholder="Найти объект…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                if (q) setQ('')
                else e.currentTarget.blur()
              } else if (e.key === 'Enter' && list[0]) {
                choose(list[0], null)
                e.currentTarget.blur()
              }
            }}
            aria-label="Поиск ассетов"
          />
          {q && (
            <button type="button" className="se-search-x" onClick={() => (setQ(''), input.current?.focus())} title="Очистить (Esc)" aria-label="Очистить поиск">
              <X aria-hidden="true" />
            </button>
          )}
        </label>
        <button
          type="button"
          className="se-bbtn se-cat-open"
          onClick={openCatalog}
          title="Большой каталог: разделы библиотеки, подборки по атмосфере, крупные плитки"
        >
          <LayoutGrid aria-hidden="true" /> Каталог
        </button>
        {scatterSet.length > 0 && (
          <button type="button" className="se-chip is-on" onClick={() => onScatter([])} title="Очистить набор россыпи">
            Россыпь: {scatterSet.length} ×
          </button>
        )}
      </header>
      <div className="se-chips" onWheel={onWheel}>
        {searching ? (
          <>
            <span className="se-found">{busy && !list.length ? 'Ищем…' : `Найдено: ${list.length}${more ? '+' : ''}`}</span>
            <button type="button" className="se-chip" onClick={openCatalog}>
              Все находки в каталоге →
            </button>
          </>
        ) : (
          <>
            <button type="button" className={`se-chip${strip === 'recent' ? ' is-on' : ''}`} onClick={() => setStrip('recent')} title="Что ставили последним">
              <Clock aria-hidden="true" /> Недавние
            </button>
            <button type="button" className={`se-chip${strip === 'fav' ? ' is-on' : ''}`} onClick={() => setStrip('fav')}>
              <Star aria-hidden="true" /> Избранное
            </button>
            <button type="button" className={`se-chip${strip === 'biome' && !group ? ' is-on' : ''}`} onClick={() => (setStrip('biome'), setGroup(null))}>
              {biome ? biome.label : 'Биом'}
            </button>
            {strip === 'biome' &&
              groups.map(([g, n]) => (
                <button key={g} type="button" className={`se-chip is-group${group === g ? ' is-on' : ''}`} onClick={() => setGroup(group === g ? null : g)}>
                  {groupLabel(g)} <small>{n}</small>
                </button>
              ))}
          </>
        )}
      </div>
      <div
        className="se-asset-grid"
        onWheel={onWheel}
        onScroll={(e) => {
          const el = e.currentTarget
          if (searching && el.scrollLeft + el.clientWidth > el.scrollWidth - 240) loadMore()
        }}
      >
        {!list.length && <p className="se-hint">{empty}</p>}
        {list.map((p) => (
          <AssetTile
            key={pickId(p)}
            p={p}
            on={!!picked && pickId(picked) === pickId(p)}
            scatter={scatterIds.has(pickId(p))}
            fav={favIds.has(pickId(p))}
            onChoose={choose}
            onDrag={rememberAsset}
          />
        ))}
        {!searching && (
          <button type="button" className="se-asset se-asset-more" onClick={openCatalog} title="Открыть каталог">
            <LayoutGrid aria-hidden="true" />
            <span>Ещё</span>
          </button>
        )}
      </div>
      {catalog &&
        shell &&
        createPortal(
          <AssetCatalog
            biome={biome}
            picked={picked}
            onPick={onPick}
            scatterSet={scatterSet}
            onScatter={onScatter}
            query={q}
            setQuery={setQ}
            view={view}
            setView={setView}
            onClose={() => setCatalog(false)}
          />,
          shell,
        )}
    </section>
  )
}
