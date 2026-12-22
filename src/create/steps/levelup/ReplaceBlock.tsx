/**
 * Замена заклинания при повышении уровня. Бард, чародей, колдун, следопыт
 * (2014) — и их версии 2024 — получая уровень, могут забыть одно известное
 * заклинание и выучить вместо него другое из списка класса, доступного круга.
 */
import { Repeat } from 'lucide-react'
import type { Spell } from '../../../api'
import type { Edition } from '../../../editions/edition'
import { normSpellName } from '../../../spellIndex'
import type { LevelChoice } from '../../draft'
import { SpellPicker } from './SpellPicker'
import { Button } from '../../../ui/kit'

export type OwnSpell = { name: string; level: number }

export function ReplaceBlock({
  own,
  choice,
  className,
  classSpells,
  maxCircle,
  takenNames,
  loading,
  edition,
  patchLevel,
}: {
  own: OwnSpell[]
  choice: LevelChoice
  className: string
  classSpells: Spell[]
  maxCircle: number
  /** уже известные и выбранные на этом уровне — не предлагать */
  takenNames: Set<string>
  loading: boolean
  edition?: Edition | null
  patchLevel: (patch: Partial<LevelChoice>) => void
}) {
  const forget = choice.forget ?? null
  const ofClass = (s: Spell) => !!s.available_classes?.some((c) => c.toLocaleLowerCase('ru').trim() === className.toLocaleLowerCase('ru'))
  const fresh = new Set([...choice.spells, ...choice.cantrips].map((s) => normSpellName(s.spell_name)))
  const owned = (s: Spell) => (takenNames.has(normSpellName(s.spell_name)) || fresh.has(normSpellName(s.spell_name)) ? 'уже есть' : null)
  const sorted = [...own].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'ru'))

  return (
    <section className="cw-block lvl-replace">
      <h4 className="cw-block-title">
        <Repeat aria-hidden="true" /> Замена заклинания
        <span className="lvl-replace-opt">необязательно</span>
      </h4>
      <p className="cw-block-note">
        На новом уровне можно забыть одно известное заклинание и выучить вместо него другое из списка класса — до {maxCircle} круга.
      </p>
      <div className="lvl-replace-own" role="radiogroup" aria-label="Какое заклинание забыть">
        {sorted.map((sp) => {
          const on = forget === sp.name
          return (
            <Button
              key={sp.name}
              variant="flat"
              role="radio"
              aria-checked={on}
              className={on ? 'is-on' : undefined}
              onClick={() => patchLevel(on ? { forget: null, replacement: [] } : { forget: sp.name })}
            >
              <i>{sp.level}</i>
              {sp.name}
            </Button>
          )
        })}
      </div>
      {forget && (
        <SpellPicker
          title={`Вместо «${forget}» — выберите 1`}
          count={1}
          picked={choice.replacement ?? []}
          options={classSpells.filter((s) => s.spell_level >= 1 && s.spell_level <= maxCircle)}
          onChange={(replacement) => patchLevel({ replacement })}
          loading={loading}
          edition={edition}
          acceptOther={(s) => s.spell_level >= 1 && s.spell_level <= maxCircle && ofClass(s)}
          ownedReason={owned}
        />
      )}
    </section>
  )
}
