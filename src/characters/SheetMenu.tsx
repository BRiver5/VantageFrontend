/**
 * Меню-бургер в шапке листа для редких действий.
 */
import { useRef, useState, type ReactNode } from 'react'
import { Menu } from 'lucide-react'
import { useDismiss } from '../input/useDismiss'

/** Бургер-меню в шапке листа: редкие действия (правка, печать, копии), чтобы не загромождать строку */
export function SheetMenu({ children }: { children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useDismiss(
    ref,
    (why) => {
      setOpen(false)
      if (why === 'escape') ref.current?.querySelector<HTMLElement>('.cw-burger-btn')?.focus()
    },
    { enabled: open },
  )

  return (
    <div className="cw-burger" ref={ref} data-tour="sheet-menu">
      <button
        type="button"
        className="cw-mini-btn cw-burger-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Ещё действия"
        title="Ещё действия"
        onClick={() => setOpen((v) => !v)}
      >
        <Menu aria-hidden="true" />
      </button>
      {open && (
        <div className="cw-burger-pop" role="menu">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}
