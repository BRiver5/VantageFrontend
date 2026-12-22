/** Подборка по ссылке: только чтение, «Сохранить к себе» — копия в свои подборки */
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Lock, Search } from 'lucide-react'
import { getCollection, type FavoriteCollection } from '../api/userContent'
import { useAuth } from '../auth/AuthContext'
import { plural } from '../lib/plural'
import { FavoriteGroups } from './FavoriteGroups'
import { FavoriteStar } from './FavoriteStar'
import { saveCollectionCopy } from './store'
import { useAsync } from '../hooks/useAsync'
import { Button, TextField } from '../ui/kit'

export default function CollectionPage() {
  const { id = '' } = useParams<{ id: string }>()
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [col, setCol] = useState<FavoriteCollection | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [q, setQ] = useState('')

  useAsync(
    [id, ready, user?.id],
    () => {
      if (!ready) return
      setError(null)
      return getCollection(id)
    },
    setCol,
    (e: unknown) => setError(e instanceof Error ? e.message : 'Подборка недоступна'),
  )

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
      <header className="fav-head">
        <h1>{col.name}</h1>
        <span className="fav-count">
          подборка{col.owner_name ? ` · ${col.owner_name}` : ''} · {n} {plural(n, ['запись', 'записи', 'записей'])}
        </span>
        {n > 6 && (
          <TextField
            className="fav-find"
            size="sm"
            icon={<Search aria-hidden="true" />}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Найти в подборке"
            aria-label="Поиск в подборке"
          />
        )}
      </header>
      {col.description && <p className="fav-desc">{col.description}</p>}
      {error && <p className="fav-guest is-error">{error}</p>}

      <p className="fav-col-cta">
        {col.is_mine ? (
          <Link to={`/favorites?c=${col.id}`}>Это ваша подборка: открыть в избранном</Link>
        ) : user ? (
          <Button variant="link" disabled={saving} onClick={() => void save()}>
            {saving ? 'Сохраняем…' : 'Сохранить к себе'}
          </Button>
        ) : (
          <>
            <Link to="/login">Войдите</Link>, чтобы сохранить подборку к себе.
          </>
        )}
      </p>

      {!n && <p className="fav-empty">В подборке пока пусто.</p>}
      <FavoriteGroups
        items={col.items}
        q={q}
        actions={(f) => <FavoriteStar compact target={{ kind: f.kind, id: f.ref_id, title: f.title, subtitle: f.subtitle, image: f.image }} />}
      />
    </section>
  )
}
