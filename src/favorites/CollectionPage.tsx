/** Подборка по ссылке: только чтение, «Сохранить к себе» — копия в свои подборки */
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Copy, FolderOpen, Lock, Search } from 'lucide-react'
import { getCollection, type FavoriteCollection } from '../api/userContent'
import { useAuth } from '../auth/AuthContext'
import { plural } from '../lib/plural'
import { FavoriteGroups } from './FavoriteGroups'
import { FavoriteStar } from './FavoriteStar'
import { saveCollectionCopy } from './store'

export default function CollectionPage() {
  const { id = '' } = useParams<{ id: string }>()
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [col, setCol] = useState<FavoriteCollection | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [q, setQ] = useState('')

  useEffect(() => {
    if (!ready) return
    let on = true
    setError(null)
    getCollection(id)
      .then((c) => on && setCol(c))
      .catch((e: unknown) => on && setError(e instanceof Error ? e.message : 'Подборка недоступна'))
    return () => {
      on = false
    }
  }, [id, ready, user?.id])

  const save = async () => {
    setSaving(true)
    try {
      const mine = await saveCollectionCopy(id)
      navigate(`/favorites?c=${mine.id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось сохранить подборку')
      setSaving(false)
    }
  }

  if (error && !col)
    return (
      <section className="fav-page">
        <Link to="/" className="back-link">
          <ArrowLeft aria-hidden="true" /> на главную
        </Link>
        <div className="it-empty">
          <Lock aria-hidden="true" />
          <p>{error}</p>
        </div>
      </section>
    )
  if (!col) return <p className="status-line">Открываем…</p>

  const n = col.items.length
  return (
    <section className="fav-page">
      <header className="it-head">
        <h1 className="section-title gold-text">{col.name}</h1>
        <p className="it-sub">
          Подборка{col.owner_name ? ` · ${col.owner_name}` : ''} · {n} {plural(n, ['запись', 'записи', 'записей'])}
        </p>
      </header>
      {col.description && <p className="fav-note">{col.description}</p>}
      {error && <p className="fav-note is-error">{error}</p>}

      <div className="fav-col-cta">
        {col.is_mine ? (
          <Link to={`/favorites?c=${col.id}`} className="it-btn is-main">
            <FolderOpen aria-hidden="true" /> Это ваша подборка — открыть в избранном
          </Link>
        ) : user ? (
          <button type="button" className="it-btn is-main" disabled={saving} onClick={() => void save()}>
            <Copy aria-hidden="true" /> {saving ? 'Сохраняем…' : 'Сохранить к себе'}
          </button>
        ) : (
          <p className="fav-note">
            <Link to="/login">Войдите</Link>, чтобы сохранить подборку к себе: её записи появятся в вашем избранном.
          </p>
        )}
      </div>

      {n > 6 && (
        <label className="it-search fav-search">
          <Search aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти в подборке" aria-label="Поиск в подборке" />
        </label>
      )}
      {!n && <p className="it-note fav-none">В подборке пока пусто.</p>}
      <FavoriteGroups items={col.items} q={q} actions={(f) => <FavoriteStar compact target={{ kind: f.kind, id: f.ref_id, title: f.title, subtitle: f.subtitle, image: f.image }} />} />
    </section>
  )
}
