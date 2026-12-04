import { useEffect, useMemo, useState } from 'react'
import { Check, ExternalLink, Heart, Plus, Shield } from 'lucide-react'
import { ApiError } from '../../../api'
import { listHomebrew, type HomebrewOf } from '../../../api/userContent'
import { toCreature } from '../../../homebrew/model'
import { useRoom } from '../../RoomProvider'
import { addCreatures } from '../../roomsApi'
import { errText, Hex } from '../parts'

type Mine = HomebrewOf<'creature'>

/** Свои монстры мастера из библиотеки homebrew: добавляются снимком, как «своё существо» */
export function LibraryCreatures({ q, count }: { q: string; count: number }) {
  const { roomId } = useRoom()
  const [items, setItems] = useState<Mine[] | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [added, setAdded] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    listHomebrew({ kind: 'creature' })
      .then((list) => alive && setItems(list.filter((h): h is Mine => h.kind === 'creature')))
      .catch((e: unknown) => {
        if (!alive) return
        setItems([])
        setFailed(e instanceof ApiError && e.status === 401 ? 'Войдите, чтобы видеть своих монстров.' : 'Библиотека своих монстров пока недоступна.')
      })
    return () => {
      alive = false
    }
  }, [])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (items ?? []).filter((h) => !needle || h.data.name.toLowerCase().includes(needle))
  }, [items, q])

  const add = async (h: Mine) => {
    setBusy(h.id)
    setError(null)
    try {
      await addCreatures(roomId, { snapshot: toCreature(h.id, h.data), count, image_url: h.data.image ?? null, on_screen_only: true })
      setAdded(h.id)
      setTimeout(() => setAdded((a) => (a === h.id ? null : a)), 900)
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <p className="tb-hint sc-lib-note">
        <a className="sc-lib-new" href="/homebrew/new/creature" target="_blank" rel="noopener noreferrer">
          <ExternalLink aria-hidden="true" /> Создать своего монстра
        </a>
      </p>
      {error && <p className="tb-err">{error}</p>}
      {items === null && <p className="tb-hint">Открываем библиотеку…</p>}
      {failed && <p className="tb-hint">{failed}</p>}
      {items !== null && !failed && items.length === 0 && <p className="tb-hint">В библиотеке пока нет своих монстров.</p>}
      {items !== null && items.length > 0 && shown.length === 0 && <p className="tb-hint">Никого не нашли.</p>}
      <ul className="sc-beasts">
        {shown.map((h) => {
          const d = h.data
          return (
            <li key={h.id}>
              <button type="button" className={added === h.id ? 'is-added' : ''} disabled={busy === h.id} title="Добавить за ширму" onClick={() => void add(h)}>
                <Hex plain={d.image ?? null} name={d.name} tone="enemy" />
                <span className="sc-beast-text">
                  <b>{d.name}</b>
                  <i>{[d.creature_type, d.challenge_rating != null ? `ПО ${d.challenge_rating}` : null].filter(Boolean).join(' · ')}</i>
                  <i className="sc-beast-nums">
                    <Shield aria-hidden="true" /> {d.ac}
                    <Heart aria-hidden="true" /> {d.hp}
                  </i>
                </span>
                <span className="sc-beast-add" aria-hidden="true">
                  {added === h.id ? <Check /> : <Plus />}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
