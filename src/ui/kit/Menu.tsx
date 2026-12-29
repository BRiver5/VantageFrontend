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
  /** dialog — не список действий, а панель с полями: пунктов нет, закрывается кликом мимо и Escape */
  role?: 'menu' | 'dialog'
  children: ReactNode
}

export function Menu({ trigger, align = 'start', label, role = 'menu', children }: MenuProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  // выпадающий список внутри меню (поле «тип» и т. п.) открывает свой список в портале: клик по нему — не «мимо»
  useDismiss(
    (t) => !!root.current?.contains(t) || !!(t instanceof Element ? t : t.parentElement)?.closest('.ui-dd-pop'),
    () => setOpen(false),
    { enabled: open },
  )
  return (
    <span ref={root} className="ui-menu-anchor">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div
          className={cx('ui-menu', align === 'end' && 'ui-menu--end')}
          role={role}
          aria-label={label}
          onClick={(e) => {
            if ((e.target as Element).closest('[role^="menuitem"]')) setOpen(false)
          }}
        >
          {children}
        </div>
      )}
    </span>
  )
}

/** checked — пункт-выбор одного из списка (раздел, доступ): role="menuitemradio", выбранный подсвечен */
export function MenuItem({
  icon,
  danger,
  checked,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: ReactNode; danger?: boolean; checked?: boolean }) {
  const radio = checked !== undefined
  return (
    <button
      type="button"
      role={radio ? 'menuitemradio' : 'menuitem'}
      aria-checked={radio ? checked : undefined}
      className={cx('ui-menu-item', danger && 'is-danger', checked && 'is-on', className)}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}
