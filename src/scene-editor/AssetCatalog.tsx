/**
 * Каталог объектов — большое окно поверх редактора (из дока «Объекты» кнопкой «Каталог»):
 * слева — «Мои» (недавние, избранное), подборки «по атмосфере» (лес, таверна, подземелье… — что обычно
 * стоит в таком месте, по группам), объекты биома по группам и разделы библиотеки с подразделами;
 * сверху — поиск (сразу по биому и библиотеке, раздел библиотеки сужает); плитки крупные, с подписями.
 * Клик — взять и закрыть, Ctrl+клик — в россыпь (окно не закрывается), ☆ — в избранное,
 * перетаскивание — окно прячется, ассет ложится на карту.
 */
import { Clock, Search, Star, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { assetCategories } from '../maps/assets'
import type { BiomeSet } from '../scene/biome'
import {
  biomeHits,
  biomeObjects,
  biomePick,
  groupLabel,
  groupOf,
  libPick,
  librarySections,
  loadVibe,
  useLibrary,
  VIBES,
  type LibSection,
  type VibeGroup,
} from './assetData'
import { rememberAsset, toggleFav, useFavs, useRecent } from './assetPrefs'
import { AssetTile } from './AssetTile'
import { pickId, type Pick } from './pick'

export type CatalogView =
  | { kind: 'recent' }
  | { kind: 'fav' }
  | { kind: 'vibe'; id: string }
  | { kind: 'biome'; group: string | null }
  | { kind: 'library'; section: string | null; sub: string | null }

type Props = {
  biome: BiomeSet | null
  picked: Pick | null
  onPick: (p: Pick | null) => void
  scatterSet: Pick[]
  onScatter: (list: Pick[]) => void
  query: string
  setQuery: (q: string) => void
  view: CatalogView
  setView: (v: CatalogView) => void
  onClose: () => void
}

export function AssetCatalog({ biome, picked, onPick, scatterSet, onScatter, query, setQuery, view, setView, onClose }: Props) {
  const recent = useRecent()
  const favs = useFavs()
  const [sections, setSections] = useState<LibSection[]>([])
  const [vibe, setVibe] = useState<VibeGroup[] | null>(null)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const body = useRef<HTMLDivElement>(null)

  const objects = useMemo(() => biomeObjects(biome), [biome])
  const groups = useMemo(() => {
    const m = new Map<string, number>()
    for (const [k] of objects) m.set(groupOf(k), (m.get(groupOf(k)) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [objects])

  useEffect(() => {
    let live = true
    void assetCategories('decor').then((c) => live && setSections(librarySections(c)))
    return () => {
      live = false
    }
  }, [])
  useEffect(() => {
    input.current?.focus()
  }, [])
  // Esc — закрыть (раньше, чем редактор снимет выделение)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      e.preventDefault()
      if (query && document.activeElement === input.current) setQuery('')
      else onClose()
    }
    window.addEventListener('keydown', on, true)
    return () => window.removeEventListener('keydown', on, true)
  }, [query, setQuery, onClose])

  const searching = query.trim().length > 0
  const lib = view.kind === 'library' ? view : null
  const category = lib?.section ? (lib.sub ? `${lib.section} / ${lib.sub}` : lib.section) : undefined
  const { items, busy, more, loadMore, terms } = useLibrary(query, category, searching || view.kind === 'library')

  useEffect(() => {
    if (view.kind !== 'vibe' || searching) return
    const v = VIBES.find((x) => x.id === view.id)
    if (!v) return
    let live = true
    setVibe(null)
    void loadVibe(v, objects, biome?.id).then((g) => live && setVibe(g))
    return () => {
      live = false
    }
  }, [view, searching, objects, biome?.id])
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0
  }, [view, query])

  const scatterIds = new Set(scatterSet.map(pickId))
  const favIds = new Set(favs.map(pickId))
  const choose = (p: Pick, e: React.MouseEvent | null) => {
    if (e && (e.ctrlKey || e.metaKey)) {
      const id = pickId(p)
      onScatter(scatterIds.has(id) ? scatterSet.filter((x) => pickId(x) !== id) : [...scatterSet, p])
      return
    }
    rememberAsset(p)
    onPick(p)
    onClose()
  }
  const tile = (p: Pick) => (
    <AssetTile
      key={pickId(p)}
      p={p}
      big
      on={!!picked && pickId(picked) === pickId(p)}
      scatter={scatterIds.has(pickId(p))}
      fav={favIds.has(pickId(p))}
      onChoose={choose}
      onFav={toggleFav}
      onDrag={(x) => {
        rememberAsset(x)
        // окно прячется и пропускает мышь — ассет бросают на карту под ним
        setTimeout(() => setDragging(true), 0)
      }}
      onDragEnd={() => {
        setDragging(false)
        onClose()
      }}
    />
  )

  // что показать
  let flat: Pick[] | null = null
  let grouped: VibeGroup[] | null = null
  let empty = ''
  let heading = ''
  if (searching) {
    const fromBiome = lib?.section ? [] : biomeHits(objects, terms).map(biomePick)
    const ids = new Set(objects.map(([, a]) => a.id))
    flat = [...fromBiome, ...items.filter((a) => !ids.has(a.id)).map(libPick)]
    heading = busy && !flat.length ? 'Ищем…' : `Найдено: ${flat.length}${more ? '+' : ''}${lib?.section ? ` · в разделе «${lib.sub ?? lib.section}»` : ''}`
    empty = busy ? '' : 'Ничего не нашлось — попробуйте короче, другим словом или по-английски'
  } else if (view.kind === 'recent') {
    flat = recent
    heading = 'Недавние'
    empty = 'Здесь появится то, что вы ставили'
  } else if (view.kind === 'fav') {
    flat = favs
    heading = 'Избранное'
    empty = 'Отмечайте ассеты звёздочкой — они соберутся здесь'
  } else if (view.kind === 'vibe') {
    const v = VIBES.find((x) => x.id === view.id)
    heading = v?.label ?? ''
    grouped = vibe
    empty = vibe ? 'Для этой подборки в библиотеке пока ничего нет' : ''
  } else if (view.kind === 'biome') {
    flat = objects.filter(([k]) => !view.group || groupOf(k) === view.group).map(biomePick)
    heading = `${biome?.label ?? 'Биом'}${view.group ? ` · ${groupLabel(view.group)}` : ''}`
    empty = biome ? 'Пусто' : 'Набор биома загружается или недоступен'
  } else {
    flat = items.map(libPick)
    heading = `Библиотека${view.section ? ` · ${view.section}${view.sub ? ` / ${view.sub}` : ''}` : ' · всё'}`
    empty = busy ? '' : 'Пусто'
  }
  const first = flat?.[0] ?? grouped?.[0]?.picks[0]
  const isView = (v: CatalogView) => !searching && JSON.stringify(v) === JSON.stringify(view)
  const go = (v: CatalogView) => {
    setQuery('')
    setView(v)
  }
  const navBtn = (v: CatalogView, label: React.ReactNode, count?: number, key?: string) => (
    <button key={key} type="button" className={`se-cat-nav${isView(v) ? ' is-on' : ''}`} onClick={() => go(v)}>
      <span>{label}</span>
      {count !== undefined && <small>{count}</small>}
    </button>
  )

  return (
    <div className={`se-cat-back${dragging ? ' is-dragging' : ''}`} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="se-cat" role="dialog" aria-label="Каталог объектов">
        <header className="se-cat-head">
          <h2>Каталог</h2>
          <label className="se-cat-search">
            <Search aria-hidden="true" />
            <input
              ref={input}
              type="text"
              value={query}
              placeholder="Что поставить? Например: бочка, дуб, факел, сундук…"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && first && choose(first, null)}
              aria-label="Поиск ассетов"
            />
            {query && (
              <button
                type="button"
                className="se-search-x"
                onClick={() => (setQuery(''), input.current?.focus())}
                aria-label="Очистить поиск"
                title="Очистить (Esc)"
              >
                <X aria-hidden="true" />
              </button>
            )}
          </label>
          <button type="button" className="se-win-x" onClick={onClose} aria-label="Закрыть каталог" title="Закрыть (Esc)">
            <X aria-hidden="true" />
          </button>
        </header>
        <div className="se-cat-main">
          <nav className="se-cat-side" aria-label="Разделы каталога">
            <h3>Мои</h3>
            {navBtn(
              { kind: 'recent' },
              <>
                <Clock aria-hidden="true" /> Недавние
              </>,
              recent.length,
            )}
            {navBtn(
              { kind: 'fav' },
              <>
                <Star aria-hidden="true" /> Избранное
              </>,
              favs.length,
            )}
            <h3>Атмосфера</h3>
            {VIBES.map((v) =>
              navBtn(
                { kind: 'vibe', id: v.id },
                <>
                  <v.icon aria-hidden="true" /> {v.label}
                </>,
                undefined,
                v.id,
              ),
            )}
            <h3>Биом{biome ? `: ${biome.label}` : ''}</h3>
            {navBtn({ kind: 'biome', group: null }, 'Все', objects.length)}
            {groups.map(([g, n]) => navBtn({ kind: 'biome', group: g }, groupLabel(g), n, g))}
            <h3>Библиотека</h3>
            {navBtn({ kind: 'library', section: null, sub: null }, 'Всё подряд')}
            {sections.map((s) => (
              <div key={s.id} className="se-cat-sec">
                {navBtn({ kind: 'library', section: s.id, sub: null }, s.id, s.count)}
                {lib?.section === s.id &&
                  s.subs.length > 1 &&
                  s.subs.map((x) => (
                    <button
                      key={x.id}
                      type="button"
                      className={`se-cat-nav is-sub${!searching && lib.sub === x.id ? ' is-on' : ''}`}
                      onClick={() => go({ kind: 'library', section: s.id, sub: x.id })}
                    >
                      <span>{x.id}</span>
                      <small>{x.count}</small>
                    </button>
                  ))}
              </div>
            ))}
          </nav>
          <div
            ref={body}
            className="se-cat-body"
            onScroll={(e) => {
              const el = e.currentTarget
              if ((searching || view.kind === 'library') && el.scrollTop + el.clientHeight > el.scrollHeight - 300) loadMore()
            }}
          >
            <div className="se-cat-title">
              <h3>{heading}</h3>
              {searching && lib?.section && (
                <button
                  type="button"
                  className="se-chip is-on"
                  onClick={() => setView({ kind: 'library', section: null, sub: null })}
                  title="Искать во всей библиотеке"
                >
                  {lib.sub ?? lib.section} ×
                </button>
              )}
            </div>
            {grouped === null && view.kind === 'vibe' && !searching && <p className="se-hint">Собираем подборку…</p>}
            {grouped?.map((g) => (
              <section key={g.label} className="se-cat-group">
                <h4>
                  {g.label} <small>{g.picks.length}</small>
                </h4>
                <div className="se-cat-grid">{g.picks.map(tile)}</div>
              </section>
            ))}
            {flat && <div className="se-cat-grid">{flat.map(tile)}</div>}
            {((flat && !flat.length) || (grouped && !grouped.length)) && empty && <p className="se-hint">{empty}</p>}
            {busy && !!flat?.length && <p className="se-hint">Ещё…</p>}
          </div>
        </div>
        <footer className="se-cat-foot">
          Клик — взять · Ctrl+клик — в россыпь{scatterSet.length ? ` (${scatterSet.length})` : ''} · ☆ — в избранное · перетащите на карту · Enter — первый ·
          Esc — закрыть
        </footer>
      </section>
    </div>
  )
}
