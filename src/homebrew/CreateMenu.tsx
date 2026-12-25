/**
 * «Создать»: список видов строками — значок, название, что внутри, номер клавиши. Сверху поле названия
 * (можно оставить пустым). Тот же список — пустое состояние «Мастерской».
 * Клавиши: N — открыть, 1–9 — вид по номеру, ↑↓ — выбрать, Enter — создать выбранное.
 * Те же пункты — в палитре Ctrl+K.
 */
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import type { HomebrewKind } from '../api'
import { setPaletteCommands } from '../search/paletteCommands'
import { KIND_ICON } from './kinds'
import { KIND_GROUPS, KIND_LABEL, newPath } from './model'
import { useDismiss } from '../input/useDismiss'
import { Button, MenuItem, TextField } from '../ui/kit'
import { focusSearch } from '../input/touch'

/** Набирают ли сейчас текст: тогда N и цифры — это буквы, а не команды */
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

const DECK: HomebrewKind[] = KIND_GROUPS.flatMap((g) => g.kinds)

/** Виды строками. onDone — закрыть меню после выбора */
export function CreateList({ autoFocus = false, onDone }: { autoFocus?: boolean; onDone?: () => void }) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [active, setActive] = useState(0)

  const go = (k: HomebrewKind) => {
    onDone?.()
    navigate(newPath(k, name))
  }
  const goRef = useRef(go)
  useEffect(() => {
    goRef.current = go
  })

  // 1–9 — вид по номеру, если не набирают текст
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

  const move = (e: ReactKeyboardEvent) => {
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (d) {
      e.preventDefault()
      setActive((i) => (i + d + DECK.length) % DECK.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      go(DECK[active])
    }
  }

  return (
    <div className="mk">
      <TextField
        look="plain"
        className="mk-name"
        autoFocus={autoFocus && focusSearch()}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={move}
        placeholder="Название"
        aria-label="Название"
      />
      <div role="menu" aria-label="Что создать">
        {KIND_GROUPS.map((g) => (
          <section key={g.title} aria-label={g.title}>
            <h3 className="mk-group">{g.title}</h3>
            {g.kinds.map((k) => {
              const Icon = KIND_ICON[k]
              const i = DECK.indexOf(k)
              return (
                <MenuItem
                  key={k}
                  className={`mk-row${active === i ? ' is-active' : ''}`}
                  icon={<Icon aria-hidden="true" />}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onKeyDown={move}
                  onClick={() => go(k)}
                >
                  <b>{KIND_LABEL[k].one}</b>
                  <kbd aria-hidden="true">{i + 1}</kbd>
                </MenuItem>
              )
            })}
          </section>
        ))}
      </div>
    </div>
  )
}

/** Кнопка «Создать» и список под ней; N — открыть из любого места страницы */
export function CreateMenu() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)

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
  useDismiss(box, () => setOpen(false), { enabled: open })

  // Ctrl+K: «Создать монстра», «Создать книгу»…
  useEffect(() => {
    setPaletteCommands(
      DECK.map((k) => ({
        id: `homebrew.new.${k}`,
        label: KIND_LABEL[k].new,
        group: 'Мастерская',
        icon: KIND_ICON[k],
        keywords: ['создать', 'новый', 'своё', KIND_LABEL[k].one.toLowerCase()],
        run: () => navigate(newPath(k)),
      })),
    )
    return () => setPaletteCommands(null)
  }, [navigate])

  return (
    <span className="mk-anchor" ref={box}>
      <Button
        variant="primary"
        className="ws-create-btn"
        icon={<Plus aria-hidden="true" />}
        data-tour="ws-create"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        aria-label="Создать"
        title="Создать — клавиша N"
      >
        <span>Создать</span>
      </Button>
      {open && (
        <div className="ui-menu ui-menu--end mk-pop">
          <CreateList autoFocus onDone={() => setOpen(false)} />
        </div>
      )}
    </span>
  )
}
