/** Избранное: всё отмеченное звёздочкой, по разделам справочника */
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Star } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { imageVariant } from '../api/media'
import { Img } from '../media'
import { plural } from '../lib/plural'
import { FavoriteStar } from './FavoriteStar'
import { FAVORITE_KINDS, favoriteKind } from './kinds'
import { useFavorites } from './store'

export default function FavoritesPage() {
  const { user, ready } = useAuth()
  const { items, loading, error } = useFavorites()
  const [q, setQ] = useState('')

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const shown = needle ? items.filter((f) => `${f.title} ${f.subtitle}`.toLowerCase().includes(needle)) : items
    const known = FAVORITE_KINDS.map((k) => ({ ...k, items: shown.filter((f) => f.kind === k.kind) }))
    // раздел, которого фронт не знает (добавлен позже) — не теряем, показываем в конце
    const rest = shown.filter((f) => !favoriteKind(f.kind))
    return [...known, ...(rest.length ? [{ kind: '_other', label: 'Другое', icon: Star, href: (id: string) => `/${id}`, items: rest }] : [])].filter(
      (g) => g.items.length,
    )
  }, [items, q])

  return (
    <section className="fav-page">
      <header className="it-head">
        <h1 className="section-title gold-text">Избранное</h1>
        <p className="it-sub">
          {items.length ? `${items.length} ${plural(items.length, ['запись', 'записи', 'записей'])} со звёздочкой` : 'Отмечайте звёздочкой заклинания, монстров и предметы — они соберутся здесь'}
        </p>
      </header>

      {ready && !user && (
        <p className="fav-note">
          Сейчас избранное хранится в этом браузере. <Link to="/login">Войдите</Link> — и оно будет одним на телефоне и компьютере.
        </p>
      )}
      {error && <p className="fav-note is-error">{error}</p>}

      {items.length > 6 && (
        <label className="it-search fav-search">
          <Search aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти в избранном" aria-label="Поиск в избранном" />
        </label>
      )}

      {loading && !items.length && <p className="it-note">Загружаем…</p>}

      {!loading && !items.length && (
        <div className="it-empty">
          <Star aria-hidden="true" />
          <p>
            Пока пусто. Откройте <Link to="/spells">заклинание</Link> или <Link to="/bestiary">монстра</Link> и нажмите «В избранное».
          </p>
        </div>
      )}

      {groups.map((g) => {
        const Icon = g.icon
        return (
          <section key={g.kind} className="fav-group">
            <h2 className="fav-group-title">
              <Icon aria-hidden="true" /> {g.label} <small>{g.items.length}</small>
            </h2>
            <ul className="fav-grid">
              {g.items.map((f) => (
                <li key={`${f.kind}:${f.ref_id}`}>
                  <Link to={g.href(f.ref_id)} className="fav-card">
                    <span className="it-avatar" aria-hidden="true">
                      {f.image ? <Img src={imageVariant(f.image, 'low')} alt="" loading="lazy" /> : <Icon />}
                    </span>
                    <span className="it-result-text">
                      <b>{f.title || 'Без названия'}</b>
                      {f.subtitle && <small>{f.subtitle}</small>}
                    </span>
                    <FavoriteStar compact target={{ kind: f.kind, id: f.ref_id, title: f.title, subtitle: f.subtitle, image: f.image }} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </section>
  )
}
