/**
 * Строка над гранью в редакторе кубиков: листать грани, какая грань открыта
 * и где рисовать — на грани, на всех гранях кубика, на всём наборе или внутри хрусталя.
 */
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { FaceLayout } from '../design/render'
import type { DieKind } from '../design/types'
import { SCOPE_TITLES, type Scope } from './state'

interface FaceHeadProps {
  face: FaceLayout
  /** место грани в порядке значений и сколько всего граней */
  pos: number
  total: number
  stepFace: (d: number) => void
  die: DieKind
  /** где рисуем сейчас; «внутри» есть только у хрусталя */
  scope: Scope
  glass: boolean
  onScope: (s: Scope) => void
  /** на телефоне подписи короче */
  phone: boolean
}

export function FaceHead({ face, pos, total, stepFace, die, scope, glass, onScope, phone }: FaceHeadProps) {
  const inCore = scope === 'core'
  return (
    <div className="dw-face-head">
      {!inCore && (
        <button type="button" className="dw-icon" onClick={() => stepFace(-1)} aria-label="Предыдущая грань">
          <ChevronLeft size={18} />
        </button>
      )}
      <span className="dw-face-title">
        {inCore ? (
          'Картинка внутри'
        ) : (
          <>
            Грань {face.labels.map((l) => l.text).join(' · ')}
            <small>
              {' '}
              {pos + 1} из {total}
            </small>
          </>
        )}
      </span>
      {!inCore && (
        <button type="button" className="dw-icon" onClick={() => stepFace(1)} aria-label="Следующая грань">
          <ChevronRight size={18} />
        </button>
      )}
      <span className="dw-scope" role="radiogroup" aria-label="Рисовать на">
        {(glass ? ['face', 'die', 'set', 'core'] : ['face', 'die', 'set']).map((s) => (
          <button key={s} type="button" role="radio" aria-checked={scope === s} className={scope === s ? 'is-on' : ''} onClick={() => onScope(s as Scope)}>
            {phone
              ? s === 'face'
                ? 'Грань'
                : s === 'die'
                  ? `Все ${die}`
                  : s === 'set'
                    ? 'Набор'
                    : 'Внутри'
              : s === 'die'
                ? `${SCOPE_TITLES.die} ${die}`
                : SCOPE_TITLES[s as Scope]}
          </button>
        ))}
      </span>
    </div>
  )
}
