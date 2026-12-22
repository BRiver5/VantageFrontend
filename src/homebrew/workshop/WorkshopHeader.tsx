/** Сообщество: шапка — «Лента», раздел с шевроном, меню выбора, поиск. */
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Search, X } from 'lucide-react'

import type { HomebrewKind } from '../../api'
import { writeString } from '../../lib/storage'
import { IconButton, Menu, MenuItem, TextField } from '../../ui/kit'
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
  return (
    <span className="cmty-pick">
      <Menu
        label="Раздел"
        trigger={({ open, toggle }) => (
          <>
            <button
              type="button"
              className={`cmty-switch-btn${on ? ' is-on' : ''}`}
              aria-current={on ? 'page' : undefined}
              onClick={() => (onLabel && !on ? onLabel() : toggle())}
            >
              {label}
            </button>
            <IconButton label="Другой раздел" on={open} aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
              <ChevronDown aria-hidden="true" />
            </IconButton>
          </>
        )}
      >
        {options.map((o) => (
          <MenuItem key={o.id} checked={value === o.id} onClick={() => onPick(o.id)}>
            {o.label}
          </MenuItem>
        ))}
      </Menu>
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
      <IconButton label="Поиск" onClick={() => setOpen(true)}>
        <Search aria-hidden="true" />
      </IconButton>
    )
  return (
    <TextField
      ref={input}
      look="plain"
      size="sm"
      className="cmty-search"
      icon={<Search aria-hidden="true" />}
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
      end={
        q && (
          <IconButton
            label="Очистить поиск"
            onClick={() => {
              onChange('')
              setOpen(false)
            }}
          >
            <X aria-hidden="true" />
          </IconButton>
        )
      }
    />
  )
}
