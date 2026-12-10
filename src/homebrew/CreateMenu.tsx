/**
 * Одна кнопка «Создать» вместо ряда кнопок по видам. Меню: строка названия и виды группами;
 * клавиша N открывает меню из любого места «Мастерской», те же пункты — в палитре Ctrl+K.
 */
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Sparkle } from 'lucide-react'
import type { HomebrewKind } from '../api'
import { setPaletteCommands } from '../search/paletteCommands'
import { useKeybinding } from '../input/useKeybinding'
import { KIND_HINT, KIND_ICON } from './kinds'
import { KIND_GROUPS, KIND_LABEL, newPath } from './model'

/** Набирают ли сейчас текст: тогда N — это буква, а не команда */
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

export function CreateMenu() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const wrap = useRef<HTMLDivElement>(null)

  // N — открыть меню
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

  // клик мимо — закрыть
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])
  useKeybinding('dialog.close', () => setOpen(false), open)

  // Ctrl+K: «Создать монстра», «Создать книгу»…
  useEffect(() => {
    setPaletteCommands(
      KIND_GROUPS.flatMap((g) =>
        g.kinds.map((k) => ({
          id: `homebrew.new.${k}`,
          label: KIND_LABEL[k].new,
          group: 'Мастерская',
          icon: KIND_ICON[k],
          hint: KIND_HINT[k],
          keywords: ['создать', 'новый', 'своё', KIND_LABEL[k].one.toLowerCase()],
          run: () => navigate(newPath(k)),
        })),
      ),
    )
    return () => setPaletteCommands(null)
  }, [navigate])

  const go = (k: HomebrewKind) => {
    setOpen(false)
    navigate(newPath(k, name))
  }

  return (
    <div className="ws-create" ref={wrap} data-tour="ws-create">
      <button type="button" className="cs-btn ws-create-btn" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((v) => !v)} title="Создать — клавиша N">
        <Plus aria-hidden="true" /> Создать
      </button>
      {open && (
        <div className="ws-create-menu" role="menu" aria-label="Что создать">
          <label className="ws-create-name">
            <Sparkle aria-hidden="true" />
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Название — можно сразу"
              aria-label="Название новой записи"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  go('creature')
                }
              }}
            />
          </label>
          {KIND_GROUPS.map((g) => (
            <div key={g.title} className="ws-create-group">
              <span className="ws-create-title">{g.title}</span>
              <div className="ws-create-items">
                {g.kinds.map((k) => {
                  const Icon = KIND_ICON[k]
                  return (
                    <button key={k} type="button" role="menuitem" className={`ws-create-item is-${k}`} onClick={() => go(k)}>
                      <Icon aria-hidden="true" />
                      <span>
                        <b>{KIND_LABEL[k].one}</b>
                        <small>{KIND_HINT[k]}</small>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
