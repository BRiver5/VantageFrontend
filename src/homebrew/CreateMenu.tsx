/**
 * «Создать» — колода арочных карт: что выковать. Над колодой — строка названия-гравировка,
 * под колодой — подпись выбранной карты. Та же колода — пустое состояние «Мастерской».
 * Клавиши: N — открыть, 1–9 — выбрать карту, Enter в названии — подсвеченная карта (монстр).
 * Те же пункты — в палитре Ctrl+K.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Plus, X } from 'lucide-react'
import type { HomebrewKind } from '../api'
import { setPaletteCommands } from '../search/paletteCommands'
import { useKeybinding } from '../input/useKeybinding'
import { ArchFrame, Flourish, OrnateTitle } from '../ui/Ornate'
import { KIND_HINT, KIND_ICON, KIND_SHORT } from './kinds'
import { KIND_GROUPS, KIND_LABEL, newPath } from './model'

/** Набирают ли сейчас текст: тогда N и цифры — это буквы, а не команды */
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

const DECK: HomebrewKind[] = KIND_GROUPS.flatMap((g) => g.kinds)

/** Колода видов. onDone — закрыть окно после выбора */
export function ForgeDeck({ autoFocus = false, onDone }: { autoFocus?: boolean; onDone?: () => void }) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [active, setActive] = useState<HomebrewKind>('creature')

  const go = (k: HomebrewKind) => {
    onDone?.()
    navigate(newPath(k, name))
  }
  const goRef = useRef(go)
  useEffect(() => {
    goRef.current = go
  })

  // 1–9 — карта по номеру
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return
      const n = Number(e.key)
      if (n >= 1 && n <= DECK.length) {
        e.preventDefault()
        goRef.current(DECK[n - 1])
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="forge">
      <label className="forge-name">
        <Flourish />
        <input
          autoFocus={autoFocus}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Как назовём творение?"
          aria-label="Название — можно сразу"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              go(active)
            }
          }}
        />
        <Flourish end />
      </label>

      <div className="forge-deck" role="menu" aria-label="Что создать">
        {KIND_GROUPS.map((g) => (
          <section key={g.title} className="forge-group" aria-label={g.title}>
            <h3 className="forge-group-title">{g.title}</h3>
            <div className="forge-row">
              {g.kinds.map((k) => {
                const Icon = KIND_ICON[k]
                return (
                  <button
                    key={k}
                    type="button"
                    role="menuitem"
                    className={`forge-card is-${k}${active === k ? ' is-active' : ''}`}
                    onMouseEnter={() => setActive(k)}
                    onFocus={() => setActive(k)}
                    onClick={() => go(k)}
                    aria-label={`${KIND_LABEL[k].new}: ${KIND_HINT[k]}`}
                  >
                    <ArchFrame />
                    <span className="forge-card-icon" aria-hidden="true">
                      <Icon />
                    </span>
                    <span className="forge-card-name">{KIND_SHORT[k]}</span>
                    <span className="forge-card-key" aria-hidden="true">
                      {DECK.indexOf(k) + 1}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </div>

      <p className={`forge-caption is-${active}`} aria-live="polite">
        <b>{KIND_LABEL[active].one}</b>
        <span>{KIND_HINT[active]}</span>
      </p>
    </div>
  )
}

/** Кнопка «Создать» + окно с колодой; N — открыть из любого места страницы */
export function CreateMenu() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'n' && e.key.toLowerCase() !== 'т') return
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return
      e.preventDefault()
      setOpen(true)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  useKeybinding('dialog.close', () => setOpen(false), open)

  // Ctrl+K: «Создать монстра», «Создать книгу»…
  useEffect(() => {
    setPaletteCommands(
      DECK.map((k) => ({
        id: `homebrew.new.${k}`,
        label: KIND_LABEL[k].new,
        group: 'Мастерская',
        icon: KIND_ICON[k],
        hint: KIND_HINT[k],
        keywords: ['создать', 'новый', 'своё', KIND_LABEL[k].one.toLowerCase()],
        run: () => navigate(newPath(k)),
      })),
    )
    return () => setPaletteCommands(null)
  }, [navigate])

  return (
    <>
      <button type="button" className="cs-btn ws-create-btn" data-tour="ws-create" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} title="Создать — клавиша N">
        <Plus aria-hidden="true" /> Создать
      </button>
      {open &&
        createPortal(
          <div className="forge-overlay" role="dialog" aria-modal="true" aria-label="Что создаём" onPointerDown={(e) => e.target === e.currentTarget && setOpen(false)}>
            <div className="forge-dialog">
              <button type="button" className="o-medal forge-close" onClick={() => setOpen(false)} aria-label="Закрыть">
                <X aria-hidden="true" />
              </button>
              <OrnateTitle as="h2" sub="Цифра — выбрать карту, Enter — подсвеченную">
                Что создаём?
              </OrnateTitle>
              <ForgeDeck autoFocus onDone={() => setOpen(false)} />
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
