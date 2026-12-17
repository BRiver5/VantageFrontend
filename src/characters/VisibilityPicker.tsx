/**
 * Видимость листа героя: все, по ссылке или только вы — выпадающий выбор с иконками.
 */
import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Eye, EyeOff, Link2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { CharacterVisibility } from '../types/auth'
import { useDismiss } from '../input/useDismiss'

/** Кто видит лист: открытый глаз — все, цепочка — по ссылке, зачёркнутый глаз — только вы */
export const VISIBILITY: Record<CharacterVisibility, { icon: LucideIcon; label: string }> = {
  private: { icon: EyeOff, label: 'Только вы' },
  unlisted: { icon: Link2, label: 'По ссылке' },
  public: { icon: Eye, label: 'Публичный' },
}
const ORDER: CharacterVisibility[] = ['private', 'unlisted', 'public']

/** Выпадающий выбор видимости с иконками — у нативного select иконок в пунктах не бывает */
export function VisibilityPicker({ value, onChange }: { value: CharacterVisibility; onChange: (v: CharacterVisibility) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const cur = VISIBILITY[value] ?? VISIBILITY.private
  const Icon = cur.icon

  useDismiss(
    ref,
    (why) => {
      setOpen(false)
      if (why === 'escape') ref.current?.querySelector<HTMLElement>('.cw-vis')?.focus()
    },
    { enabled: open },
  )
  // сразу фокус на выбранный пункт — дальше стрелками
  useEffect(() => {
    if (open) ref.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
  }, [open])

  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLElement)
    items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }

  return (
    <div className="cw-vis-wrap" ref={ref} data-tour="sheet-vis">
      <button
        type="button"
        className="cw-vis"
        title="Кто видит лист"
        aria-label={`Кто видит лист: ${cur.label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon aria-hidden="true" />
        <span className="cw-vis-label">{cur.label}</span>
        <ChevronDown className="cw-vis-caret" aria-hidden="true" />
      </button>
      {open && (
        <div className="cw-burger-pop cw-vis-pop" role="menu" aria-label="Кто видит лист" onKeyDown={onMenuKey}>
          {ORDER.map((v) => {
            const I = VISIBILITY[v].icon
            return (
              <button
                key={v}
                type="button"
                role="menuitemradio"
                aria-checked={v === value}
                className={`cw-burger-item${v === value ? ' is-on' : ''}`}
                onClick={() => {
                  setOpen(false)
                  if (v !== value) onChange(v)
                }}
              >
                <I aria-hidden="true" /> {VISIBILITY[v].label}
                {v === value && <Check className="cw-vis-check" aria-hidden="true" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
