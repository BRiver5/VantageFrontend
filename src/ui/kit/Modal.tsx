/**
 * Окно поверх страницы. Закрывается крестиком, Escape и кликом по затемнению;
 * фокус ходит по кругу внутри, прокрутка страницы под окном заперта.
 * size: md — обычное, wide — широкое (лист, таблица).
 */
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useFocusTrap } from '../focusTrap'
import { useKeybinding } from '../../input/useKeybinding'
import { lockScroll } from '../../sidePanel/scrollLock'
import { CloseButton } from './Button'
import { cx } from './cx'

export interface ModalProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  size?: 'md' | 'wide'
  /** кнопки внизу; выравниваются вправо */
  footer?: ReactNode
  /** не закрывать по клику мимо (форма с несохранённым) */
  sticky?: boolean
  className?: string
  children: ReactNode
}

export function Modal({ open, onClose, title, size = 'md', footer, sticky, className, children }: ModalProps) {
  const box = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useFocusTrap(box, open)
  useKeybinding('dialog.close', () => onClose(), open)
  useEffect(() => (open ? lockScroll() : undefined), [open])
  if (!open) return null
  return createPortal(
    <div
      className="ui-modal-layer"
      onPointerDown={(e) => {
        if (!sticky && e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={box}
        className={cx('ui-modal', size === 'wide' && 'ui-modal--wide', className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className="ui-modal-head">
          <h2 id={titleId}>{title}</h2>
          <CloseButton onClick={onClose} />
        </header>
        <div className="ui-modal-body" data-scroll-lock-allow>
          {children}
        </div>
        {footer && <footer className="ui-modal-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}
