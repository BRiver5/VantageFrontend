/**
 * Меню у кнопки: список действий. Кнопку-открывашку рисует вызывающий (любая кнопка кита),
 * пункты — MenuItem. Закрывается кликом мимо, Escape и выбором пункта.
 */
import { useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { useDismiss } from '../../input/useDismiss'
import { cx } from './cx'

export interface MenuProps {
  /** кнопка-открывашка: получает open и toggle */
  trigger: (p: { open: boolean; toggle: () => void }) => ReactNode
  /** прижать к правому краю кнопки */
  align?: 'start' | 'end'
  label: string
  children: ReactNode
}

export function Menu({ trigger, align = 'start', label, children }: MenuProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  useDismiss(root, () => setOpen(false), { enabled: open })
  return (
    <span ref={root} className="ui-menu-anchor">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div
          className={cx('ui-menu', align === 'end' && 'ui-menu--end')}
          role="menu"
          aria-label={label}
          onClick={(e) => {
            if ((e.target as Element).closest('[role="menuitem"]')) setOpen(false)
          }}
        >
          {children}
        </div>
      )}
    </span>
  )
}

export function MenuItem({ icon, danger, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: ReactNode; danger?: boolean }) {
  return (
    <button type="button" role="menuitem" className={cx('ui-menu-item', danger && 'is-danger', className)} {...rest}>
      {icon}
      {children}
    </button>
  )
}
