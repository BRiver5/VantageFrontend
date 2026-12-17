/**
 * Живой редактор: всплывающее окно у курсора.
 */
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { place } from './liveMenu'

/** Всплывающее окно у курсора: меню «/» и «[[», окна выбора */
export function Pop({ x, y, children, wide }: { x: number; y: number; children: ReactNode; wide?: boolean }) {
  return createPortal(
    <div
      className={`kb-live-menu${wide ? ' is-wide' : ''}`}
      style={place(x, y, wide ? 360 : 280)}
      onMouseDown={(e) => e.target instanceof HTMLInputElement || e.preventDefault()}
    >
      {children}
    </div>,
    document.body,
  )
}
