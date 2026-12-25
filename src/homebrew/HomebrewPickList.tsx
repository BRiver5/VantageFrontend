/**
 * Свои записи для вставки в текст (@Embed[homebrew:<id>]): вкладка «Своё» в редакторе базы знаний,
 * глав книги и страниц мира. Книги и миры не встраиваются — только то, что выходит на стол.
 */
import { useEffect, useState, type DragEvent } from 'react'
import type { Homebrew } from '../api'
import { myHomebrewCards as mine } from './pickCache'
import { KIND_ICON } from './kinds'
import { KIND_LABEL } from './model'
import { focusSearch } from '../input/touch'

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').trim()

export function HomebrewPickList({ onPick, dragText }: { onPick: (h: Homebrew) => void; dragText?: (h: Homebrew) => string }) {
  const [items, setItems] = useState<Homebrew[] | null>(null)
  const [error, setError] = useState(false)
  const [q, setQ] = useState('')
  useEffect(() => {
    let alive = true
    mine().then(
      (list) => alive && setItems(list.filter((h) => h.kind !== 'book' && h.kind !== 'setting')),
      () => alive && setError(true),
    )
    return () => {
      alive = false
    }
  }, [])
  const drag = (h: Homebrew) => (e: DragEvent) => {
    if (!dragText) return
    e.dataTransfer.setData('text/plain', dragText(h))
    e.dataTransfer.effectAllowed = 'copy'
  }
  const shown = (items ?? []).filter((h) => norm(h.name).includes(norm(q))).slice(0, 40)
  return (
    <div className="kb-picker">
      <input type="search" value={q} placeholder="Монстр, предмет, заклинание из Мастерской" onChange={(e) => setQ(e.target.value)} autoFocus={focusSearch()} />
      {error && <p className="kb-hint">Не удалось открыть Мастерскую — войдите в аккаунт.</p>}
      {items && !items.length && <p className="kb-hint">В Мастерской пока пусто: создайте монстра или предмет — и вставляйте сюда.</p>}
      <ul className="kb-picker-list">
        {shown.map((h) => {
          const Icon = KIND_ICON[h.kind]
          return (
            <li key={h.id}>
              <button type="button" draggable={!!dragText} onDragStart={drag(h)} onClick={() => onPick(h)} title="Нажмите или перетащите в текст">
                <Icon aria-hidden="true" />
                <b>{h.name}</b>
                <i>{KIND_LABEL[h.kind].one.toLowerCase()}</i>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
