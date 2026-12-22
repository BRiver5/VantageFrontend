/**
 * Книга заклинаний листа. Сверху — магические числа и ячейки: у каждого круга
 * своё созвездие, ячейка — звезда, потраченная гаснет. Ниже — карточки
 * заклинаний по кругам; клик
 * открывает попап с описанием, и уже там заклинание сотворяется: заговор —
 * свободно, расовое — раз до отдыха, остальное — ячейкой выбранного круга
 * (можно и выше — усиленное), ритуал — без ячейки.
 */
import { useEffect, useMemo, useState } from 'react'
import { BookPlus, Check, Dices, ListChecks } from 'lucide-react'
import { Button } from '../ui/kit'
import type { Spell } from '../api'
import { useCatalogList } from '../create/useCatalog'
import { normSpellName } from '../spellIndex'
import { SpellSchoolMark } from '../spellSchools'
import { ABILITY_LABELS } from '../types/character'
import type { Spellcasting } from '../types/character'
import type { SheetPlay, SheetRoller } from './sheetPlay'
import { AddSpellsModal } from './spellbook/AddSpellsModal'
import { Constellation } from './spellbook/Constellation'
import { SchoolGlyph } from './spellbook/SchoolGlyph'
import { SpellModal } from './spellbook/SpellModal'
import { ORIGIN_TAG, ROMAN, circleName, countsForPrep, grantNote, grantedOrigin, signed, type Known, type SpellPrep } from './spellbook/spellModel'

export { Constellation } from './spellbook/Constellation'
export type { SpellPick, SpellPrep } from './spellbook/spellModel'

