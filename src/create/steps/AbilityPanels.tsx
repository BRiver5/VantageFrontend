/** Панели шага характеристик: покупка очков и навыки, которые дают характеристики. */
import { Check, Eye } from 'lucide-react'
import { ABILITY_KEYS, ABILITY_LABELS, DEFAULT_SKILLS } from '../../types/character'
import type { AbilityName } from '../../types/character'
import { abilityMod, formatMod } from '../dnd5e'
import { POINT_BUY_BUDGET, POINT_BUY_COST, scoreOf } from '../draft'
import { StepPanel } from './ui'

/**
 * Запас очков при покупке: сколько осталось, полоска из 27 делений и цены
 * значений с пометкой, сколько характеристик сейчас стоит на каждом.
 */
export function PointsPanel({
  spent,
  scores,
}: {
  spent: number
  scores: Record<AbilityName, number | null>
}) {
  const left = POINT_BUY_BUDGET - spent
  const atScore = (n: number) => ABILITY_KEYS.filter((k) => scoreOf(scores, k) === n).length
  return (
    <StepPanel className="cw-roll-panel cw-points">
      <div className="cw-points-main">
        <span className={`cw-rollslot-hex cw-points-hex${left === 0 ? ' is-done' : ''}`}>
          <span>
            <b key={left} className="gold-text cw-skill-flash">{left}</b>
          </span>
        </span>
        <span className="cw-points-text">
          <b>{left === 0 ? 'Все очки потрачены' : 'очков осталось'}</b>
          <i>
            потрачено {spent} из {POINT_BUY_BUDGET}
          </i>
        </span>
      </div>

      <div className="cw-points-bar" aria-hidden="true">
        {Array.from({ length: POINT_BUY_BUDGET }, (_, i) => (
          <i key={i} className={i < left ? 'is-left' : undefined} />
        ))}
      </div>

      <div className="cw-points-costs" aria-label="Цена значений">
        {Object.entries(POINT_BUY_COST).map(([score, cost]) => {
          const n = atScore(Number(score))
          return (
            <span key={score} className={`cw-points-cost${n ? ' is-used' : ''}`}>
              <b>{score}</b>
              <i>{cost} оч.</i>
              {n > 0 && <em>×{n}</em>}
            </span>
          )
        })}
      </div>
    </StepPanel>
  )
}

/**
 * Навыки с живыми модификаторами: характеристика с расовым бонусом плюс
 * мастерство, если навык уже дают выбранные класс или предыстория.
 * Изменившееся число коротко вспыхивает (новый key перезапускает анимацию).
 */
export function SkillsPanel({
  scores,
  assigned,
  proficient,
  pb,
}: {
  scores: Record<AbilityName, number>
  assigned: (key: AbilityName) => boolean
  proficient: Set<string>
  pb: number
}) {
  const passive = assigned('wisdom')
    ? 10 + abilityMod(scores.wisdom) + (proficient.has('perception') ? pb : 0)
    : null

  return (
    <aside className="cw-skills" aria-label="Навыки">
      <h4 className="cw-skills-title">Навыки</h4>
      {ABILITY_KEYS.map((ability) => {
        const skills = DEFAULT_SKILLS.filter((sk) => sk.ability === ability)
        if (skills.length === 0) return null
        const ready = assigned(ability)
        const mod = abilityMod(scores[ability])
        return (
          <div key={ability} className={`cw-skill-group${ready ? '' : ' is-pending'}`}>
            <div className="cw-skill-group-head">
              <span>{ABILITY_LABELS[ability].label}</span>
              <b key={ready ? mod : 'x'} className="cw-skill-flash">
                {ready ? formatMod(mod) : '—'}
              </b>
            </div>
            {skills.map((sk) => {
              const prof = proficient.has(sk.key)
              const value = mod + (prof ? pb : 0)
              return (
                <div key={sk.key} className={`cw-skill${prof ? ' is-prof' : ''}`}>
                  <span className="cw-skill-mark" title={prof ? 'Владение навыком' : undefined}>
                    {prof && <Check aria-hidden="true" />}
                  </span>
                  <span className="cw-skill-name">{sk.label}</span>
                  <b key={ready ? value : 'x'} className="cw-skill-val cw-skill-flash">
                    {ready ? formatMod(value) : '—'}
                  </b>
                </div>
              )
            })}
          </div>
        )
      })}
      <div className="cw-skill-passive">
        <Eye aria-hidden="true" />
        <span>Пассивная внимательность</span>
        <b key={passive ?? 'x'} className="cw-skill-flash">
          {passive ?? '—'}
        </b>
      </div>
    </aside>
  )
}
