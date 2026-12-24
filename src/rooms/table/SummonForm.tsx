/** Кем станет призыв: поиск существа в бестиарии */
import { useEffect, useState } from 'react'
import { fetchPage } from '../../api'
import { useDelayedEffect } from '../../hooks/useDelayedEffect'
import { Button, TextField } from '../../ui/kit'

/** Форма призыва: существо из бестиария. Без выбора сервер возьмёт простой статблок из механики */
export function SummonForm({ hint, value, onChange }: { hint?: string; value: { id: string; name: string } | null; onChange: (v: { id: string; name: string } | null) => void }) {
  const [q, setQ] = useState('')
  const [found, setFound] = useState<{ id: string; name: string; challenge_rating?: string | number | null }[]>([])
  useEffect(() => {
    if (!q.trim()) setFound([])
  }, [q])
  useDelayedEffect(250, [q], () => {
    const query = q.trim()
    if (!query) return
    let on = true
    fetchPage<{ id: string; name: string; challenge_rating?: string | number | null }>('creatures', { q: query, limit: 8 }).then(
      (r) => on && setFound(r.items),
      () => on && setFound([]),
    )
    return () => {
      on = false
    }
  })
  if (value) {
    return (
      <div className="sp-form is-set">
        <span>Форма: <b>{value.name}</b></span>
        <Button variant="quiet" onClick={() => onChange(null)}>
          сменить
        </Button>
      </div>
    )
  }
  return (
    <div className="sp-form">
      <span>Форма призыва{hint ? ` (${hint})` : ''}</span>
      <TextField look="plain" size="sm" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Существо из бестиария…" aria-label="Форма призыва" />
      {found.length > 0 && (
        <ul>
          {found.map((c) => (
            <li key={c.id}>
              <button type="button" className="sp-found-item" onClick={() => onChange({ id: c.id, name: c.name })}>
                {c.name}
                {c.challenge_rating != null && <i> · ПО {c.challenge_rating}</i>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
