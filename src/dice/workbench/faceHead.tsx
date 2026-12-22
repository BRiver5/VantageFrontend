/**
 * Строка над гранью в редакторе кубиков: листать грани, какая грань открыта
 * и где рисовать — на грани, на всех гранях кубика, на всём наборе или внутри хрусталя.
 */
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { FaceLayout } from '../design/render'
import type { DieKind } from '../design/types'
import { SCOPE_TITLES, type Scope } from './state'
import { IconButton, Segmented } from '../../ui/kit'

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
        <IconButton onClick={() => stepFace(-1)} label="Предыдущая грань">
          <ChevronLeft size={18} />
        </IconButton>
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
        <IconButton onClick={() => stepFace(1)} label="Следующая грань">
          <ChevronRight size={18} />
        </IconButton>
      )}
      <Segmented
        className="dw-scope"
        label="Рисовать на"
        value={scope}
        options={(glass ? (['face', 'die', 'set', 'core'] as const) : (['face', 'die', 'set'] as const)).map((s) => ({
          value: s,
          label: phone
            ? s === 'face'
              ? 'Грань'
              : s === 'die'
                ? `Все ${die}`
                : s === 'set'
                  ? 'Набор'
                  : 'Внутри'
            : s === 'die'
              ? `${SCOPE_TITLES.die} ${die}`
              : SCOPE_TITLES[s],
        }))}
        onChange={onScope}
      />
    </div>
  )
}
