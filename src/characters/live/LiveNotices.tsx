/**
 * Плашки живого листа: состояние сохранения, сообщение движка (или конфликт правок),
 * напоминание о подготовке заклинаний после отдыха, предупреждения движка для админа
 * и тост «Сделано · Отменить». На компьютере они стоят над листом, в HUD — в его ленте.
 */
import { Check, RefreshCw, Sparkles, TriangleAlert, Undo2, X } from 'lucide-react'
import type { CharacterEngine, SaveState } from '../useCharacterEngine'
import type { SaveStatus } from './sheetRules'

export function SaveBadge({ status, owner, save, onRetry }: { status: SaveStatus; owner: boolean; save: SaveState; onRetry: () => void }) {
  const StatusIcon = status.icon
  return (
    <span className={`cw-save cw-save--${owner ? save : 'view'}`} role="status">
      <StatusIcon aria-hidden="true" />
      {status.text}
      {save === 'error' && owner && (
        <button type="button" className="cw-mini-btn" onClick={onRetry}>
          повторить
        </button>
      )}
    </span>
  )
}

/** Сообщение движка; conflict — лист изменили в другом месте */
export function EngineBanner({ text, conflict, onDismiss }: { text: string; conflict: boolean; onDismiss: () => void }) {
  return (
    <div className={`eng-banner${conflict ? ' is-conflict' : ''}`} role="alert">
      {conflict ? <RefreshCw aria-hidden="true" /> : <TriangleAlert aria-hidden="true" />}
      <span>{text}</span>
      <button type="button" className="cw-mini-btn" onClick={onDismiss} aria-label="Скрыть">
        <X aria-hidden="true" />
      </button>
    </div>
  )
}

/** После продолжительного отдыха: напомнить сменить подготовленные заклинания */
export function PrepReminder({
  mode,
  one,
  onPrepare,
  onHide,
}: {
  mode: 'book' | 'list'
  /** 2024: паладин и следопыт меняют одно заклинание */
  one: boolean
  onPrepare: () => void
  onHide: () => void
}) {
  return (
    <div className="eng-banner is-info" role="status">
      <Sparkles aria-hidden="true" />
      <span>
        Отдых окончен —{' '}
        {mode === 'book'
          ? 'можно заново подготовить заклинания из книги.'
          : one
            ? 'можно заменить одно подготовленное заклинание.'
            : 'можно сменить подготовленные заклинания.'}
      </span>
      <button type="button" className="cw-mini-btn" onClick={onPrepare}>
        Подготовить
      </button>
      <button type="button" className="cw-mini-btn" onClick={onHide} aria-label="Скрыть">
        <X aria-hidden="true" />
      </button>
    </div>
  )
}

export function EngineWarnings({ warnings }: { warnings: string[] }) {
  return (
    <details className="eng-warnings">
      <summary>Предупреждения движка · {warnings.length}</summary>
      <ul>
        {warnings.map((w, i) => (
          <li key={i}>{w}</li>
        ))}
      </ul>
    </details>
  )
}

/** Тост последнего действия движка с отменой (отменить может владелец) */
export function OutcomeToast({ eng, owner }: { eng: CharacterEngine; owner: boolean }) {
  if (!eng.outcome) return null
  return (
    <div className="eng-toast" role="status">
      <Check aria-hidden="true" />
      <span>
        <b>{eng.outcome.title}</b>
        {eng.outcome.log.length > 0 && <i>{eng.outcome.log[eng.outcome.log.length - 1].message}</i>}
      </span>
      {owner && eng.outcome.eventId && (
        <button type="button" className="cw-mini-btn" onClick={() => void eng.undo(eng.outcome!.eventId!)} disabled={eng.busy}>
          <Undo2 aria-hidden="true" /> отменить
        </button>
      )}
      <button type="button" className="cw-mini-btn" onClick={eng.clearOutcome} aria-label="Скрыть">
        <X aria-hidden="true" />
      </button>
    </div>
  )
}
