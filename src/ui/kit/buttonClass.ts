import type { ButtonProps } from './Button'
import { cx } from './cx'

/** Классы кнопки кита для ссылки (<Link>, <a>), которая выглядит кнопкой: у Button тег всегда <button> */
export const buttonClass = ({ variant = 'secondary', size = 'md', danger, tone, on }: Pick<ButtonProps, 'variant' | 'size' | 'danger' | 'tone' | 'on'> = {}) =>
  cx('ui-btn', `ui-btn--${variant}`, size === 'sm' && 'ui-btn--sm', danger && 'is-danger', tone && `is-${tone}`, on && 'is-on')
