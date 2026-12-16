/** Сообщество: шапка — «Лента», раздел с шевроном, меню выбора, поиск. */
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Search, X } from 'lucide-react'

import type { HomebrewKind } from '../../api'
import { useDismiss } from '../../input/useDismiss'
import { writeString } from '../../lib/storage'
import { KINDS, LAST_SECTION, labelOf, storedSection, type SectionId } from './model'

/* ---------- шапка: «Лента» и раздел с шевроном ---------- */

export function SectionSwitch({ section, onPick }: { section: SectionId; onPick: (s: SectionId) => void }) {
  const [last, setLast] = useState<HomebrewKind>(storedSection)
  useEffect(() => {
    if (section === 'feed') return
    setLast(section)
    writeString(LAST_SECTION, section)
  }, [section])
  const cur = section === 'feed' ? last : section
  return (
    <nav className="cmty-switch" aria-label="Раздел">
      <button
        type="button"
        className={`cmty-switch-btn${section === 'feed' ? ' is-on' : ''}`}
        aria-current={section === 'feed' ? 'page' : undefined}
        onClick={() => onPick('feed')}
      >
        Лента
      </button>
      <PickMenu label={labelOf(cur)} on={section !== 'feed'} onLabel={() => onPick(cur)} options={KINDS} value={section} onPick={onPick} />
    </nav>
  )
}

/** Слово-переключатель с шевроном: по слову — перейти, по шеврону — выбрать другое */
export function PickMenu({
  label,
  on,
  onLabel,
  options,
  value,
  onPick,
}: {
  label: string
  on: boolean
  onLabel?: () => void
  options: { id: SectionId; label: string }[]
  value: SectionId
  onPick: (s: SectionId) => void
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  useDismiss(box, () => setOpen(false), { enabled: open })
  return (
    <span className={`cmty-pick${open ? ' is-open' : ''}`} ref={box}>
      <button
        type="button"
        className={`cmty-switch-btn${on ? ' is-on' : ''}`}
        aria-current={on ? 'page' : undefined}
        onClick={() => (onLabel && !on ? onLabel() : setOpen((v) => !v))}
      >
        {label}
      </button>
      <button type="button" className="cmty-pick-chev" aria-haspopup="menu" aria-expanded={open} aria-label="Другой раздел" onClick={() => setOpen((v) => !v)}>
        <ChevronDown aria-hidden="true" />
      </button>
      {open && (
        <span className="cmty-pick-list" role="menu">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="menuitemradio"
              aria-checked={value === o.id}
              className={value === o.id ? 'is-on' : undefined}
              onClick={() => {
                setOpen(false)
                onPick(o.id)
              }}
            >
              {o.label}
            </button>
          ))}
        </span>
      )}
    </span>
  )
}

/** Поиск — значком; по клику раскрывается в поле */
export function SearchToggle({ q, onChange }: { q: string; onChange: (q: string) => void }) {
  const [open, setOpen] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])
  if (!open && !q)
    return (
      <button type="button" className="cmty-icon" onClick={() => setOpen(true)} aria-label="Поиск" title="Поиск">
        <Search aria-hidden="true" />
      </button>
    )
  return (
    <label className="cmty-search">
      <Search aria-hidden="true" />
      <input
        ref={input}
        value={q}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => !q && setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onChange('')
            setOpen(false)
          }
        }}
        placeholder="Поиск по названию"
        aria-label="Поиск по названию"
      />
      {q && (
        <button
          type="button"
          onClick={() => {
            onChange('')
            setOpen(false)
          }}
          aria-label="Очистить поиск"
        >
          <X aria-hidden="true" />
        </button>
      )}
    </label>
  )
}
