/** Избранное: всё отмеченное звёздочкой, по разделам справочника, и подборки поверх него */
import { useState } from 'react'
import type { MouseEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, Link2, Pencil, Plus, Search, Star, Trash2, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { plural } from '../lib/plural'
import { CollectionPicker } from './CollectionPicker'
import { FavoriteGroups } from './FavoriteGroups'
import { FavoriteStar } from './FavoriteStar'
import { createCollection, patchCollection, removeCollection, toggleInCollection, useFavorites, type Favorite, type FavoriteCollection } from './store'

const countLabel = (n: number) => `${n} ${plural(n, ['запись', 'записи', 'записей'])}`

/** Адрес публичной страницы подборки */
const collectionUrl = (id: string) => `${window.location.origin}/collections/${id}`

export default function FavoritesPage() {
  const { user, ready } = useAuth()
  const { items, loading, error, collections, collectionsReady } = useFavorites()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const active = collections.find((c) => c.id === params.get('c')) ?? null
  const shown = active ? active.items : items

  const pick = (id: string | null) => {
    setParams(id ? { c: id } : {}, { replace: true })
    setQ('')
  }

  const cardActions = (f: Favorite) => (
    <>
      <CollectionPicker compact target={{ kind: f.kind, refId: f.ref_id, meta: { title: f.title, subtitle: f.subtitle, image: f.image } }} />
      {active && (
        <button
          type="button"
          className="fav-star is-compact fav-uncollect"
          aria-label="Убрать из подборки"
          title="Убрать из подборки (звёздочка останется)"
          onClick={(e: MouseEvent) => {
            e.preventDefault()
            e.stopPropagation()
            void toggleInCollection(active.id, f.kind, f.ref_id, f)
          }}
        >
          <X aria-hidden="true" />
        </button>
      )}
      <FavoriteStar compact target={{ kind: f.kind, id: f.ref_id, title: f.title, subtitle: f.subtitle, image: f.image }} />
    </>
  )

  return (
    <section className="fav-page">
      <header className="it-head">
        <h1 className="section-title gold-text">Избранное</h1>
        <p className="it-sub">
          {items.length ? `${countLabel(items.length)} со звёздочкой` : 'Отмечайте звёздочкой заклинания, монстров и предметы — они соберутся здесь'}
        </p>
      </header>

      {ready && !user && (
        <p className="fav-note">
          Сейчас избранное хранится в этом браузере. <Link to="/login">Войдите</Link> — и оно будет одним на телефоне и компьютере, а записи можно будет раскладывать по подборкам.
        </p>
      )}
      {error && <p className="fav-note is-error">{error}</p>}

      {collectionsReady && (
        <CollectionTabs collections={collections} active={active} total={items.length} onPick={pick} />
      )}
      {active && <CollectionBar key={active.id} col={active} onDeleted={() => pick(null)} />}

      {shown.length > 6 && (
        <label className="it-search fav-search">
          <Search aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={active ? 'Найти в подборке' : 'Найти в избранном'} aria-label="Поиск в избранном" />
        </label>
      )}

      {loading && !items.length && <p className="it-note">Загружаем…</p>}

      {!loading && !shown.length && (
        <div className="it-empty">
          <Star aria-hidden="true" />
          {active ? (
            <p>В подборке пока пусто. Откройте запись и нажмите значок подборки рядом со звёздочкой — или разложите записи из «Всего избранного».</p>
          ) : (
            <p>
              Пока пусто. Откройте <Link to="/spells">заклинание</Link> или <Link to="/bestiary">монстра</Link> и нажмите «В избранное».
            </p>
          )}
        </div>
      )}

      <FavoriteGroups items={shown} q={q} actions={cardActions} />
    </section>
  )
}

/** «Всё избранное» и подборки вкладками; последняя — «+ Подборка» */
function CollectionTabs({ collections, active, total, onPick }: { collections: FavoriteCollection[]; active: FavoriteCollection | null; total: number; onPick: (id: string | null) => void }) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const create = async () => {
    const n = name.trim()
    if (!n) return
    const col = await createCollection(n)
    if (col) {
      setName('')
      setAdding(false)
      onPick(col.id)
    }
  }
  return (
    <div className="fav-tabs">
      <div className="it-seg hb-tabs" role="tablist" aria-label="Подборки">
        <button type="button" role="tab" aria-selected={!active} className={!active ? 'is-on' : undefined} onClick={() => onPick(null)}>
          Всё избранное <small>{total}</small>
        </button>
        {collections.map((c) => (
          <button key={c.id} type="button" role="tab" aria-selected={active?.id === c.id} className={active?.id === c.id ? 'is-on' : undefined} onClick={() => onPick(c.id)}>
            {c.shared && <Link2 aria-label="доступна по ссылке" />}
            {c.name} <small>{c.items.length}</small>
          </button>
        ))}
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} title="Новая подборка">
            <Plus aria-hidden="true" /> Подборка
          </button>
        )}
      </div>
      {adding && (
        <form
          className="fav-inline-form"
          onSubmit={(e) => {
            e.preventDefault()
            void create()
          }}
        >
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Например, «Монстры для 3-й главы»" aria-label="Название подборки" />
          <button type="submit" className="it-btn is-main" disabled={!name.trim()}>
            Создать
          </button>
          <button type="button" className="it-btn" onClick={() => setAdding(false)}>
            Отмена
          </button>
        </form>
      )}
    </div>
  )
}

/** Подборка: переименовать, открыть по ссылке, удалить */
function CollectionBar({ col, onDeleted }: { col: FavoriteCollection; onDeleted: () => void }) {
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
    if (window.confirm(`Удалить подборку «${col.name}»? Записи останутся в избранном.`)) {
      void removeCollection(col.id)
      onDeleted()
    }
  }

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
          <button type="submit" className="it-btn is-main" disabled={!name.trim()}>
            <Check aria-hidden="true" /> Сохранить
          </button>
          <button
            type="button"
            className="it-btn"
            onClick={() => {
              setName(col.name)
              setEditing(false)
            }}
          >
            Отмена
          </button>
        </form>
      ) : (
        <h2 className="fav-col-name">
          {col.name} <small>{countLabel(col.items.length)}</small>
        </h2>
      )}
      <div className="fav-col-actions">
        <label className="fav-col-share">
          <input type="checkbox" checked={col.shared} onChange={(e) => void patchCollection(col.id, { shared: e.target.checked })} />
          Доступна по ссылке
        </label>
        {col.shared && (
          <button type="button" className="it-btn" onClick={() => void copyLink()}>
            <Link2 aria-hidden="true" /> {copied ? 'Ссылка скопирована' : 'Скопировать ссылку'}
          </button>
        )}
        {!editing && (
          <button type="button" className="it-btn" onClick={() => setEditing(true)}>
            <Pencil aria-hidden="true" /> Переименовать
          </button>
        )}
        <button type="button" className="it-btn" onClick={remove}>
          <Trash2 aria-hidden="true" /> Удалить
        </button>
      </div>
      {col.shared && <p className="it-note fav-col-hint">Кто откроет ссылку, увидит подборку и сможет сохранить её копию к себе. Снимите галочку — ссылка перестанет работать.</p>}
    </div>
  )
}
