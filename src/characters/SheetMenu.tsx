import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Menu } from 'lucide-react'

/** Бургер-меню в шапке листа: редкие действия (правка, печать, копии), чтобы не загромождать строку */
export function SheetMenu({ children }: { children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        ref.current?.querySelector<HTMLElement>('.cw-burger-btn')?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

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
