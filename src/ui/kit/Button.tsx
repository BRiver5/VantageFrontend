/**
 * Кнопки кита. Вид задаёт variant, а не свой класс у каждого экрана:
 *  primary   — главное действие, золотой шестигранник;
 *  frame     — главное действие строгой прямой рамкой;
 *  secondary — второстепенное, тёмный шестигранник;
 *  quiet     — маленькая тихая (в строках, на панелях);
 *  flat      — плоская нейтральная: квадратная серая, без золота (генераторы, фильтры, служебные);
 *  link      — ссылка-кнопка прописными («Назад», «Все»);
 *  bare      — без рамки: значок с числом под постом, в строке списка.
 * Опасное действие — флаг danger, выбранное (нажатый переключатель) — on.
 * Тон смысла — tone: success (зелёный, преимущество) и arcane (лиловый, тайное); подменяет золото у любого вида.
 */
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cx } from './cx'

export type ButtonVariant = 'primary' | 'frame' | 'secondary' | 'quiet' | 'flat' | 'link' | 'bare'
export type ButtonTone = 'success' | 'arcane'

type Native = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & { type?: 'button' | 'submit' | 'reset' }

export interface ButtonProps extends Native {
  variant?: ButtonVariant
  /** sm — плотнее и прописными; только для primary, frame и secondary */
  size?: 'md' | 'sm'
  icon?: ReactNode
  danger?: boolean
  tone?: ButtonTone
  on?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, danger, tone, on, className, type = 'button', children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx('ui-btn', `ui-btn--${variant}`, size === 'sm' && 'ui-btn--sm', danger && 'is-danger', tone && `is-${tone}`, on && 'is-on', className)}
      aria-pressed={on === undefined ? undefined : on}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
})

export interface IconButtonProps extends Native {
  /** подпись обязательна: у кнопки нет текста */
  label: string
  children: ReactNode
  /** bare — без рамки, для «⋯» в строке списка */
  shape?: 'square' | 'hex' | 'bare'
  danger?: boolean
  tone?: ButtonTone
  on?: boolean
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, shape = 'square', danger, tone, on, className, type = 'button', children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx('ui-icon-btn', shape !== 'square' && `ui-icon-btn--${shape}`, danger && 'is-danger', tone && `is-${tone}`, on && 'is-on', className)}
      aria-label={label}
      title={label}
      aria-pressed={on === undefined ? undefined : on}
      {...rest}
    >
      {children}
    </button>
  )
})

/**
 * Крестик «Закрыть» — один на весь сайт. Он же «Убрать» и «Очистить» у строки или поля (подпись — label).
 * size sm — для тесных мест: строки списков, карточки, панели в углу.
 */
export function CloseButton({ label = 'Закрыть', size = 'md', className, ...rest }: Native & { label?: string; size?: 'md' | 'sm' }) {
  return (
    <button type="button" className={cx('ui-close', size === 'sm' && 'ui-close--sm', className)} aria-label={label} title={label} {...rest}>
      <X aria-hidden="true" />
    </button>
  )
}
