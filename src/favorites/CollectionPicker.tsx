/** «Добавить в подборку»: маленькое меню у звёздочки и у карточек избранного */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { Check, FolderPlus, Plus } from 'lucide-react'
import { collectionsWith, createCollection, toggleInCollection, useFavorites, type FavoriteMeta } from './store'

export type PickerTarget = { kind: string; refId: string; meta: FavoriteMeta }

/** Кнопка с меню подборок. Только для вошедших: подборки хранятся в аккаунте */
export function CollectionPicker({ target, compact = false }: { target: PickerTarget; compact?: boolean }) {
  const { account, collectionsReady } = useFavorites()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!account || !collectionsReady) return null

  // меню бывает внутри ссылки-карточки: клики по нему не должны открывать запись
  const stop = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  return (
    <span className="fav-pick" ref={box} onClick={stop}>
      <button
        type="button"
        className={`fav-star fav-pick-btn${compact ? ' is-compact' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Добавить в подборку"
        title="Добавить в подборку"
        onClick={() => setOpen((o) => !o)}
      >
        <FolderPlus aria-hidden="true" />
      </button>
      {open && <CollectionMenu target={target} onDone={() => setOpen(false)} />}
    </span>
  )
}

function CollectionMenu({ target, onDone }: { target: PickerTarget; onDone: () => void }) {
  const { collections } = useFavorites()
  const inside = useMemo(() => collectionsWith(collections, target.kind, target.refId), [collections, target.kind, target.refId])
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  const create = async () => {
    const n = name.trim()
    if (!n || busy) return
    setBusy(true)
    const col = await createCollection(n, target)
    setBusy(false)
    if (col) setName('')
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      void create()
    }
  }

  return (
    <div className="fav-pick-menu" role="menu" aria-label="Подборки">
      <p className="fav-pick-head">Добавить в подборку</p>
      {collections.length ? (
        <ul className="fav-pick-list">
          {collections.map((c) => {
            const on = inside.has(c.id)
            return (
              <li key={c.id}>
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={on}
                  className={on ? 'is-on' : ''}
                  onClick={() => void toggleInCollection(c.id, target.kind, target.refId, target.meta)}
                >
                  <span className="fav-pick-check" aria-hidden="true">
                    {on && <Check />}
                  </span>
                  <span className="fav-pick-name">{c.name}</span>
                  <small>{c.items.length}</small>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="fav-pick-empty">Подборок пока нет — назовите первую.</p>
      )}
      <div className="fav-pick-new">
        <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={onKey} maxLength={80} placeholder="Новая подборка" aria-label="Название новой подборки" />
        <button type="button" disabled={!name.trim() || busy} onClick={() => void create()} aria-label="Создать подборку" title="Создать подборку">
          <Plus aria-hidden="true" />
        </button>
      </div>
      <Link to="/favorites" className="fav-pick-all" onClick={onDone}>
        Все подборки
      </Link>
    </div>
  )
}
