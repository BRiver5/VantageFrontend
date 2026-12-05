/**
 * Поиск существ для инструментов мастера: бестиарий и свои монстры одним списком.
 * Свои (для вошедшего) грузятся один раз и ищутся в браузере; без запроса — показываются сразу.
 */
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { FlaskConical, Loader2, Minus, Plus, Search, Skull } from 'lucide-react'
import { fetchPage, formatCR, imageVariant, listHomebrew, realImage, splitTitle, type Creature } from '../api'
import { useAuth } from '../auth/AuthContext'
import { Img } from '../media'
import { toCreature } from '../homebrew/model'

export function CreaturePicker({ onPick, options, status }: { onPick: (c: Creature, count: number) => void; options?: ReactNode; status?: ReactNode }) {
  const { user } = useAuth()
  const [q, setQ] = useState('')
  const [items, setItems] = useState<Creature[] | null>(null)
  const [mine, setMine] = useState<Creature[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [count, setCount] = useState(1)

  useEffect(() => {
    if (!user) return setMine([])
    let alive = true
    listHomebrew({ kind: 'creature' })
      .then((list) => alive && setMine(list.flatMap((h) => (h.kind === 'creature' ? [toCreature(h.id, h.data)] : []))))
      // сервер без своего контента (не обновлён) — просто без «Моих монстров»
      .catch(() => alive && setMine([]))
    return () => {
      alive = false
    }
  }, [user])

  useEffect(() => {
    const query = q.trim()
    if (query.length < 2) {
      setItems(null)
      setError(null)
      setLoading(false)
      return
    }
    let alive = true
    setLoading(true)
    const t = window.setTimeout(() => {
      fetchPage<Creature>('creatures', { q: query, limit: 15, view: 'card' })
        .then((page) => alive && (setItems(page.items), setError(null)))
        .catch(() => alive && setError('Не удалось загрузить бестиарий'))
        .finally(() => alive && setLoading(false))
    }, 250)
    return () => {
      alive = false
      window.clearTimeout(t)
    }
  }, [q])

  const myHits = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return needle ? mine.filter((c) => c.name.toLowerCase().includes(needle)) : mine
  }, [mine, q])

  const row = (c: Creature, own: boolean) => {
    const img = realImage(c.image_gallery) ?? realImage(c.image_url)
    const { ru, en } = splitTitle(c.name)
    return (
      <li key={c.id}>
        <button type="button" className="it-result" onClick={() => onPick(c, count)} title={`Добавить ${ru}${count > 1 ? ` ×${count}` : ''}`}>
          <span className="it-avatar" aria-hidden="true">
            {img ? <Img src={imageVariant(img, 'low')} alt="" loading="lazy" /> : own ? <FlaskConical /> : <Skull />}
          </span>
          <span className="it-result-text">
            <b>
              {ru}
              {own && <i className="it-own">своё</i>}
            </b>
            <small>
              ПО {formatCR(c.challenge_rating)} · КД {c.ac ?? '—'} · {c.hp} хитов{c.hp_formula ? ` (${c.hp_formula})` : ''}
              {en && <i> · {en}</i>}
            </small>
          </span>
          <Plus className="it-result-add" aria-hidden="true" />
        </button>
      </li>
    )
  }

  return (
    <div className="it-pane">
      <label className="it-search">
        <Search aria-hidden="true" />
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск существ" autoFocus />
        {loading && <Loader2 className="it-spin" aria-hidden="true" />}
      </label>

      <div className="it-opts">
        <span className="it-opts-label">Сколько</span>
        <span className="it-stepper" aria-label="Сколько добавить">
          <button type="button" onClick={() => setCount((n) => Math.max(1, n - 1))} aria-label="Меньше">
            <Minus aria-hidden="true" />
          </button>
          <b>×{count}</b>
          <button type="button" onClick={() => setCount((n) => Math.min(20, n + 1))} aria-label="Больше">
            <Plus aria-hidden="true" />
          </button>
        </span>
        {options}
      </div>

      {status}
      {error && <p className="it-note is-error">{error}</p>}

      {!!myHits.length && (
        <>
          <h3 className="it-pane-title">Мои монстры</h3>
          <ul className="it-results">{myHits.map((c) => row(c, true))}</ul>
        </>
      )}

      {items === null && !error && (
        <p className="it-note">
          Введите хотя бы две буквы — найдём в бестиарии.
          {user && !mine.length && (
            <>
              {' '}
              Своих монстров можно <Link to="/homebrew/new/creature">создать</Link>.
            </>
          )}
        </p>
      )}
      {items?.length === 0 && !myHits.length && <p className="it-note">Ничего не нашлось.</p>}
      {!!items?.length && (
        <>
          {!!myHits.length && <h3 className="it-pane-title">Бестиарий</h3>}
          <ul className="it-results">{items.map((c) => row(c, false))}</ul>
        </>
      )}
    </div>
  )
}
