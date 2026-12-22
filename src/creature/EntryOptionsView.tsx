/**
 * Существо: варианты внутри записи статблока (entryOptions.ts). С механикой — таблица: номер (и бросок
 * случайного варианта, если запись велит бросать кость), имя, спасбросок, урон кнопкой, эффект.
 * Без механики (слабости вампира, виды проклинателя) — список «имя — текст».
 */
import { useState, type ReactNode } from 'react'
import { DieChipIcon } from '../dice/diceAssets'
import { Button } from '../ui/kit'
import type { DieType } from '../dice/DiceShapeIcons'
import { highlightTerms, useTermIndex } from '../terms/terms'
import { hasMechanics, labelledParts, optionForRoll, type EntryOption, type EntryOptions } from './entryOptions'
import { DamageButton, HitButton, SaveMark, type StatblockRoller } from './statblockRolls'

/** «1–2» у варианта по броску, иначе номер */
const numOf = (o: EntryOption) => (o.range ? (o.range.from === o.range.to ? String(o.range.from) : `${o.range.from}–${o.range.to}`) : String(o.n))

export function EntryOptionsView({ entry, opts, roller, termKey }: { entry: string; opts: EntryOptions; roller: StatblockRoller; termKey: string }) {
  const index = useTermIndex()
  const [picked, setPicked] = useState<number | null>(null)
  const terms = (text: string, key: string): ReactNode => highlightTerms(text, index, `${termKey}${key}-`)
  const effect = (text: string, key: string) =>
    labelledParts(text).map((p, i) => (
      <span key={i} className={p.label ? 'trait-opt-part' : undefined}>
        {p.label && <b className="trait-opt-label">{p.label}:</b>} {terms(p.text, `${key}-${i}`)}{' '}
      </span>
    ))

  const die = opts.die
  const rollPick = async () => {
    if (!die) return
    const label = (v: number) => {
      const o = opts.options[optionForRoll(opts, v)]
      return o ? o.name || numOf(o) : String(v)
    }
    const v = await roller.pick(`${entry}: случайный вариант`, die, label)
    if (v != null) setPicked(optionForRoll(opts, v))
  }
  const dieButton = die ? (
    <Button
      variant="frame"
      size="sm"
      className="trait-opt-die"
      icon={<DieChipIcon type={die as DieType} />}
      onClick={() => void rollPick()}
      disabled={roller.rolling}
      title={`Бросить к${die}: случайный вариант`}
    >
      к{die}
    </Button>
  ) : null

  if (!hasMechanics(opts)) {
    return (
      <div className="trait-opt-listbox">
        {dieButton}
        <dl className="trait-opt-list">
          {opts.options.map((o, i) => (
            <div key={i} className={picked === i ? 'is-picked' : undefined}>
              <dt>{o.name || numOf(o)}</dt>
              <dd>{terms(o.text, `l${i}`)}</dd>
            </div>
          ))}
        </dl>
      </div>
    )
  }

  const anySave = opts.options.some((o) => o.dc != null)
  const named = opts.options.some((o) => o.name)
  return (
    <div className="tbl-wrap trait-opt-table">
      <table className="tbl">
        <thead>
          <tr>
            <th className="tbl-num">
              {dieButton ?? '№'}
            </th>
            {named && <th>Вариант</th>}
            {anySave && <th>Спасбросок</th>}
            <th>Бросок</th>
            <th>Эффект</th>
          </tr>
        </thead>
        <tbody>
          {opts.options.map((o, i) => (
            <tr key={i} className={picked === i ? 'is-picked' : undefined}>
              <td className="tbl-num">{numOf(o)}</td>
              {named && <td className="tbl-name">{o.name}</td>}
              {anySave && <td className="trait-opt-save">{o.dc != null ? <SaveMark ability={o.ability} dc={o.dc} /> : '—'}</td>}
              <td className="trait-opt-rolls">
                {o.attackBonus != null && <HitButton name={o.name} bonus={o.attackBonus} roller={roller} />}
                <DamageButton name={o.name} damage={o.damage} roller={roller} />
                {o.attackBonus == null && !o.damage.some((d) => !d.conditional && d.dice) && <span className="tbl-dim">—</span>}
              </td>
              <td className="trait-opt-effect">
                {effect(o.text, `t${i}`)}
                {o.half && !/половин/i.test(o.text) && <i className="tbl-dim"> Успех: половина урона.</i>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
