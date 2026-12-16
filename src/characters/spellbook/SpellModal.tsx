/**
 * Попап заклинания: описание, факты, броски атаки и урона, подготовка. Сотворение — по виду
 * заклинания: заговор свободно, расовое раз до отдыха, дар движка по его лимиту, остальное —
 * ячейкой выбранного круга (выше — усиленное) или ритуалом.
 */
import type { ReactNode } from 'react'
import { BookOpen, Dices, Eye, Hourglass, ListChecks, Star, Target, Timer, Trash2, Wand2 } from 'lucide-react'
import type { Spell } from '../../api'
import { FactChip } from '../../create/steps/ui'
import { RichText } from '../../terms/terms'
import type { Spellcasting } from '../../types/character'
import { SheetModal } from '../SheetModal'
import type { SheetRoller } from '../sheetPlay'
import { SchoolGlyph } from './SchoolGlyph'
import { ROMAN, grantNote, grantedOrigin, signed, type Known } from './spellModel'

export function SpellModal({
  sp,
  data,
  sc,
  slotsLeft,
  racialSpent,
  slotsLocked,
  roller,
  onCast,
  onClose,
  prep,
}: {
  sp: Known
  data: Spell | null
  sc: Spellcasting
  slotsLeft: (circle: number) => number
  racialSpent: boolean
  slotsLocked: boolean
  roller: SheetRoller
  onCast: (how: 'free' | 'racial' | 'ritual' | number) => void
  onClose: () => void
  /** своё заклинание подготавливающего: подготовить, отложить, убрать */
  prep?: { mode: 'book' | 'list'; canPrepare: boolean; onToggle: () => void; onRemove: () => void }
}) {
  const origin = grantedOrigin(sp)
  const text = `${data?.description ?? ''}\n${data?.higher_levels ?? ''}`
  const attack = /атак\S*\s+заклинани/i.test(text)
  const save = /спасбросок|спасброск/i.test(text)
  // первая формула урона/лечения в описании — «3к10», «1к4 + 4»
  const dmg = /(\d+)\s*к\s*(\d+)(?:\s*([+\-−])\s*(\d+))?/i.exec(data?.description ?? '')
  const formula = dmg ? `${dmg[1]}к${dmg[2]}${dmg[3] ? `${dmg[3]}${dmg[4]}` : ''}` : null
  const comps = [data?.components?.verbal && 'В', data?.components?.somatic && 'С', data?.components?.material && 'М'].filter(Boolean).join(', ')
  // ячейки этого круга и выше — сотворить можно и усиленным
  const options = Object.entries(sc.spell_slots)
    .map(([c, s]) => ({ circle: Number(c), max: s.max, left: slotsLeft(Number(c)) }))
    .filter((o) => o.max > 0 && o.circle >= sp.level)
    .sort((a, b) => a.circle - b.circle)
  const firstFree = options.find((o) => o.left > 0)?.circle

  let cast: ReactNode
  if (!sp.prepared) {
    cast = prep ? (
      <button
        type="button"
        className="cs-btn cw-next"
        onClick={prep.onToggle}
        disabled={!prep.canPrepare}
        title={prep.canPrepare ? undefined : 'Подготовлено максимум — сначала отложите другое'}
      >
        <ListChecks aria-hidden="true" /> Подготовить
      </button>
    ) : (
      <span className="cw-field-note">Не подготовлено — подготовьте после продолжительного отдыха.</span>
    )
  } else if (sp.level === 0) {
    cast = (
      <button type="button" className="cs-btn cw-next" onClick={() => onCast('free')}>
        <Wand2 aria-hidden="true" /> Сотворить
      </button>
    )
  } else if (origin === 'engine' && grantNote(sp)) {
    // дар способности со своим лимитом: его считает движок, здесь — отметка в истории
    cast = (
      <span className="cw-cast-opts">
        <span className="cw-field-note">{grantNote(sp)}</span>
        <button type="button" className="cs-btn cw-next" onClick={() => onCast('free')}>
          <Wand2 aria-hidden="true" /> Сотворить
        </button>
      </span>
    )
  } else if (origin === 'race') {
    cast = (
      <button type="button" className="cs-btn cw-next" onClick={() => onCast('racial')} disabled={racialSpent}>
        <Wand2 aria-hidden="true" /> {racialSpent ? 'Использовано до отдыха' : 'Сотворить · раз до отдыха'}
      </button>
    )
  } else {
    cast = (
      <span className="cw-cast-opts">
        {slotsLocked && <span className="cw-field-note">Ячейки тратятся действиями способностей на листе; вернуть их — отдыхом.</span>}
        {!slotsLocked && options.length === 0 && <span className="cw-field-note">Нет ячеек подходящего круга.</span>}
        {!slotsLocked &&
          options.map((o) => (
            <button
              key={o.circle}
              type="button"
              className={`cw-cast-opt${o.circle === firstFree ? ' is-main' : ''}`}
              onClick={() => onCast(o.circle)}
              disabled={o.left === 0}
              title={o.circle > sp.level ? 'Усиленное — ячейкой выше' : 'Сотворить'}
            >
              <span className="cw-cast-opt-num">{ROMAN[o.circle]}</span>
              <span>
                <b>{o.circle > sp.level ? 'Усилить' : 'Сотворить'}</b>
                <i>
                  {o.circle} круг · {o.left}/{o.max}
                </i>
              </span>
            </button>
          ))}
        {data?.ritual && (
          <button type="button" className="cw-cast-opt" onClick={() => onCast('ritual')} title="Без ячейки, на 10 минут дольше">
            <span className="cw-cast-opt-num">Р</span>
            <span>
              <b>Ритуалом</b>
              <i>без ячейки</i>
            </span>
          </button>
        )}
      </span>
    )
  }

  return (
    <SheetModal
      title={sp.name}
      kicker={[
        sp.level === 0 ? 'заговор' : `${sp.level} круг`,
        data?.school,
        origin === 'race' ? 'расовая магия' : origin === 'subclass' ? 'от подкласса' : origin === 'engine' ? (grantNote(sp) ?? 'дарованное') : null,
      ]
        .filter(Boolean)
        .join(' · ')}
      tone="magic"
      visual={<SchoolGlyph school={data?.school} className="cw-smodal-glyph" />}
      onClose={onClose}
      facts={
        data && (
          <>
            {data.casting_time && <FactChip icon={Hourglass}>{data.casting_time}</FactChip>}
            {data.range && <FactChip icon={Target}>{data.range}</FactChip>}
            {data.duration && <FactChip icon={Timer}>{data.duration}</FactChip>}
            {comps && <FactChip>{comps}</FactChip>}
            {data.concentration && <FactChip icon={Eye}>концентрация</FactChip>}
            {data.ritual && <FactChip icon={Star}>ритуал</FactChip>}
            {save && sc.spell_save_dc != null && <FactChip icon={BookOpen}>Сл {sc.spell_save_dc}</FactChip>}
          </>
        )
      }
      actions={
        <>
          {attack && sc.spell_attack_bonus != null && (
            <button
              type="button"
              className="cw-mini-btn"
              onClick={() => void roller.rollD20(`${sp.name}, атака`, sc.spell_attack_bonus!, `spell-${sp.name}`)}
              disabled={roller.rolling}
            >
              <Dices aria-hidden="true" /> атака {signed(sc.spell_attack_bonus)}
            </button>
          )}
          {formula && (
            <button
              type="button"
              className="cw-mini-btn"
              onClick={() => void roller.rollDamage(`${sp.name}`, formula, `spell-${sp.name}`)}
              disabled={roller.rolling}
            >
              <Dices aria-hidden="true" /> {formula}
            </button>
          )}
          {prep && (
            <button
              type="button"
              className="cw-mini-btn"
              onClick={() => {
                if (window.confirm(prep.mode === 'book' ? `Вычеркнуть «${sp.name}» из книги?` : `Убрать «${sp.name}» из списка?`)) prep.onRemove()
              }}
              title={prep.mode === 'book' ? 'Вычеркнуть из книги' : 'Убрать из списка'}
            >
              <Trash2 aria-hidden="true" />
            </button>
          )}
          {prep && sp.prepared && (
            <button type="button" className="cw-mini-btn" onClick={prep.onToggle}>
              Отложить
            </button>
          )}
          <span className="cw-smodal-spacer" />
          {cast}
        </>
      }
    >
      {data ? (
        <>
          {data.material_components && <p className="cw-field-note">Материальные компоненты: {data.material_components}</p>}
          <RichText text={data.description} />
          {data.higher_levels && (
            <div className="cw-smodal-higher">
              <b>На больших уровнях</b>
              <RichText text={data.higher_levels} />
            </div>
          )}
        </>
      ) : (
        <p className="cw-field-note">Описание заклинания не найдено в каталоге.</p>
      )}
    </SheetModal>
  )
}
