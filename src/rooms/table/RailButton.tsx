/** Значок столбца разделов справа: подпись во всплывающей подсказке, счётчик в углу */
import type { MouseEvent } from 'react'
import type { LucideIcon } from 'lucide-react'
import { IconButton } from '../../ui/kit'

export function RailButton({
  icon: Icon,
  label,
  badge,
  on,
  live,
  danger,
  tour,
  onClick,
}: {
  icon: LucideIcon
  label: string
  badge?: number
  on?: boolean
  /** раздел работает в фоне: играет музыка */
  live?: boolean
  danger?: boolean
  tour?: string
  onClick: (e: MouseEvent<HTMLButtonElement>) => void
}) {
  return (
    <IconButton label={label} on={on} danger={danger} className={live ? 'is-live' : undefined} data-tour={tour} onClick={onClick}>
      <Icon aria-hidden="true" />
      {!!badge && <em className="bh-rail-n">{badge > 9 ? '9+' : badge}</em>}
    </IconButton>
  )
}
