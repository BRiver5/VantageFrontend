/** Левая колонка экрана героя: хиты, КД, кости хитов, инициатива, скорость, мастерство, вдохновение, характеристики. */
import type { CSSProperties } from 'react'
import { Award, Footprints, Minus, Plus, Skull, Star, Zap } from 'lucide-react'
import { IconButton } from '../../ui/kit'
import { DieImage, hitDieType } from '../../dice/diceAssets'
import { formatDice } from '../../equipment'
import { abilityMod } from '../../create/dnd5e'
import { ABILITY_KEYS, ABILITY_LABELS } from '../../types/character'
import type { SheetView } from '../../types/character'
import { ArmorShield, WhyArea, type StageEngine } from '../HeroStage'
import type { SheetRoller } from '../sheetPlay'
import { signed } from './hudTypes'

export function HudLeft({
  sheet,
  roller,
  stage,
  inspOpen,
  setInspOpen,
  onHp,
}: {
  sheet: SheetView
  roller: SheetRoller
  stage?: StageEngine
  inspOpen: boolean
  setInspOpen: (fn: (v: boolean) => boolean) => void
  /** открыть окно хитов */
  onHp: () => void
}) {
  const info = sheet.basic_info
  const cls = info.classes[0] ?? { name: '—', level: info.total_level }
  const combat = sheet.combat
  const form = stage?.form ?? null
  const hp = form ? { current: form.hp, max: form.max, temp: combat.hit_points.temp } : combat.hit_points
  const ratio = hp.max > 0 ? Math.min(1, hp.current / hp.max) : 0
  const tone = hp.current === 0 ? 'down' : ratio <= 0.3 ? 'low' : ratio <= 0.6 ? 'mid' : 'ok'
  const inspiration = stage?.inspiration ?? (combat.inspiration ? 1 : 0)
  const vitals = stage?.onVitals
  const busy = !!stage?.busy
  const hitDie = cls.hit_die ?? (Number(/[dк](\d+)/i.exec(combat.hit_dice.total)?.[1]) || 8)

  return (
    <section className="ghud-left" aria-label="Хиты и характеристики">
      <div className="ghud-vitals">
        <button
          type="button"
          className={`cw-hphex ghud-hp is-${tone}`}
          style={{ '--fill': `${ratio * 100}%` } as CSSProperties}
          onClick={onHp}
          aria-label={`Хиты: ${hp.current} из ${hp.max}. Изменить`}
        >
          <span className="cw-hphex-in">
            <span className="cw-hphex-liquid" />
          </span>
          <span className="cw-hphex-value">
            {hp.current === 0 && !form && <Skull aria-hidden="true" />}
            <b key={hp.current}>{hp.current}</b>
            <i>из {hp.max}</i>
          </span>
          {hp.temp > 0 && <span className="cw-hphex-temp">+{hp.temp}</span>}
        </button>
        <WhyArea path="char.ac" title="Класс доспеха" total={combat.armor_class} baseLabel="10 + Ловкость" className="ghud-ac">
          <ArmorShield ac={combat.armor_class} />
        </WhyArea>
        <button
          type="button"
          className="ghud-hd"
          onClick={stage?.onShortRest}
          disabled={!stage?.onShortRest || busy || combat.hit_dice.remaining <= 0}
          aria-label={`Кости хитов: ${combat.hit_dice.remaining} из ${info.total_level}. Короткий отдых`}
        >
          <DieImage type={hitDieType(hitDie)} size={40} />
          <b>
            {combat.hit_dice.remaining}/{info.total_level}
          </b>
          <i>{formatDice(combat.hit_dice.total)}</i>
        </button>
      </div>

      <div className="ghud-emblems">
        <button
          type="button"
          className="ghud-emblem is-roll"
          onClick={() => void roller.rollD20('Инициатива', combat.initiative, undefined, { kind: 'init' })}
          disabled={roller.rolling}
          aria-label={`Инициатива ${signed(combat.initiative)}: бросить`}
        >
          <Zap aria-hidden="true" />
          <b>{signed(combat.initiative)}</b>
          <i>иниц.</i>
        </button>
        <WhyArea path="char.speed.walk" title="Скорость" total={combat.speed} baseLabel="Раса" className="ghud-emblem">
          <Footprints aria-hidden="true" />
          <b>{combat.speed}</b>
          <i>скор.</i>
        </WhyArea>
        <WhyArea path="char.pb" title="Бонус мастерства" total={sheet.proficiency_bonus} baseLabel="По уровню" className="ghud-emblem">
          <Award aria-hidden="true" />
          <b>+{sheet.proficiency_bonus}</b>
          <i>мастер.</i>
        </WhyArea>
        <div className="ghud-insp-wrap">
          <button
            type="button"
            className={`ghud-emblem${inspiration > 0 ? ' is-lit' : ''}`}
            onClick={() => vitals && setInspOpen((v) => !v)}
            aria-label={`Вдохновение: ${inspiration}`}
            aria-expanded={inspOpen}
          >
            <Star aria-hidden="true" />
            <b>{inspiration}</b>
            <i>вдохн.</i>
          </button>
          {inspOpen && vitals && (
            <span className="ghud-insp-pop">
              <IconButton label="Потратить вдохновение" onClick={() => vitals('inspiration', -1)} disabled={inspiration <= 0 || busy}>
                <Minus aria-hidden="true" />
              </IconButton>
              <b>{inspiration}</b>
              <IconButton label="Получить вдохновение" onClick={() => vitals('inspiration', 1)} disabled={busy}>
                <Plus aria-hidden="true" />
              </IconButton>
            </span>
          )}
        </div>
      </div>

      <div className="ghud-abils">
        {ABILITY_KEYS.map((k) => {
          const label = ABILITY_LABELS[k]
          const a = sheet.ability_scores[k]
          const mod = a.modifier ?? abilityMod(a.score)
          return (
            <button
              key={k}
              type="button"
              className={`ghud-abil${a.saving_throw_proficient ? ' is-prof' : ''}`}
              onClick={() => void roller.rollD20(`${label.label}, проверка`, mod, undefined, { kind: 'check', ability: k })}
              disabled={roller.rolling}
              aria-label={`${label.label} ${a.score}: бросить проверку ${signed(mod)}`}
            >
              <i>{label.abbr}</i>
              <b>{signed(mod)}</b>
              <em>{a.score}</em>
            </button>
          )
        })}
      </div>
    </section>
  )
}
