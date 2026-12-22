/**
 * Каталог: кнопка «Фильтры» с меню.
 */
import { useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Check, SlidersHorizontal } from 'lucide-react'
import type {
  BookMap,
} from '../../api'
import { type FilterGroup } from './config'
import { useDismiss } from '../../input/useDismiss'
import { Button, type ButtonVariant } from '../../ui/kit'

/** Кнопка «Фильтры» с выпадающим меню. Одна на каталог и на подробный обзор. */
export function FilterMenu<T>({
  groups,
  sel,
  onToggle,
  onReset,
  bookMap,
  items,
  variant = 'secondary',
}: {
  groups: FilterGroup<T>[]
  sel: Record<string, string[]>
  onToggle: (groupKey: string, optKey: string) => void
  onReset: () => void
  bookMap: BookMap
  /** полный список раздела — из него берутся варианты вроде «только эти книги» */
  items: T[]
  /** вид кнопки: тёмный шестигранник по умолчанию, в шапке каталога — рамкой */
  variant?: ButtonVariant
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // закрывается по клику мимо и по Escape
  useDismiss(ref, () => setOpen(false), { enabled: open, on: 'mousedown' })

  const count = Object.values(sel).reduce((n, v) => n + v.length, 0)

  return (
    <div className="quest-filter" ref={ref}>
      <Button variant={variant} className="quest-filter-btn" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <SlidersHorizontal aria-hidden="true" />
        Фильтры
        {count > 0 && <span className="rec-filter-count">{count}</span>}
      </Button>

      {open && (
        <div className="quest-filter-panel qf-panel">
          <div className="qf-head">
            <span>Фильтры{count > 0 && <em>{count}</em>}</span>
            {count > 0 && (
              <Button variant="quiet" onClick={onReset}>
                Сбросить всё
              </Button>
            )}
          </div>
          {groups.map((g) => {
            const opts = g.options(bookMap, items)
            if (opts.length === 0) return null
            const s = sel[g.key] ?? []
            return (
              <div className="qf-group" key={g.key}>
                <span className="qf-label">
                  {g.label}
                  {s.length > 0 && <em>{s.length}</em>}
                </span>
                <div className="qf-opts" role="group" aria-label={g.label}>
                  {opts.map((o) => {
                    const on = s.includes(o.key)
                    return (
                      <Button
                        key={o.key}
                        variant="quiet"
                        on={on}
                        style={o.color ? ({ '--rarity-dot': o.color } as CSSProperties) : undefined}
                        title={o.hint}
                        onClick={() => onToggle(g.key, o.key)}
                      >
                        {on ? <Check aria-hidden="true" /> : o.color ? <i className="qf-dot" aria-hidden="true" /> : null}
                        {o.label}
                      </Button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
