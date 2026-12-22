/**
 * Лист героя: попап умения с описанием, автоматизацией, ресурсами и действиями.
 */
import { BookOpen } from 'lucide-react'
import type { SheetAction, SheetResource } from '../../types/character'
import { ActionButton, type EngineView } from '../EnginePanel'
import { ResourceBand } from '../ResourceBand'
import { SheetModal } from '../SheetModal'
import { type FeatureRow, STATUS_LABEL } from './rules'
import { FeatureText } from './parts'
import { Button, Checkbox } from '../../ui/kit'

/** Попап умения: описание, статус автоматизации, его ресурсы и действия */
export function FeatureModal({
  feature: openFeature,
  engine,
  activeKeys,
  actionsOf,
  resourcesOf,
  onToggleAbility,
  onClose,
}: {
  feature: FeatureRow
  engine?: EngineView
  activeKeys: Set<string>
  actionsOf: (grantId: string) => SheetAction[]
  resourcesOf: (slug: string | undefined) => SheetResource[]
  onToggleAbility?: (grantId: string, enabled: boolean) => void
  onClose: () => void
}) {
  return (
    <SheetModal
      title={openFeature.title}
      kicker={openFeature.sub}
      tone={openFeature.source}
      visual={<BookOpen className="cw-smodal-glyph" aria-hidden="true" />}
      onClose={onClose}
      actions={
        <>
          {onToggleAbility && openFeature.grantId && (
            <Checkbox
              className="cw-ftoggle"
              title="Отключённое умение остаётся в списке, но его бонусы и действия не работают"
              checked={!openFeature.disabled}
              // пока запрос движка в пути — не шлём второй
              disabled={engine?.busy}
              onChange={(on) => onToggleAbility(openFeature.grantId!, on)}
            >
              {openFeature.disabled ? 'Умение отключено' : 'Умение действует'}
            </Checkbox>
          )}
          <Button variant="primary" className="cw-next" onClick={onClose}>
            Закрыть
          </Button>
        </>
      }
    >
      {openFeature.status && openFeature.status !== 'full' && !openFeature.disabled && (
        <p className={`cw-field-note cw-fstatus is-${openFeature.status}`}>{STATUS_LABEL[openFeature.status] ?? openFeature.status}</p>
      )}
      {openFeature.disabled ? (
        <p className="cw-field-note cw-fstatus is-off">Отключено: бонусы и действия умения не работают, пока его не включить.</p>
      ) : (
        openFeature.active === false && (
          <p className="cw-field-note cw-fstatus is-off">Сейчас не действует: условие умения не выполнено.</p>
        )
      )}
      {engine && !openFeature.disabled && resourcesOf(openFeature.slug).length > 0 && (
        <div className="cw-fcard-res">
          <ResourceBand resources={resourcesOf(openFeature.slug)} activeKeys={activeKeys} />
        </div>
      )}
      {engine && !openFeature.disabled && openFeature.grantId && actionsOf(openFeature.grantId).length > 0 && (
        <div className="eng-actions cw-fcard-acts">
          {actionsOf(openFeature.grantId).map((a) => (
            <ActionButton
              key={a.key}
              a={a}
              // поп-ап действия откроется поверх — карточку закрываем
              engine={{ ...engine, onAction: (x) => (onClose(), engine.onAction(x)) }}
              showAbility={false}
            />
          ))}
        </div>
      )}
      <FeatureText row={openFeature} />
    </SheetModal>
  )
}