export function SpellBook({
  spellcasting: sc,
  play,
  roller,
  tabbed = false,
  prep,
}: {
  spellcasting: Spellcasting
  play: SheetPlay
  roller: SheetRoller
  /** круги — вкладками слева, вместо длинной прокрутки (окно на телефоне) */
  tabbed?: boolean
  /** подготовка заклинаний (свой лист подготавливающего заклинателя) */
  prep?: SpellPrep
}) {
  const [circleTab, setCircleTab] = useState<number | null>(null)
  const { slotsUsed, setSlotsUsed, racialUsed, setRacialUsed, slotsLocked = false } = play
  const [open, setOpen] = useState<Known | null>(null)
  const [preparing, setPreparing] = useState(false)
  const [adding, setAdding] = useState(false)
  const openSignal = prep?.openSignal ?? 0
  useEffect(() => {
    if (openSignal > 0) setPreparing(true)
  }, [openSignal])
  const { items: catalog } = useCatalogList<Spell>('spells', sc.spells_known.length > 0 || !!prep, prep?.edition)
  const lookup = useMemo(() => {
    const byId = new Map(catalog.map((s) => [s.id, s]))
    const byName = new Map(catalog.map((s) => [normSpellName(s.spell_name), s]))
    return (sp: Known): Spell | null => byId.get((sp.snapshot as { spell_id?: string } | null)?.spell_id ?? '') ?? byName.get(normSpellName(sp.name)) ?? null
  }, [catalog])

  const slotCircles = Object.entries(sc.spell_slots)
    .map(([c, s]) => ({ circle: Number(c), max: s.max, used: Math.min(s.max, slotsUsed[c] ?? 0) }))
    .filter((s) => s.max > 0)
    .sort((a, b) => a.circle - b.circle)

  // круг дарованного заклинания сервер может не прислать — берём из каталога
  const spells = sc.spells_known.map((sp) => (sp.level >= 0 ? sp : { ...sp, level: lookup(sp)?.spell_level ?? 0 }))
  const byCircle = new Map<number, Known[]>()
  for (const sp of [...spells].sort((a, b) => Number(b.prepared) - Number(a.prepared) || a.name.localeCompare(b.name, 'ru'))) {
    byCircle.set(sp.level, [...(byCircle.get(sp.level) ?? []), sp])
  }
  const circles = [...new Set([...byCircle.keys(), ...slotCircles.map((s) => s.circle)])].sort((a, b) => a - b)

  const preparedCount = spells.filter((sp) => countsForPrep(sp) && sp.prepared).length
  const full = prep?.max != null && preparedCount >= prep.max
  const [prepNote, setPrepNote] = useState<string | null>(null)
  /** клик по карточке в режиме подготовки: подготовить или отложить */
  const togglePrepared = (sp: Known) => {
    if (!prep) return
    if (!countsForPrep(sp)) {
      setPrepNote(sp.level === 0 ? 'Заговоры всегда под рукой — их не готовят.' : 'Дарованное заклинание всегда подготовлено.')
      return
    }
    if (!sp.prepared && full) {
      setPrepNote(`Подготовлено уже ${preparedCount} из ${prep.max} — сначала отложите другое.`)
      return
    }
    setPrepNote(null)
    prep.onToggle(sp.name)
  }

  const prepBar = prep && (
    <div className={`cw-prep-bar${preparing ? ' is-on' : ''}`} data-tour="sheet-spell-prep">
      <span className={`cw-prep-count${full ? ' is-full' : ''}`}>
        <i>подготовлено</i>
        <b>
          {preparedCount}
          {prep.max != null && <small>/{prep.max}</small>}
        </b>
      </span>
      <Button
        size="sm"
        tone="arcane"
        className="cw-prep-btn"
        on={preparing}
        onClick={() => {
          setPreparing((v) => !v)
          setPrepNote(null)
        }}
        title="Отметить, какие заклинания подготовлены на сегодня"
      >
        {preparing ? <Check aria-hidden="true" /> : <ListChecks aria-hidden="true" />}
        {preparing ? 'Готово' : 'Подготовка'}
      </Button>
      <Button size="sm" className="cw-prep-btn" onClick={() => setAdding(true)}>
        <BookPlus aria-hidden="true" />
        {prep.mode === 'book' ? 'Вписать в книгу' : 'Из списка класса'}
      </Button>
      {preparing && (
        <p className="cw-prep-hint">
          {prepNote ??
            (prep.mode === 'book'
              ? 'Нажимайте на заклинания из книги, чтобы подготовить их или отложить.'
              : 'Нажимайте на заклинания, чтобы подготовить их или отложить. Новые — «Из списка класса».')}
        </p>
      )}
    </div>
  )

  /** Клик по кристаллу: свободный — потратить, потраченный — восстановить */
  const toggleSlot = (circle: number, spent: boolean) =>
    setSlotsUsed((prev) => {
      const key = String(circle)
      const max = sc.spell_slots[key]?.max ?? 0
      const cur = prev[key] ?? 0
      return { ...prev, [key]: Math.max(0, Math.min(max, cur + (spent ? -1 : 1))) }
    })

  const left = (circle: number) => {
    const s = slotCircles.find((x) => x.circle === circle)
    return s ? s.max - s.used : 0
  }

  const castWith = (sp: Known, how: 'free' | 'racial' | 'ritual' | number) => {
    // настоящее сотворение: ячейку, концентрацию и эффект проводит сервер
    if (play.cast && how !== 'racial') {
      const spell = lookup(sp)
      setOpen(null)
      void play.cast({ name: spell?.spell_name ?? sp.name, level: sp.level, mechanics: spell?.mechanics }, how).then(
        (msg) => roller.note(how === 'free' ? '◈' : how === 'ritual' ? 'Р' : (ROMAN[how] ?? String(how)), msg ?? sp.name),
        (e: unknown) => roller.note('!', e instanceof Error ? e.message : 'Не получилось сотворить'),
      )
      return
    }
    if (how === 'free') roller.note('◈', `Заговор: ${sp.name}`)
    else if (how === 'racial') {
      setRacialUsed((prev) => new Set(prev).add(sp.name))
      roller.note('✦', `${sp.name} · расовая магия`)
    } else if (how === 'ritual') roller.note('Р', `${sp.name} · ритуалом`)
    else {
      setSlotsUsed((prev) => ({ ...prev, [String(how)]: (prev[String(how)] ?? 0) + 1 }))
      roller.note(ROMAN[how] ?? String(how), `${sp.name}${how > sp.level ? ` · усилено до ${how} круга` : ''}`)
    }
    setOpen(null)
  }

  const statsEl = (
    <div className="cw-bstats">
      <span className="cw-bstat cw-bstat--word">
        <i>базовая</i>
        <b>{sc.spellcasting_ability ? ABILITY_LABELS[sc.spellcasting_ability].label : '—'}</b>
      </span>
      <span className="cw-bstat">
        <i>Сл спасброска</i>
        <b>{sc.spell_save_dc ?? '—'}</b>
      </span>
      <button
        type="button"
        className="cw-bstat is-roll"
        onClick={() => void roller.rollD20('Атака заклинанием', sc.spell_attack_bonus ?? 0)}
        disabled={roller.rolling || sc.spell_attack_bonus == null}
        title="Бросок атаки заклинанием"
      >
        <i>атака</i>
        <b>
          {signed(sc.spell_attack_bonus ?? 0)}
          <Dices aria-hidden="true" />
        </b>
      </button>
    </div>
  )

  const gridOf = (list: Known[]) => (
    <div className="cw-book-grid">
      {list.map((sp) => {
        const data = lookup(sp)
        const origin = grantedOrigin(sp)
        const spent = origin === 'race' && racialUsed.has(sp.name)
        return (
          <button
            key={sp.name}
            type="button"
            className={`cw-scard${sp.prepared ? '' : ' is-unprepared'}${origin ? ` is-${origin}` : ''}${spent ? ' is-spent' : ''}${preparing ? ' is-prepping' : ''}${preparing && sp.prepared ? ' is-picked' : ''}`}
            aria-pressed={preparing && countsForPrep(sp) ? sp.prepared : undefined}
            onClick={() => (preparing ? togglePrepared(sp) : setOpen(sp))}
          >
            <SpellSchoolMark school={data?.school} className="cw-scard-mark" />
            <span className="cw-scard-glyph">
              <SchoolGlyph school={data?.school} />
            </span>
            <span className="cw-scard-body">
              <b>{sp.name}</b>
              <i>{[data?.casting_time, data?.range].filter(Boolean).join(' · ') || data?.school || ' '}</i>
            </span>
            <span className="cw-scard-tags">
              {data?.concentration && <em title="Концентрация">К</em>}
              {data?.ritual && <em title="Ритуал">Р</em>}
              {origin && (
                <em className="is-origin" title={grantNote(sp) ?? undefined}>
                  {ORIGIN_TAG[origin]}
                </em>
              )}
              {preparing && countsForPrep(sp) && sp.prepared && <em className="is-on">подготовлено</em>}
              {!sp.prepared && <em className="is-off">{prep?.mode === 'book' ? 'в книге' : 'не подготовлено'}</em>}
              {spent && <em className="is-off">использовано</em>}
            </span>
          </button>
        )
      })}
    </div>
  )

  const modal = open && (
    <SpellModal
      sp={open}
      data={lookup(open)}
      sc={sc}
      slotsLeft={left}
      racialSpent={racialUsed.has(open.name)}
      slotsLocked={slotsLocked && !play.cast}
      roller={roller}
      onCast={(how) => castWith(open, how)}
      onClose={() => setOpen(null)}
      prep={
        prep && countsForPrep(open)
          ? {
              mode: prep.mode,
              canPrepare: open.prepared || !full,
              onToggle: () => {
                prep.onToggle(open.name)
                setOpen(null)
              },
              onRemove: () => {
                prep.onRemove(open.name)
                setOpen(null)
              },
            }
          : undefined
      }
    />
  )
  const addModal = prep && adding && (
    <AddSpellsModal
      prep={prep}
      catalog={catalog}
      known={new Set(spells.map((sp) => normSpellName(sp.name)))}
      roomLeft={prep.max == null ? Infinity : prep.max - preparedCount}
      onClose={() => setAdding(false)}
    />
  )

  if (tabbed) {
    const active = circleTab != null && circles.includes(circleTab) ? circleTab : (circles[0] ?? 0)
    const activeSlot = slotCircles.find((x) => x.circle === active)
    const list = byCircle.get(active) ?? []
    return (
      <div className="cw-book is-tabbed">
        <aside className="cw-book-side">
          {sc.is_spellcaster && statsEl}
          {prepBar}
          <nav className="cw-book-tabs" aria-label="Круги заклинаний">
            {circles.map((circle) => {
              const slot = slotCircles.find((x) => x.circle === circle)
              return (
                <button
                  key={circle}
                  type="button"
                  className={active === circle ? 'is-on' : ''}
                  aria-pressed={active === circle}
                  onClick={() => setCircleTab(circle)}
                >
                  <span>{circle === 0 ? '◈' : ROMAN[circle]}</span>
                  <i>{circle === 0 ? 'заговоры' : slot ? `${slot.max - slot.used}/${slot.max}` : (byCircle.get(circle)?.length ?? 0)}</i>
                </button>
              )
            })}
          </nav>
        </aside>
        <div key={active} className="cw-book-main">
          <header className="cw-book-main-head">
            <div>
              <b className="gold-text">{circleName(active)}</b>
              <i>заклинаний: {list.length}</i>
            </div>
            {activeSlot && (
              <Constellation
                circle={activeSlot.circle}
                max={activeSlot.max}
                used={activeSlot.used}
                locked={slotsLocked}
                onToggle={(spent) => toggleSlot(activeSlot.circle, spent)}
              />
            )}
          </header>
          {list.length > 0 ? gridOf(list) : <p className="cw-field-note">Заклинаний этого круга нет.</p>}
        </div>
        {modal}
        {addModal}
      </div>
    )
  }

  return (
    <div className="cw-book">
      {/* ---------- числа и ячейки — одной строкой, без рамки ---------- */}
      {(sc.is_spellcaster || slotCircles.length > 0) && (
        <div className="cw-book-top">
          {sc.is_spellcaster && statsEl}

          {slotCircles.length > 0 && (
            <div className="cw-slot-rail" aria-label="Ячейки заклинаний">
              {slotCircles.map((s) => (
                <Constellation
                  key={s.circle}
                  circle={s.circle}
                  max={s.max}
                  used={s.used}
                  locked={slotsLocked}
                  onToggle={(spent) => toggleSlot(s.circle, spent)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {prepBar}

      {/* ---------- карточки по кругам ---------- */}
      {circles.map((circle) => {
        const list = byCircle.get(circle) ?? []
        return (
          <section key={circle} className="cw-book-circle">
            <header className="cw-book-circle-head">
              <span className="cw-book-circle-num">{circle === 0 ? '◈' : ROMAN[circle]}</span>
              <b>{circleName(circle)}</b>
              {circle > 0 && sc.spell_slots[String(circle)]?.max ? (
                <i>
                  ячеек {left(circle)} из {sc.spell_slots[String(circle)].max}
                </i>
              ) : null}
              <span className="cw-book-circle-line" aria-hidden="true" />
            </header>
            {list.length > 0 ? gridOf(list) : <p className="cw-field-note">Заклинаний этого круга нет.</p>}
          </section>
        )
      })}

      {modal}
      {addModal}
    </div>
  )
}
