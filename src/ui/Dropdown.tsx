/**
 * Выпадающий список в тёмной теме вместо системного <select>: кнопка со значением и меню под ней.
 * Длинный список — с поиском. Стрелки ходят по пунктам, Enter выбирает, Escape закрывает.
 */
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search } from 'lucide-react'
import { useDismiss } from '../input/useDismiss'
import { skinAt } from './kit/skin'

export interface DropdownOption<T extends string> {
  value: T
  label: string
  icon?: ReactNode
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е')

export function Dropdown<T extends string>({
  value,
  options,
  onChange,
  label,
  placeholder = '—',
  icon,
  className,
  disabled,
}: {
  value: T
  options: readonly DropdownOption<T>[]
  onChange: (v: T) => void
  /** для чтения с экрана и подсказки */
  label: string
  /** текст, когда значение не выбрано */
  placeholder?: string
  /** иконка слева от значения */
  icon?: ReactNode
  className?: string
  /** недоступен: кнопка не открывает список */
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const [pos, setPos] = useState<{ left: number; top: number; minWidth: number } | null>(null)
  // список в body: шкурку (styles/ui/skins.css) берёт у кнопки
  const [skin, setSkin] = useState<string>()
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const current = value === '' ? undefined : options.find((o) => o.value === value)
  const searchable = options.length > 8
  const shown = useMemo(() => (q ? options.filter((o) => norm(o.label).includes(norm(q))) : options), [options, q])

  useDismiss([btn, pop], () => setOpen(false), { enabled: open, scroll: 'outside' })

  useLayoutEffect(() => {
    if (!open || !btn.current) return
    const r = btn.current.getBoundingClientRect()
    const h = pop.current?.offsetHeight ?? 300
    const below = r.bottom + 6 + h < window.innerHeight
    setPos({ left: Math.min(r.left, window.innerWidth - 260), top: below ? r.bottom + 6 : Math.max(8, r.top - h - 6), minWidth: Math.max(r.width, 200) })
  }, [open, shown.length])

  const show = () => {
    setSkin(skinAt(btn.current))
    setQ('')
    setActive(Math.max(0, options.findIndex((o) => o.value === value)))
    setOpen(true)
  }
  const pick = (o: DropdownOption<T> | undefined) => {
    if (!o) return
    onChange(o.value)
    setOpen(false)
    btn.current?.focus()
  }
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, shown.length - 1))
    else if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0))
    else if (e.key === 'Enter') pick(shown[active])
    else if (e.key === 'Escape') (setOpen(false), btn.current?.focus())
    else return
    e.preventDefault()
    e.stopPropagation()
  }

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={`ui-dd${open ? ' is-open' : ''}${current ? '' : ' is-empty'}${className ? ` ${className}` : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            show()
          } else if (open) keys(e)
        }}
      >
        {current?.icon ?? icon}
        <span>{current?.label ?? placeholder}</span>
        <ChevronDown className="ui-dd-chev" aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <div ref={pop} className="ui-dd-pop" data-skin={skin} style={pos ?? { visibility: 'hidden' }} onKeyDown={keys}>
            {searchable && (
              <label className="ui-dd-search">
                <Search aria-hidden="true" />
                <input autoFocus value={q} placeholder="Найти" onChange={(e) => (setQ(e.target.value), setActive(0))} />
              </label>
            )}
            <ul role="listbox" aria-label={label}>
              {shown.map((o, i) => (
                <li key={o.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={o.value === value}
                    className={i === active ? 'is-active' : undefined}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => pick(o)}
                  >
                    {o.icon}
                    <span>{o.label}</span>
                    {o.value === value && <Check className="ui-dd-check" aria-hidden="true" />}
                  </button>
                </li>
              ))}
              {!shown.length && <li className="ui-dd-none">Ничего не нашлось</li>}
            </ul>
          </div>,
          document.body,
        )}
    </>
  )
}
