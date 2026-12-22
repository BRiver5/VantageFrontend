/**
 * Меню-бургер в шапке листа для редких действий.
 */
import { useRef, useState, type ReactNode } from 'react'
import { Menu } from 'lucide-react'
import { useDismiss } from '../input/useDismiss'
import { IconButton } from '../ui/kit'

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
      <IconButton className="cw-burger-btn" label="Ещё действия" on={open} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Menu aria-hidden="true" />
      </IconButton>
      {open && (
        <div className="ui-menu ui-menu--end" role="menu">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}
