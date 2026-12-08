/**
 * Раздел «Сделанные выборы»: ответы на решения, которые лежат в самом листе (навыки класса,
 * боевой стиль, увеличение характеристик, выборы расы), и отклонённые решения. «Изменить» —
 * тот же поп-ап, что у решения: старый ответ заменяется только по «Готово». «Сбросить» —
 * ответ стирается, решение возвращается в «Требует решения». Применяется сразу.
 */
import { ListChecks, PencilLine, RotateCcw } from 'lucide-react'
import type { MadeDecision } from '../../../types/character'
import { EdSection } from '../../editorFields'

export type DecisionActions = {
  change: (d: MadeDecision) => void
  reset: (d: MadeDecision) => void
}

type Props = { decisions: MadeDecision[]; actions: DecisionActions; busy?: boolean }

export function DecisionsSection({ decisions, actions, busy = false }: Props) {
  return (
    <EdSection
      id="decisions"
      icon={ListChecks}
      title="Сделанные выборы"
      lead="Что герой уже выбрал при получении умений и расы. Изменить можно в любой момент; сброшенный выбор вернётся в «Требует решения». Применяется сразу."
    >
      {decisions.length === 0 ? (
        <p className="ed-empty">Выборов пока нет.</p>
      ) : (
        <div className="ed-rules">
          {decisions.map((d) => (
            <div key={`${d.grant_id}|${d.choice_key}`} className={`ed-rule${d.dismissed ? ' is-hidden' : ''}`}>
              <span>
                {d.label}
                <i className="ed-grant-note"> · {d.dismissed ? 'отклонено' : d.summary}</i>
              </span>
              <button
                type="button"
                className="ed-btn"
                disabled={busy}
                onClick={() => actions.change(d)}
                title={d.dismissed ? 'Решить сейчас' : 'Выбрать иначе'}
              >
                <PencilLine aria-hidden="true" /> {d.dismissed ? 'Решить' : 'Изменить'}
              </button>
              {!d.dismissed && (
                <button
                  type="button"
                  className="ed-btn ed-btn--icon is-danger"
                  disabled={busy}
                  onClick={() => actions.reset(d)}
                  title="Сбросить: решение вернётся в «Требует решения»"
                  aria-label={`Сбросить «${d.label}»`}
                >
                  <RotateCcw aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </EdSection>
  )
}
