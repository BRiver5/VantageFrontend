/**
 * Меню директории: по правой кнопке, по «⋯» или Shift+F10. Стрелки ходят по
 * пунктам, Escape закрывает и возвращает фокус строке.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useDismiss } from '../../input/useDismiss'

export interface MenuEntry {
  id: string
  label: string
  icon?: ReactNode
  danger?: boolean
  disabled?: boolean
  /** черта над пунктом: начало новой группы */
  sep?: boolean
  /** подсказка справа: сочетание клавиш */
  hint?: string
  run: () => void
}

export interface MenuSwatch {
  color: string | null
  label: string
  on: boolean
}

export function DirMenu({ x, y, label, entries, swatches, onSwatch, onClose }: { x: number; y: number; label: string; entries: MenuEntry[]; swatches?: MenuSwatch[]; onSwatch?: (color: string | null) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: x, top: y })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setPos({ left: Math.max(4, Math.min(x, window.innerWidth - r.width - 4)), top: Math.max(4, Math.min(y, window.innerHeight - r.height - 4)) })
    el.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus()
  }, [x, y])

  useDismiss(ref, onClose, { capture: true, escape: false })
  useEffect(() => {
    const close = () => onClose()
    window.addEventListener('resize', close)
    window.addEventListener('blur', close)
    return () => {
      window.removeEventListener('resize', close)
      window.removeEventListener('blur', close)
    }
  }, [onClose])

  const step = (dir: 1 | -1) => {
    const items = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled), [role="menuitemradio"]') ?? [])]
    if (items.length === 0) return
    const at = items.indexOf(document.activeElement as HTMLElement)
    items[(at + dir + items.length) % items.length].focus()
  }

  return createPortal(
    <div
      ref={ref}
      className="dir-menu"
      role="menu"
      aria-label={label}
      style={{ left: pos.left, top: pos.top }}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown') step(1)
        else if (e.key === 'ArrowUp') step(-1)
        else if (e.key === 'Escape' || e.key === 'Tab') onClose()
        else return
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      {entries.map((m) => [
        m.sep && <hr key={`${m.id}-sep`} className="dir-menu-sep" />,
        <button
          key={m.id}
          type="button"
          role="menuitem"
          className={m.danger ? 'is-danger' : undefined}
          disabled={m.disabled}
          onClick={() => {
            onClose()
            m.run()
          }}
        >
          <span className="dir-menu-icon" aria-hidden="true">
            {m.icon}
          </span>
          {m.label}
          {m.hint && <kbd className="dir-menu-hint">{m.hint}</kbd>}
        </button>,
      ])}
      {swatches && onSwatch && (
        <div className="dir-menu-swatches" role="group" aria-label="Цвет папки">
          {swatches.map((s) => (
            <button
              key={s.color ?? 'none'}
              type="button"
              role="menuitemradio"
              aria-checked={s.on}
              title={s.label}
              aria-label={s.label}
              className={`dir-swatch${s.color ? '' : ' is-none'}`}
              style={s.color ? { background: s.color } : undefined}
              onClick={() => {
                onClose()
                onSwatch(s.color)
              }}
            />
          ))}
        </div>
      )}
    </div>,
    document.body,
  )
}
