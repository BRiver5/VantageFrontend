/** Кнопка линейки, итог измерения, цена хода и предупреждение об атаке по возможности */
import { Ruler } from 'lucide-react'
import type { RoutePreview } from './api'
import type { PendingMove } from './useRuler'
import { feet } from './math'
import { Button, IconButton } from '../../ui/kit'

export function RulerHud({
  active,
  started,
  total,
  offset,
  route,
  pending,
  onToggle,
  onConfirm,
  onDismiss,
}: {
  active: boolean
  started: boolean
  total: number | null
  offset: number
  route: RoutePreview | null
  pending: PendingMove | null
  onToggle: () => void
  onConfirm: () => void
  onDismiss: () => void
}) {
  const names = (pending?.provokes ?? route?.provokes ?? []).map((p) => p.name)
  return (
    <>
      <IconButton className="rl-toggle" label="Линейка" title="Линейка (R)" on={active} onClick={onToggle} data-tour="ruler">
        <Ruler aria-hidden="true" />
      </IconButton>
      {active && (
        <p className="rl-bar" role="status">
          {started && total != null ? <b>{feet(total)}</b> : <b>Линейка</b>}
          <i>{started ? 'клик или F — точка, Alt+F — убрать, E/Q — высота, правый клик — сброс' : 'нажмите на карту, чтобы начать'}</i>
          {offset !== 0 && (
            <em>
              {offset > 0 ? '↑' : '↓'}
              {feet(Math.abs(offset))}
            </em>
          )}
        </p>
      )}
      {pending ? (
        <div className="rl-warn is-ask" role="alertdialog" aria-label="Атака по возможности">
          <span>
            Атака по возможности: <b>{names.join(', ')}</b>
          </span>
          <Button variant="frame" size="sm" danger onClick={onConfirm}>
            Всё равно идти
          </Button>
          <Button variant="quiet" onClick={onDismiss}>
            Отмена
          </Button>
        </div>
      ) : (
        names.length > 0 && (
          <p className="rl-warn" role="status">
            Атака по возможности: <b>{names.join(', ')}</b>
          </p>
        )
      )}
    </>
  )
}
