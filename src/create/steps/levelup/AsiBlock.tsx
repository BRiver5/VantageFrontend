/** Усиление характеристик или черта */
import { TrendingUp } from 'lucide-react'
import type { Feat } from '../../../api'
import type { Edition } from '../../../editions/edition'
import { ABILITY_KEYS, ABILITY_LABELS } from '../../../types/character'
import type { AbilityName } from '../../../types/character'
import type { LevelChoice } from '../../draft'
import { checkPrereq, type PrereqContext } from '../../prereq'
import { FeatChoicesPanel } from '../FeatChoicesPanel'
import { FeatPicker } from '../FeatPicker'
import { Button } from '../../../ui/kit'

type Props = {
  choice: LevelChoice
  asiSpent: number
  scoresBefore: Record<AbilityName, number>
  allFeats: Feat[]
  prereqContext: PrereqContext
  patchLevel: (patch: Partial<LevelChoice>) => void
  /** редакция каталога черт — по ней сервер считает выборы */
  featEdition: string
  /** ответы на выборы черт черновика: id черты → ключ выбора → ответ */
  featChoices: Record<string, Record<string, Record<string, unknown>>>
  setFeatChoices: (featId: string, answers: Record<string, Record<string, unknown>>) => void
}

export function AsiBlock({ choice, asiSpent, scoresBefore, allFeats, prereqContext, patchLevel, featEdition, featChoices, setFeatChoices }: Props) {
  return (
    <section className="cw-block">
      <h4 className="cw-block-title">
        <TrendingUp aria-hidden="true" /> Усиление характеристик или черта
      </h4>
      <div className="cw-asi-modes">
        <Button
          variant="secondary"
          className={choice.featName
          ===
          null
          ?
          'is-on'
          :
          undefined}
          onClick={() => patchLevel({ featName: null, featId: null })}
        >
          +2 к характеристикам
        </Button>
        <Button
          variant="secondary"
          className={choice.featName
          !==
          null
          ?
          'is-on'
          :
          undefined}
          onClick={() => patchLevel({ featName: '', featId: null, asi: {} })}
        >
          Взять черту
        </Button>
      </div>

      {choice.featName === null ? (
        <>
          <p className="cw-block-note">
            Распределите два очка: {asiSpent} / 2
          </p>
          <div className="cw-asi-grid">
            {ABILITY_KEYS.map((key) => {
              const added = choice.asi[key] ?? 0
              const current = scoresBefore[key]
              const capped = current + added >= 20
              return (
                <div key={key} className="cw-asi-cell">
                  <span className="cw-asi-name">{ABILITY_LABELS[key].abbr}</span>
                  <span className="cw-asi-value">
                    {current}
                    {added > 0 && <i className="gold-text">+{added}</i>}
                  </span>
                  <span className="cw-asi-buttons">
                    <button
                      type="button"
                      aria-label={`Убрать очко из ${ABILITY_LABELS[key].label}`}
                      disabled={added === 0}
                      onClick={() =>
                        patchLevel({ asi: { ...choice.asi, [key]: added - 1 } })
                      }
                    >
                      −
                    </button>
                    <button
                      type="button"
                      aria-label={`Добавить очко в ${ABILITY_LABELS[key].label}`}
                      disabled={asiSpent >= 2 || capped}
                      onClick={() =>
                        patchLevel({ asi: { ...choice.asi, [key]: added + 1 } })
                      }
                    >
                      +
                    </button>
                  </span>
                </div>
              )
            })}
          </div>
        </>
      ) : (
        <FeatPicker
          feats={allFeats}
          value={choice.featName}
          edition={featEdition as Edition}
          onChange={(name, feat) => patchLevel({ featName: name, featId: feat?.id ?? allFeats.find((f) => f.feat_name === name)?.id ?? null })}
          check={(f) => checkPrereq(f.prerequisite, prereqContext)}
        />
      )}
      {choice.featName !== null && choice.featId && (
        <FeatChoicesPanel
          featId={choice.featId}
          edition={featEdition}
          answers={featChoices[choice.featId] ?? {}}
          onChange={(a) => setFeatChoices(choice.featId!, a)}
        />
      )}
    </section>
  )
}
