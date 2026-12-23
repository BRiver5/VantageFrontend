/** Редактор карты мира: правая панель. В ней всегда что-то одно; на телефоне это шторка снизу. */
import type { ReactNode } from 'react'
import { ChevronDown, ChevronUp, type LucideIcon } from 'lucide-react'

import { CloseButton, IconButton } from '../../../ui/kit'

export function MapSidePanel({
  icon: Icon,
  title,
  shut,
  onShut,
  onClose,
  footer,
  children,
}: {
  icon: LucideIcon
  title: string
  /** телефон: свёрнута до заголовка */
  shut: boolean
  onShut: (v: boolean) => void
  /** вернуться к инструменту; у самого инструмента закрывать нечего */
  onClose?: () => void
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <aside className={`wm-side${shut ? ' is-shut' : ''}`} aria-label={title} data-tour="wm-side">
      <header className="wm-side-head">
        <Icon aria-hidden="true" />
        <h2>{title}</h2>
        <IconButton className="wm-side-shut" label={shut ? 'Развернуть' : 'Свернуть'} aria-expanded={!shut} onClick={() => onShut(!shut)}>
          {shut ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
        </IconButton>
        {onClose && <CloseButton label="Закрыть" onClick={onClose} />}
      </header>
      <div className="wm-side-body">{children}</div>
      {footer && <footer className="wm-side-foot">{footer}</footer>}
    </aside>
  )
}
