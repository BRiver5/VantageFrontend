/**
 * Избранное: всё отмеченное звёздочкой и подборки поверх него. Слева подборки и разделы строками
 * (раздел — фильтр), справа записи строками по разделам справочника. ?c= — подборка, ?k= — раздел.
 */
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { plural } from '../lib/plural'
import { CollectionPicker } from './CollectionPicker'
import { FavoriteGroups, groupFavorites } from './FavoriteGroups'
import { childrenOf, countDescendants, isInside, pathTo } from './folders'
import { Crumbs, FolderRows, FolderTree, NewFolder } from './FolderTree'
import { FavoriteStar } from './FavoriteStar'
import { favoriteKind } from './kinds'
import { moveCollection, patchCollection, removeCollection, toggleInCollection, useFavorites, type Favorite, type FavoriteCollection } from './store'

const OPEN_KEY = 'vantage.favorites.open'
function readOpen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

const countLabel = (n: number) => `${n} ${plural(n, ['запись', 'записи', 'записей'])}`

/** Адрес публичной страницы подборки */
const collectionUrl = (id: string) => `${window.location.origin}/collections/${id}`

export default function FavoritesPage() {
  const { user, ready } = useAuth()
  const { items, loading, error, collections, collectionsReady } = useFavorites()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const active = collections.find((c) => c.id === params.get('c')) ?? null
  const scope = active ? active.items : items
  const kinds = useMemo(() => groupFavorites(scope), [scope])
  const kind = kinds.some((g) => g.kind === params.get('k')) ? params.get('k') : null
  const shown = kind ? scope.filter((f) => (kind === '_other' ? !favoriteKind(f.kind) : f.kind === kind)) : scope

  const [opened, setOpened] = useState<string[]>(readOpen)
  const openSet = useMemo(() => new Set([...opened, ...(active ? pathTo(collections, active.id).map((c) => c.id) : [])]), [opened, active, collections])
  const toggleOpen = (id: string) => {
    const next = openSet.has(id) ? [...openSet].filter((x) => x !== id) : [...openSet, id]
    setOpened(next)
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify(next))
    } catch {
      /* приватный режим */
    }
  }

  const go = (c: string | null, k: string | null) => {
    const next: Record<string, string> = {}
    if (c) next.c = c
    if (k) next.k = k
    setParams(next, { replace: true })
  }
  const pick = (id: string | null) => {
    go(id, null)
    setQ('')
  }

  const rowActions = (f: Favorite) => (
    <>
      <CollectionPicker compact target={{ kind: f.kind, refId: f.ref_id, meta: { title: f.title, subtitle: f.subtitle, image: f.image } }} />
      {active && (
        <button
          type="button"
          className="fav-star is-compact fav-uncollect"
          aria-label="Убрать из подборки"
          title="Убрать из подборки (звёздочка останется)"
          onClick={() => void toggleInCollection(active.id, f.kind, f.ref_id, f)}
        >
          <X aria-hidden="true" />
        </button>
      )}
      <FavoriteStar compact target={{ kind: f.kind, id: f.ref_id, title: f.title, subtitle: f.subtitle, image: f.image }} />
    </>
  )

  const rail = collectionsReady || kinds.length > 1
  return (
    <section className="fav-page">
      <header className="fav-head">
        <h1>Избранное</h1>
        {items.length > 0 && <span className="fav-count">{countLabel(items.length)}</span>}
        {scope.length > 6 && (
          <label className="fav-find">
            <Search aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={active ? 'Найти в подборке' : 'Найти'} aria-label="Поиск в избранном" />
          </label>
        )}
      </header>

      {ready && !user && (
        <p className="fav-guest">
          Избранное хранится в этом браузере. <Link to="/login">Войдите</Link>, чтобы оно было на всех устройствах и раскладывалось по подборкам.
        </p>
      )}
      {error && <p className="fav-guest is-error">{error}</p>}

      <div className={`fav-layout${rail ? '' : ' is-single'}`}>
        {rail && (
          <aside className="fav-rail">
            {collectionsReady && (
              <FolderTree cols={collections} active={active?.id ?? null} total={items.length} open={openSet} onToggle={toggleOpen} onPick={pick} />
            )}
            {kinds.length > 1 && (
              <nav aria-label="Разделы" className="fav-kinds">
                <h3>Разделы</h3>
                <ul>
                  {kinds.map((g) => (
                    <li key={g.kind}>
                      <button
                        type="button"
                        className={kind === g.kind ? 'is-on' : undefined}
                        aria-pressed={kind === g.kind}
                        onClick={() => go(active?.id ?? null, kind === g.kind ? null : g.kind)}
                      >
                        <span>{g.label}</span>
                        <small>{g.items.length}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </aside>
        )}

        <div className="fav-main">
          {active && <Crumbs cols={collections} id={active.id} onPick={pick} />}
          {active && <CollectionBar key={active.id} col={active} cols={collections} onPick={pick} />}
          {collectionsReady && !kind && !q.trim() && <FolderRows cols={collections} parent={active?.id ?? null} onPick={pick} />}
          {loading && !items.length && <p className="fav-empty">Загружаем…</p>}
          {!loading && !shown.length && !(active && childrenOf(collections, active.id).length) && (
            <p className="fav-empty">
              {active ? (
                'В папке пусто. Перетащите сюда записи или папки — или добавьте значком папки рядом со звёздочкой.'
              ) : (
                <>
                  Пусто. Звёздочка есть у каждого <Link to="/spells">заклинания</Link>, <Link to="/bestiary">монстра</Link> и <Link to="/items">предмета</Link>.
                </>
              )}
            </p>
          )}
          <FavoriteGroups items={shown} q={q} actions={rowActions} dragFrom={collectionsReady ? (active?.id ?? null) : undefined} />
        </div>
      </div>
    </section>
  )
}

/** Папка: открыть по ссылке, новая внутри, переименовать, переложить, удалить */
function CollectionBar({ col, cols, onPick }: { col: FavoriteCollection; cols: FavoriteCollection[]; onPick: (id: string | null) => void }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(col.name)
  const [copied, setCopied] = useState(false)

  const rename = async () => {
    const n = name.trim()
    if (n && n !== col.name && !(await patchCollection(col.id, { name: n }))) return
    setEditing(false)
  }
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(collectionUrl(col.id))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Ссылка на подборку', collectionUrl(col.id))
    }
  }
  const remove = () => {
    const inner = countDescendants(cols, col.id)
    const note = inner ? ' Вложенные папки поднимутся на её место.' : ''
    if (window.confirm(`Удалить папку «${col.name}»? Записи останутся в избранном.${note}`)) {
      void removeCollection(col.id)
      onPick(col.parent_id ?? null)
    }
  }
  // переложить без мыши (телефон): все папки, кроме этой и вложенных в неё
  const targets = flatTree(cols).filter((t) => !isInside(cols, t.col.id, col.id))

  return (
    <div className="fav-col-bar">
      {editing ? (
        <form
          className="fav-inline-form"
          onSubmit={(e) => {
            e.preventDefault()
            void rename()
          }}
        >
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-label="Название подборки" />
          <button type="submit" className="fav-text-btn" disabled={!name.trim()}>
            Сохранить
          </button>
          <button
            type="button"
            className="fav-text-btn"
            onClick={() => {
              setName(col.name)
              setEditing(false)
            }}
          >
            Отмена
          </button>
        </form>
      ) : (
        <h2 className="fav-col-name">{col.name}</h2>
      )}
      <div className="fav-col-actions">
        <label className="fav-col-share">
          <input type="checkbox" checked={col.shared} onChange={(e) => void patchCollection(col.id, { shared: e.target.checked })} />
          По ссылке
        </label>
        {col.shared && (
          <button type="button" className="fav-text-btn" onClick={() => void copyLink()} title="Кто откроет ссылку, сможет сохранить копию подборки к себе">
            {copied ? 'Скопировано' : 'Скопировать ссылку'}
          </button>
        )}
        <NewFolder parent={col.id} onCreated={onPick} label="Папка внутри" className="fav-text-btn" />
        {!editing && (
          <button type="button" className="fav-text-btn" onClick={() => setEditing(true)}>
            Переименовать
          </button>
        )}
        <label className="fav-move">
          <span>Переложить в</span>
          <select value={col.parent_id ?? ''} onChange={(e) => void moveCollection(col.id, e.target.value || null, 'in')} aria-label="Переложить в папку">
            <option value="">корень</option>
            {targets.map((t) => (
              <option key={t.col.id} value={t.col.id}>
                {'\u2003'.repeat(t.depth)}
                {t.col.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="fav-text-btn is-danger" onClick={remove}>
          Удалить
        </button>
      </div>
    </div>
  )
}

/** Все папки по порядку дерева, с глубиной — для списка «Переложить в» */
function flatTree(cols: FavoriteCollection[], parent: string | null = null, depth = 0): { col: FavoriteCollection; depth: number }[] {
  return childrenOf(cols, parent).flatMap((c) => [{ col: c, depth }, ...flatTree(cols, c.id, depth + 1)])
}
