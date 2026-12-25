/** Лента и Мастерская: общая шапка (два заголовка, поиск, «Создать») и список разделов. */
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LogIn, Search, X } from 'lucide-react'

import { useAuth } from '../../auth/AuthContext'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { IconButton, TextField, buttonClass } from '../../ui/kit'
import { CreateMenu } from '../CreateMenu'
import { KINDS, type Scope, type SectionId } from './model'

const PHONE = '(max-width: 760px)'

export function CmtyHead({ scope, q, onSearch }: { scope: Scope; q?: string; onSearch?: (q: string) => void }) {
  const { user } = useAuth()
  const word = (to: string, label: string, on: boolean) => (
    <Link to={to} className={`cmty-word${on ? ' is-on' : ''}`} aria-current={on ? 'page' : undefined}>
      {label}
    </Link>
  )
  return (
    <header className="cmty-head">
      <nav className="cmty-words" aria-label="Сообщество">
        {word('/feed', 'Лента', scope === 'community')}
        {word('/homebrew', 'Мастерская', scope === 'mine')}
      </nav>
      <span className="cmty-head-end">
        {onSearch && <SearchBox q={q ?? ''} onChange={onSearch} />}
        {user ? (
          <CreateMenu />
        ) : (
          <Link to="/login" className={buttonClass({ variant: 'frame' })}>
            <LogIn aria-hidden="true" /> Войти
          </Link>
        )}
      </span>
    </header>
  )
}

/** Разделы: на широком экране столбцом, на телефоне строкой, которую листают вбок */
export function SectionNav({
  first,
  section,
  counts,
  onPick,
}: {
  first: string
  section: SectionId
  counts?: Partial<Record<SectionId, number>>
  onPick: (s: SectionId) => void
}) {
  const list = useRef<HTMLElement>(null)
  // выбранный раздел виден и тогда, когда строка не помещается
  useEffect(() => {
    const el = list.current
    const on = el?.querySelector<HTMLElement>('.is-on')
    if (el && on && el.scrollWidth > el.clientWidth) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2 })
  }, [section])
  return (
    <nav className="cmty-nav" aria-label="Раздел" ref={list}>
      {[{ id: 'feed' as const, label: first }, ...KINDS].map((k) => (
        <button
          key={k.id}
          type="button"
          className={`cmty-nav-item${section === k.id ? ' is-on' : ''}`}
          aria-current={section === k.id ? 'true' : undefined}
          onClick={() => onPick(k.id)}
        >
          {k.label}
          {!!counts?.[k.id] && <small>{counts[k.id]}</small>}
        </button>
      ))}
    </nav>
  )
}

/** Поиск: поле; на телефоне — значок, который раскрывается в поле */
function SearchBox({ q, onChange }: { q: string; onChange: (q: string) => void }) {
  const phone = useMediaQuery(PHONE)
  const [open, setOpen] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])
  if (phone && !open && !q)
    return (
      <IconButton shape="bare" label="Поиск" onClick={() => setOpen(true)}>
        <Search aria-hidden="true" />
      </IconButton>
    )
  const clear = () => {
    onChange('')
    setOpen(false)
  }
  return (
    <TextField
      ref={input}
      look="plain"
      className="cmty-search"
      icon={<Search aria-hidden="true" />}
      value={q}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => !q && setOpen(false)}
      onKeyDown={(e) => e.key === 'Escape' && clear()}
      placeholder="Поиск"
      aria-label="Поиск по названию"
      end={
        q && (
          <IconButton shape="bare" label="Очистить поиск" onClick={clear}>
            <X aria-hidden="true" />
          </IconButton>
        )
      }
    />
  )
}
