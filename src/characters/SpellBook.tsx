/**
 * Книга заклинаний листа. Сверху — магические числа и ячейки: у каждого круга
 * своё созвездие, ячейка — звезда, потраченная гаснет. Ниже — карточки
 * заклинаний по кругам; клик
 * открывает попап с описанием, и уже там заклинание сотворяется: заговор —
 * свободно, расовое — раз до отдыха, остальное — ячейкой выбранного круга
 * (можно и выше — усиленное), ритуал — без ячейки.
 */
import { useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { HotbarAction } from '../hotbar/HotbarAction'
import { BookOpen, BookPlus, Check, Coins, Dices, Eye, Hourglass, ListChecks, Search, Sparkles, Star, Target, Timer, Trash2, Wand2 } from 'lucide-react'
import type { Spell } from '../api'
import { useCatalogList } from '../create/useCatalog'
import { FactChip } from '../create/steps/ui'
import { normSpellName } from '../spellIndex'
import { SpellSchoolMark, spellSchoolIcon } from '../spellSchools'
import { RichText } from '../terms/terms'
import { ABILITY_LABELS } from '../types/character'
import type { Spellcasting } from '../types/character'
import { SheetModal } from './SheetModal'
import type { SheetPlay, SheetRoller } from './sheetPlay'
import { Img } from '../media'
import { plural } from '../lib/plural'

type Known = Spellcasting['spells_known'][number]

const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`)
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']
const circleName = (n: number) => (n === 0 ? 'Заговоры' : `${n} круг`)

type GrantSnap = { granted?: string; uses?: string | null; note?: string | null }

/** Дарованное ли заклинание: snapshot отмечает расу, подкласс или способность движка */
function grantedOrigin(sp: Known): 'race' | 'subclass' | 'engine' | null {
  const g = (sp.snapshot as GrantSnap | null)?.granted
  return g === 'race' || g === 'subclass' || g === 'engine' ? g : null
}

/** Подпись дарованного: «1/продолжительный отдых», «всегда подготовлено» */
const grantNote = (sp: Known) => {
  const snap = sp.snapshot as GrantSnap | null
  return [snap?.uses, snap?.note].filter(Boolean).join(' · ') || null
}

const ORIGIN_TAG: Record<string, string> = { race: 'раса', subclass: 'подкласс', engine: 'дар' }

/** Новое заклинание для книги или списка — из каталога */
export type SpellPick = { name: string; level: number; spell_id: string; spell_source: string | null }

/**
 * Подготовка заклинаний. book — волшебник: вписывает заклинания в книгу
 * (50 зм и 2 часа за круг) и готовит из неё; list — жрец, друид, паладин…:
 * готовят из всего списка класса. Заговоры и дарованные — всегда готовы.
 */
export interface SpellPrep {
  mode: 'book' | 'list'
  /** название класса (как в available_classes каталога) */
  className: string
  edition: '2014' | '2024'
  /** сколько можно подготовить; null — сервер не прислал */
  max: number | null
  /** самый высокий круг, который герой может сотворить */
  maxCircle: number
  /** золото в кошельке — для записи в книгу */
  gold: number
  /** кошелёк правит сам игрок (в комнате монеты выдаёт и забирает мастер) */
  canPay: boolean
  /** растёт — открыть режим подготовки (напоминание после продолжительного отдыха) */
  openSignal?: number
  onToggle: (name: string) => void
  onRemove: (name: string) => void
  onAdd: (spells: SpellPick[], costGp: number) => void
}

/** Ячейку подготовки занимает только своё заклинание круга 1+ */
const countsForPrep = (sp: Known) => sp.level > 0 && !grantedOrigin(sp)

/* ---------- созвездия ячеек ---------- */

/**
 * Узор созвездия для каждого круга (в долях поля 100 × 60): ковш, зигзаг,
 * корона, арка, ромб… Ячеек меньше, чем точек, — берутся первые, и фигура
 * растягивается на всё поле. Ромб пятого круга замыкается.
 */
const SKY: Record<number, [number, number][]> = {
  1: [[10, 46], [32, 30], [56, 36], [86, 12]],
  2: [[10, 14], [36, 44], [62, 18], [90, 44]],
  3: [[10, 40], [30, 14], [54, 32], [88, 10]],
  4: [[12, 48], [26, 16], [64, 10], [88, 40]],
  5: [[50, 6], [88, 30], [50, 54], [12, 30]],
  6: [[14, 48], [50, 10], [86, 48], [50, 32]],
  7: [[10, 28], [36, 10], [62, 46], [90, 26]],
  8: [[20, 44], [70, 14], [44, 22], [90, 50]],
  9: [[50, 30], [16, 12], [84, 12], [50, 56]],
}
const CLOSED = new Set([5])
// пыль на фоне — у каждого круга своя, неподвижная
const DUST: [number, number][] = [[6, 8], [22, 54], [44, 4], [70, 56], [94, 6], [80, 30], [4, 34], [60, 8]]

const STAR = 'M0,-7 C0.9,-1.4 1.4,-0.9 7,0 C1.4,0.9 0.9,1.4 0,7 C-0.9,1.4 -1.4,0.9 -7,0 C-1.4,-0.9 -0.9,-1.4 0,-7 Z'

function skyPoints(circle: number, n: number): [number, number][] {
  if (n <= 0) return []
  if (n === 1) return [[50, 30]]
  const base = SKY[circle] ?? SKY[1]
  const pts =
    n <= base.length
      ? base.slice(0, n)
      : Array.from({ length: n }, (_, i): [number, number] => [10 + (i * 80) / (n - 1), 30 + Math.sin(i * 1.7) * 18])
  // вписать фигуру в поле с отступами
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return pts.map(([x, y]) => [
    x1 > x0 ? 12 + ((x - x0) / (x1 - x0)) * 76 : 50,
    y1 > y0 ? 10 + ((y - y0) / (y1 - y0)) * 40 : 30,
  ])
}

/** Созвездие круга: горящие звёзды — свободные ячейки; клик тратит или возвращает */
export function Constellation({
  circle,
  max,
  used,
  fresh = 0,
  locked = false,
  onToggle,
}: {
  circle: number
  max: number
  used: number
  /** последние звёзды — ячейки, добавленные новым уровнем; горят зелёным */
  fresh?: number
  /** ячейки меняет сервер — звёзды только показывают */
  locked?: boolean
  onToggle?: (spent: boolean) => void
}) {
  const pts = skyPoints(circle, max)
  // used < 0 — ячейки сверх максимума (очки чародейства): все звёзды горят
  const lit = (i: number) => i < max - used
  const isNew = (i: number) => i >= max - fresh
  const edges = pts.slice(1).map((_, i) => [i, i + 1] as const)
  if (CLOSED.has(circle) && pts.length >= 4) edges.push([pts.length - 1, 0] as const)
  const left = max - used
  const key = (spent: boolean) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onToggle?.(spent)
    }
  }

  return (
    <div className={`cw-sky${left === 0 ? ' is-empty' : ''}${locked ? ' is-locked' : ''}${left > max ? ' is-over' : ''}`}>
      <svg viewBox="0 0 100 60" aria-label={`${circle} круг: ${left} из ${max} ${plural(max, ['ячейки', 'ячеек', 'ячеек'])}`}>
        <g className="cw-sky-dust" aria-hidden="true">
          {DUST.map(([x, y], i) => (
            <circle key={i} cx={(x + circle * 13) % 100} cy={y} r={i % 3 === 0 ? 0.7 : 0.45} />
          ))}
        </g>
        {edges.map(([a, b]) => (
          <line
            key={`${a}-${b}`}
            className={`cw-sky-edge${lit(a) && lit(b) ? '' : ' is-off'}${isNew(b) ? ' is-new' : ''}`}
            x1={pts[a][0]}
            y1={pts[a][1]}
            x2={pts[b][0]}
            y2={pts[b][1]}
          />
        ))}
        {pts.map(([x, y], i) => {
          const spent = !lit(i)
          return (
            <g
              key={i}
              className={`cw-star${spent ? ' is-spent' : ''}${isNew(i) ? ' is-new' : ''}`}
              transform={`translate(${x} ${y})`}
              role={locked ? undefined : 'button'}
              tabIndex={locked ? undefined : 0}
              aria-label={locked ? undefined : `${circle} круг: ${spent ? 'вернуть' : 'потратить'} ячейку`}
              onClick={locked ? undefined : () => onToggle?.(spent)}
              onKeyDown={locked ? undefined : key(spent)}
              style={{ '--twinkle': `${(i * 0.73 + circle * 0.41) % 3}s` } as CSSProperties}
            >
              <title>
                {isNew(i)
                  ? 'Новая ячейка'
                  : locked
                    ? spent
                      ? 'Потрачена'
                      : 'Свободна'
                    : spent
                      ? 'Вернуть ячейку'
                      : 'Потратить ячейку'}
              </title>
              <circle className="cw-star-hit" r="9" />
              <circle className="cw-star-ring" r="3.2" />
              <path className="cw-star-flare" d={STAR} />
              <circle className="cw-star-core" r="1.7" />
            </g>
          )
        })}
      </svg>
      <span className="cw-sky-cap">
        <b>{ROMAN[circle] ?? circle}</b>
        {fresh > 0 ? (
          <>
            <i>{max}</i>
            <i className="cw-sky-fresh">+{fresh}</i>
          </>
        ) : (
          <i>
            {left}/{max}
          </i>
        )}
      </span>
    </div>
  )
}

function SchoolGlyph({ school, className }: { school: string | null | undefined; className?: string }) {
  const src = spellSchoolIcon(school)
  return src ? <Img className={className} src={src} alt="" draggable={false} /> : <Sparkles className={className} aria-hidden="true" />
}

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
    return (sp: Known): Spell | null =>
      byId.get((sp.snapshot as { spell_id?: string } | null)?.spell_id ?? '') ?? byName.get(normSpellName(sp.name)) ?? null
  }, [catalog])

  const slotCircles = Object.entries(sc.spell_slots)
    .map(([c, s]) => ({ circle: Number(c), max: s.max, used: Math.min(s.max, slotsUsed[c] ?? 0) }))
    .filter((s) => s.max > 0)
    .sort((a, b) => a.circle - b.circle)

  // круг дарованного заклинания сервер может не прислать — берём из каталога
  const spells = sc.spells_known.map((sp) => (sp.level >= 0 ? sp : { ...sp, level: lookup(sp)?.spell_level ?? 0 }))
  const byCircle = new Map<number, Known[]>()
  for (const sp of [...spells].sort(
    (a, b) => Number(b.prepared) - Number(a.prepared) || a.name.localeCompare(b.name, 'ru'),
  )) {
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
      <button
        type="button"
        className={`cw-prep-btn${preparing ? ' is-on' : ''}`}
        aria-pressed={preparing}
        onClick={() => {
          setPreparing((v) => !v)
          setPrepNote(null)
        }}
        title="Отметить, какие заклинания подготовлены на сегодня"
      >
        {preparing ? <Check aria-hidden="true" /> : <ListChecks aria-hidden="true" />}
        {preparing ? 'Готово' : 'Подготовка'}
      </button>
      <button type="button" className="cw-prep-btn" onClick={() => setAdding(true)}>
        <BookPlus aria-hidden="true" />
        {prep.mode === 'book' ? 'Вписать в книгу' : 'Из списка класса'}
      </button>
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
      void play
        .cast({ name: spell?.spell_name ?? sp.name, level: sp.level, mechanics: spell?.mechanics }, how)
        .then(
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
                    // панель быстрых действий открывает то же окно заклинания
                    <HotbarAction key={sp.name} spec={{ kind: 'spell', ref: sp.name, label: sp.name }} run={() => setOpen(sp)}>
                    {({ dragProps }) => (
                    <button
                      type="button"
                      {...dragProps}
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
                    )}
                    </HotbarAction>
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
                <button key={circle} type="button" className={active === circle ? 'is-on' : ''} aria-pressed={active === circle} onClick={() => setCircleTab(circle)}>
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
            {list.length > 0 ? (
              gridOf(list)
            ) : (
              <p className="cw-field-note">Заклинаний этого круга нет.</p>
            )}
          </section>
        )
      })}

      {modal}
      {addModal}
    </div>
  )
}

/**
 * Добавить заклинания: волшебник вписывает в книгу из списка волшебника
 * (50 зм за круг — можно не списывать, если свиток нашли или мастер разрешил),
 * остальные берут из списка класса — сразу подготовленными, пока есть место.
 */
function AddSpellsModal({
  prep,
  catalog,
  known,
  roomLeft,
  onClose,
}: {
  prep: SpellPrep
  catalog: Spell[]
  known: Set<string>
  roomLeft: number
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Map<string, Spell>>(new Map())
  const [pay, setPay] = useState(prep.canPay)
  const book = prep.mode === 'book'
  const cls = prep.className.toLocaleLowerCase('ru').trim()
  const q = query.toLocaleLowerCase('ru').trim()
  const pool = useMemo(
    () =>
      catalog
        .filter(
          (s) =>
            s.spell_level >= 1 &&
            s.spell_level <= prep.maxCircle &&
            !known.has(normSpellName(s.spell_name)) &&
            !!s.available_classes?.some((c) => c.toLocaleLowerCase('ru').trim() === cls),
        )
        .sort((a, b) => a.spell_level - b.spell_level || a.spell_name.localeCompare(b.spell_name, 'ru')),
    [catalog, prep.maxCircle, known, cls],
  )
  const shown = q ? pool.filter((s) => s.spell_name.toLocaleLowerCase('ru').includes(q)) : pool
  const circles = [...new Set(shown.map((s) => s.spell_level))]
  const cost = book ? [...picked.values()].reduce((sum, s) => sum + 50 * s.spell_level, 0) : 0
  const hours = book ? [...picked.values()].reduce((sum, s) => sum + 2 * s.spell_level, 0) : 0
  const poor = book && pay && cost > prep.gold

  const toggle = (s: Spell) =>
    setPicked((prev) => {
      const next = new Map(prev)
      if (next.has(s.id)) next.delete(s.id)
      else next.set(s.id, s)
      return next
    })

  const submit = () => {
    prep.onAdd(
      [...picked.values()].map((s) => ({ name: s.spell_name, level: s.spell_level, spell_id: s.id, spell_source: s.spell_source ?? null })),
      book && pay ? cost : 0,
    )
    onClose()
  }

  return (
    <SheetModal
      title={book ? 'Вписать в книгу' : 'Список класса'}
      kicker={book ? `заклинания волшебника до ${prep.maxCircle} круга` : `${prep.className} · до ${prep.maxCircle} круга`}
      tone="magic"
      visual={<BookPlus className="cw-smodal-glyph" aria-hidden="true" />}
      onClose={onClose}
      actions={
        <>
          {book && prep.canPay && (
            <label className="cw-prep-pay">
              <input type="checkbox" checked={pay} onChange={(e) => setPay(e.target.checked)} />
              <Coins aria-hidden="true" />
              <span>
                списать {cost} зм{hours > 0 && <i> · {hours} ч работы</i>}
              </span>
            </label>
          )}
          {!book && picked.size > 0 && (
            <span className="cw-field-note">
              {roomLeft >= picked.size ? 'Добавятся подготовленными.' : `Подготовленными — ${Math.max(0, roomLeft)}, остальные отложены.`}
            </span>
          )}
          <span className="cw-smodal-spacer" />
          <button type="button" className="cs-btn cw-next" disabled={picked.size === 0 || poor} onClick={submit}>
            <BookPlus aria-hidden="true" /> {book ? 'Вписать' : 'Добавить'}
            {picked.size > 0 && ` (${picked.size})`}
          </button>
        </>
      }
    >
      {book && (
        <p className="cw-field-note">
          Найденное заклинание (свиток, чужая книга) переписывают в свою книгу: 2 часа и 50 зм за круг.{' '}
          {prep.canPay ? <>В кошельке — {prep.gold} зм{poor && <b className="cw-prep-poor"> · не хватает золота</b>}.</> : 'Золото за запись спишет мастер.'}
        </p>
      )}
      <label className="cw-prep-search">
        <Search aria-hidden="true" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти заклинание" autoFocus />
      </label>
      {catalog.length === 0 ? (
        <p className="cw-field-note">Загружаю каталог…</p>
      ) : shown.length === 0 ? (
        <p className="cw-field-note">{pool.length === 0 ? 'Все доступные заклинания уже есть.' : 'Ничего не нашлось.'}</p>
      ) : (
        circles.map((circle) => (
          <section key={circle} className="cw-prep-group">
            <header className="cw-book-circle-head">
              <span className="cw-book-circle-num">{ROMAN[circle]}</span>
              <b>{circleName(circle)}</b>
              {book && <i>{50 * circle} зм</i>}
              <span className="cw-book-circle-line" aria-hidden="true" />
            </header>
            <div className="cw-prep-list">
              {shown
                .filter((s) => s.spell_level === circle)
                .map((s) => (
                  <label key={s.id} className={`cw-prep-row${picked.has(s.id) ? ' is-on' : ''}`}>
                    <input type="checkbox" checked={picked.has(s.id)} onChange={() => toggle(s)} />
                    <SchoolGlyph school={s.school} className="cw-prep-row-glyph" />
                    <span>
                      <b>{s.spell_name}</b>
                      <i>{[s.school, s.casting_time, s.concentration && 'концентрация', s.ritual && 'ритуал'].filter(Boolean).join(' · ')}</i>
                    </span>
                  </label>
                ))}
            </div>
          </section>
        ))
      )}
    </SheetModal>
  )
}

function SpellModal({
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
  const comps = [data?.components?.verbal && 'В', data?.components?.somatic && 'С', data?.components?.material && 'М']
    .filter(Boolean)
    .join(', ')
  // ячейки этого круга и выше — сотворить можно и усиленным
  const options = Object.entries(sc.spell_slots)
    .map(([c, s]) => ({ circle: Number(c), max: s.max, left: slotsLeft(Number(c)) }))
    .filter((o) => o.max > 0 && o.circle >= sp.level)
    .sort((a, b) => a.circle - b.circle)
  const firstFree = options.find((o) => o.left > 0)?.circle

  let cast: ReactNode
  if (!sp.prepared) {
    cast = prep ? (
      <button type="button" className="cs-btn cw-next" onClick={prep.onToggle} disabled={!prep.canPrepare} title={prep.canPrepare ? undefined : 'Подготовлено максимум — сначала отложите другое'}>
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
        {slotsLocked && (
          <span className="cw-field-note">Ячейки тратятся действиями способностей на листе; вернуть их — отдыхом.</span>
        )}
        {!slotsLocked && options.length === 0 && <span className="cw-field-note">Нет ячеек подходящего круга.</span>}
        {!slotsLocked && options.map((o) => (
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
      kicker={[sp.level === 0 ? 'заговор' : `${sp.level} круг`, data?.school, origin === 'race' ? 'расовая магия' : origin === 'subclass' ? 'от подкласса' : origin === 'engine' ? grantNote(sp) ?? 'дарованное' : null]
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
