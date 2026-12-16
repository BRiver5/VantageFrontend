/** Сообщество: плитка записей, ошибка и загрузка. */
import { Loader2, ServerCrash } from 'lucide-react'

import type { Homebrew } from '../../api'
import { HbSlot, type CardActions } from '../browse'

/** Плитка — прежние карточки справочника; миры и книги — своим рядом */
export function Grid({ items, actions }: { items: Homebrew[]; actions?: CardActions }) {
  return (
    <ul className="cmty-grid">
      {items.map((h) => (
        <li key={h.id} className={`is-${h.kind}`}>
          <HbSlot h={h} actions={actions} />
        </li>
      ))}
    </ul>
  )
}

export function Failed({ text }: { text: string }) {
  return (
    <div className="it-empty hb-error" role="alert">
      <ServerCrash aria-hidden="true" />
      <p>{text}</p>
    </div>
  )
}

export const Loading = ({ text }: { text: string }) => (
  <p className="it-note ws-loading">
    <Loader2 className="it-spin" aria-hidden="true" /> {text}
  </p>
)
