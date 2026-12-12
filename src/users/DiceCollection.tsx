/**
 * Коллекция кубиков в чужом профиле: все публичные наборы человека витриной — крутить и листать.
 * Наборы классов видны всегда, но забрать их можно только на странице класса.
 */
import { Link } from 'react-router-dom'
import { Lock } from 'lucide-react'
import type { DesignRecord } from '../dice/design/api'
import { downloadDce } from '../dice/design/dce'
import DiceShelf from '../dice/design/DiceShelf'

interface Props {
  sets: DesignRecord[]
  activeId: string | null
  nickname: string
  name?: string
}

export default function DiceCollection({ sets, activeId, nickname, name }: Props) {
  if (!sets.length) return null
  return (
    <div className="pf-sets">
      <span className="pf-materials-title">
        Коллекция кубиков <small>{sets.length}</small>
      </span>
      <DiceShelf
        items={sets}
        startId={activeId}
        info={(r) => (
          <span className="shelf-row">
            {r.origin && <span className="shelf-tag">набор класса</span>}
            {r.id === activeId && <span className="shelf-tag is-gold">бросает этим</span>}
            {r.copyable ? (
              <>
                <Link to={`/dice?design=${r.id}`}>Открыть копию в редакторе</Link>
                <button type="button" onClick={() => void downloadDce(r.data, { nickname, name })}>
                  Скачать .dce
                </button>
              </>
            ) : (
              <span className="pf-set-lock" title={r.origin ? 'Набор класса получают на странице класса' : 'Автор не разрешил забирать этот набор'}>
                <Lock aria-hidden="true" /> {r.origin ? 'берут на странице класса' : 'автор не разрешил забирать'}
              </span>
            )}
          </span>
        )}
      />
    </div>
  )
}
