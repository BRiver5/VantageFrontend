/**
 * /characters/:id/print — лист героя для печати на A4 (и «Сохранить как PDF»):
 * чёрно-белый, в духе бумажного листа. Первая страница — числа, навыки, атаки,
 * снаряжение, умения и личность; вторая — заклинания; третья — предыстория и
 * заметки, если они есть. С `?auto=1` (кнопка на листе) печать стартует сама.
 * Открывается и для чужого листа «по ссылке» — без входа.
 *
 * Первая страница — ровно один лист: что не влезло, уходит компактным
 * «продолжением» в начало следующей страницы (см. usePageSpill). В режиме
 * «Настроить лист» любой текст правится прямо на бумаге, блоки первой страницы
 * перетаскиваются между колонками и скрываются; всё запоминается на этом устройстве.
 */
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  EyeOff,
  GripVertical,
  Minus,
  Rows3,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  WalletCards,
} from 'lucide-react'
import { cleanDescription } from '../api'
import { parseAbilityText } from '../abilities/AbilityText'
import { buildAttacks, buildFeatureRows } from '../characters/sheet/sheetRows'
import { ABILITY_LABELS } from '../types/character'
import type { SheetView } from '../types/character'
import {
  classesLine,
  clip,
  COINS,
  printAbilities,
  printItems,
  printSkills,
  printSpellLevels,
  ruDice,
  signed,
} from './sheetPrint'
import { usePrintData, usePrintDocument, type PrintData } from './usePrintData'
import { E } from './Editable'
import { PrintEditContext } from './printEditContext'
import {
  addExtraRows,
  BLOCK_LABEL,
  DEFAULT_PREFS,
  EXTRA_ROW_BLOCKS,
  hasSpill,
  isDefaultPrefs,
  loadPrefs,
  moveBlock,
  nudgeBlock,
  savePrefs,
  setHidden,
  withEdit,
  type BlockId,
  type PrintPrefs,
  type Spill,
} from './printLayout'
import { usePageSpill } from './usePageSpill'
import './print-sheet.css'

export default function CharacterPrintPage() {
  const { id } = useParams<{ id: string }>()
  const [params] = useSearchParams()
  const state = usePrintData(id)
  const ready = state.status === 'ready'
  usePrintDocument(ready, params.get('auto') === '1', ready ? `${state.data.view.basic_info.name || 'Герой'} — лист персонажа` : null)

  const [prefs, setPrefs] = useState<PrintPrefs>(() => loadPrefs(id ?? ''))
  const [editing, setEditing] = useState(false)
  useEffect(() => setPrefs(loadPrefs(id ?? '')), [id])
  const update = useCallback(
    (fn: (p: PrintPrefs) => PrintPrefs) =>
      setPrefs((p) => {
        const next = fn(p)
        savePrefs(id ?? '', next)
        return next
      }),
    [id],
  )
  const custom = !isDefaultPrefs(prefs)
  const editCtx = useMemo(
    () => ({
      editing,
      edits: prefs.edits,
      save: (k: string, original: string, text: string) => update((p) => ({ ...p, edits: withEdit(p.edits, k, original, text) })),
    }),
    [editing, prefs.edits, update],
  )

  return (
    <div className={`ps-root${editing ? ' is-editing' : ''}`}>
      <nav className="ps-toolbar">
        <Link to={`/characters/${id}`} className="back-link back-link--btn">
          <ChevronLeft aria-hidden="true" /> к листу
        </Link>
        <span className="ps-toolbar-hint">
          {editing
            ? 'Щёлкните по тексту, чтобы поправить. Блоки первой страницы тащите за ⋮⋮ или двигайте стрелками; «+ строка» добавляет пустые строки для записи.'
            : 'A4, книжная ориентация. В окне печати можно выбрать «Сохранить как PDF».'}
        </span>
        <button type="button" className={`cw-mini-btn${editing ? ' is-on' : ''}`} onClick={() => setEditing((e) => !e)} aria-pressed={editing}>
          <SlidersHorizontal aria-hidden="true" /> {editing ? 'Готово' : 'Настроить лист'}
        </button>
        {custom && (
          <button
            type="button"
            className="cw-mini-btn"
            title="Вернуть исходный текст и расстановку"
            onClick={() => {
              if (window.confirm('Сбросить все правки текста, добавленные строки и расстановку блоков?')) update(() => DEFAULT_PREFS)
            }}
          >
            <RotateCcw aria-hidden="true" /> сбросить
          </button>
        )}
        <Link to={`/characters/${id}/spell-cards`} className="cw-mini-btn">
          <WalletCards aria-hidden="true" /> карточки заклинаний
        </Link>
        <button type="button" className="cs-btn" onClick={() => window.print()} disabled={!ready}>
          <Printer aria-hidden="true" /> Печать
        </button>
        {editing && (
          <button
            type="button"
            className={`cw-mini-btn${prefs.lined ? ' is-on' : ''}`}
            aria-pressed={prefs.lined}
            title="Расчертить свободное место внизу блоков линиями для записи"
            onClick={() => update((p) => ({ ...p, lined: !p.lined }))}
          >
            <Rows3 aria-hidden="true" /> линовка {prefs.lined ? 'вкл.' : 'выкл.'}
          </button>
        )}
        {editing && prefs.layout.hidden.length > 0 && (
          <div className="ps-hidden-list">
            Скрыто:
            {prefs.layout.hidden.map((b) => (
              <button key={b} type="button" className="cw-mini-btn" onClick={() => update((p) => ({ ...p, layout: setHidden(p.layout, b, false) }))}>
                <Plus aria-hidden="true" /> {BLOCK_LABEL[b]}
              </button>
            ))}
          </div>
        )}
      </nav>
      {state.status === 'loading' && (
        <p className="muted ps-status">
          <Loader2 className="cw-spin" aria-hidden="true" /> Готовим лист к печати…
        </p>
      )}
      {state.status === 'error' && <p className="auth-error ps-status">{state.message}</p>}
      {ready && (
        <PrintEditContext.Provider value={editCtx}>
          <PrintSheet data={state.data} prefs={prefs} editing={editing} update={update} />
        </PrintEditContext.Provider>
      )}
    </div>
  )
}

/** Текст умения одной строкой: без служебных строк уровня и требования */
function featurePlain(raw: string): string {
  return parseAbilityText(cleanDescription(raw))
    .blocks.map((b) => (b.kind === 'list' ? `${b.intro} ${b.items.join('; ')}` : b.lead ? `${b.lead}. ${b.text}` : b.text))
    .join(' ')
}

/** Подписанное поле: значение над линией, подпись под ней — как на бумажном листе */
function Field({ k, label, value, wide }: { k: string; label: string; value: string; wide?: boolean }) {
  return (
    <div className={`ps-field${wide ? ' is-wide' : ''}`}>
      <E k={k} text={value} className="ps-field-value" />
      <span className="ps-field-label">{label}</span>
    </div>
  )
}

/** Кружок владения: пустой, закрашенный, двойной (компетентность) */
function Dot({ level }: { level: 0 | 1 | 2 }) {
  return <span className={`ps-dot is-${level}`} aria-label={level === 2 ? 'компетентность' : level === 1 ? 'владение' : undefined} />
}

/** Число в рамке с подписью: КД, инициатива, скорость */
function Stat({ k, label, value }: { k: string; label: string; value: string }) {
  return (
    <div className="ps-stat">
      <b>
        <E k={k} text={value} />
      </b>
      <span>{label}</span>
    </div>
  )
}

function Box({ title, children, className = '', lined }: { title: string; children: ReactNode; className?: string; lined?: boolean }) {
  return (
    <section className={`ps-box ${className}`}>
      <h3 className="ps-box-title">{title}</h3>
      {children}
      {/* свободное место внизу растянутого блока — линии для записи от руки */}
      {lined && <div className="ps-fill" aria-hidden="true" />}
    </section>
  )
}

/** Пустые кружки для отметок: ячейки, спасброски от смерти */
const Circles = ({ n, filled = 0 }: { n: number; filled?: number }) => (
  <span className="ps-circles" aria-label={`${n}`}>
    {Array.from({ length: n }, (_, i) => (
      <span key={i} className={`ps-circle${i < filled ? ' is-on' : ''}`} />
    ))}
  </span>
)

/** Часть блока: строки [from, to) и пометка «продолжение» */
interface Part {
  from: number
  to?: number
  cont?: boolean
}
const FULL: Part = { from: 0 }

function PrintSheet({
  data,
  prefs,
  editing,
  update,
}: {
  data: PrintData
  prefs: PrintPrefs
  editing: boolean
  update: (fn: (p: PrintPrefs) => PrintPrefs) => void
}) {
  const v = data.view
  const info = v.basic_info
  const abilities = printAbilities(v)
  const skills = printSkills(v)
  const mod = (k: keyof SheetView['ability_scores']) => v.ability_scores[k].modifier ?? 0
  const attacks = buildAttacks(v, mod, v.proficiency_bonus)
  const features = buildFeatureRows(v, data.feats)
  // чем больше умений, тем короче их тексты — чтобы первая страница не расползалась
  const featLen = features.length > 18 ? 0 : features.length > 12 ? 90 : features.length > 7 ? 160 : 260
  const items = printItems(v)
  const levels = printSpellLevels(v, data.lookup)
  const sc = v.spellcasting
  const caster = info.classes.find((c) => c.is_caster)
  const flags = v.extras?.flags ?? []
  const race = [info.race.name, info.subrace?.name].filter((x) => x && x !== '—').join(', ')
  // все поля внешности — и пустые: на бумаге это линия, чтобы вписать от руки
  const looks = (
    [
      ['Пол', info.gender],
      ['Возраст', info.age != null ? String(info.age) : ''],
      ['Рост', info.height],
      ['Вес', info.weight],
      ['Глаза', info.eyes],
      ['Кожа', info.skin],
      ['Волосы', info.hair],
    ] as [string, string | null | undefined][]
  ).map(([label, x]) => [label, x && String(x).trim() !== '-' ? String(x).trim() : ''] as [string, string])
  const p = v.personality
  const hasStory = !!(v.backstory.trim() || v.notes.trim())
  const hasSpells = sc.is_spellcaster || levels.length > 0
  const layout = prefs.layout
  const extra = (b: BlockId) => Array.from({ length: prefs.extra[b] ?? 0 }, (_, i) => i)
  const lined = prefs.lined

  // строки умений: сами умения и (последней строкой) «Помнить за столом»
  type FeatureRow = { f: (typeof features)[number] } | { flags: true } | { extra: number }
  const featureRows: FeatureRow[] = [
    ...features.map((f) => ({ f })),
    ...(flags.length ? [{ flags: true as const }] : []),
    ...extra('features').map((n) => ({ extra: n })),
  ]

  const colsRef = useRef<HTMLDivElement>(null)
  const spill = usePageSpill(colsRef, [layout, prefs.edits, prefs.extra, prefs.lined, data])
  const measuring = spill === null
  const sp: Spill = spill ?? { keep: {}, whole: [] }

  /* ---------- блоки ---------- */

  const title = (t: string, part: Part) => (part.cont ? `${t} (продолжение)` : t)
  const slice = <T,>(list: T[], part: Part) => list.slice(part.from, part.to)

  const blocks: Record<BlockId, (part: Part) => ReactNode> = {
    abilities: () => (
      <div className="ps-abilities-wrap">
        <div className="ps-abilities">
          {abilities.map((a) => (
            <div key={a.key} className="ps-ability">
              <span className="ps-ability-name">{a.label}</span>
              <b className="ps-ability-mod">
                <E k={`ab.${a.key}.mod`} text={a.mod} />
              </b>
              <span className="ps-ability-score">
                <E k={`ab.${a.key}.score`} text={String(a.score)} />
              </span>
            </div>
          ))}
        </div>
        <div className="ps-abilities-side">
          <div className="ps-pill">
            <b className="ps-pill-box">
              <E k="inspiration" text={v.combat.inspiration ? '✓' : ''} />
            </b>
            <span>Вдохновение</span>
          </div>
          <div className="ps-pill">
            <b className="ps-pill-box">
              <E k="pb" text={signed(v.proficiency_bonus)} />
            </b>
            <span>Бонус мастерства</span>
          </div>
          <Box title="Спасброски">
            <ul className="ps-checklist">
              {abilities.map((a) => (
                <li key={a.key}>
                  <Dot level={a.saveProf ? 1 : 0} />
                  <b>
                    <E k={`save.${a.key}`} text={a.save} />
                  </b>{' '}
                  {a.label}
                </li>
              ))}
            </ul>
          </Box>
          <Box title="Навыки">
            <ul className="ps-checklist">
              {skills.map((s) => (
                <li key={s.key}>
                  <Dot level={s.prof} />
                  <b>
                    <E k={`skill.${s.key}`} text={s.mod} />
                  </b>{' '}
                  {s.label} <i>({s.abbr})</i>
                </li>
              ))}
            </ul>
          </Box>
        </div>
      </div>
    ),
    passive: () => (
      <div className="ps-pill ps-pill--wide">
        <b className="ps-pill-box">
          <E k="passive" text={String(v.combat.passive_perception)} />
        </b>
        <span>Пассивная Мудрость (Внимательность)</span>
      </div>
    ),
    profs: () => (
      <Box title="Владения и языки" lined={lined}>
        <dl className="ps-profs">
          {(
            [
              ['armor', 'Доспехи', v.proficiencies.armor],
              ['weapons', 'Оружие', v.proficiencies.weapons],
              ['tools', 'Инструменты', v.proficiencies.tools],
              ['languages', 'Языки', v.proficiencies.languages],
            ] as const
          ).map(([key, label, list]) => (
            <div key={key}>
              <dt>{label}:</dt>{' '}
              <dd>
                <E k={`prof.${key}`} text={list.length ? list.join(', ') : '—'} multiline />
              </dd>
            </div>
          ))}
          {extra('profs').map((n) => (
            <div key={`x${n}`} className="ps-extra-row">
              <E k={`prof.x${n}`} text="" multiline />
            </div>
          ))}
        </dl>
      </Box>
    ),
    combat: () => (
      <div className="ps-combat">
        <div className="ps-stats-row">
          <Stat k="ac" label="Класс доспеха" value={String(v.combat.armor_class)} />
          <Stat k="init" label="Инициатива" value={signed(v.combat.initiative)} />
          <Stat k="speed" label="Скорость" value={`${v.combat.speed} фт.`} />
        </div>
        <div className="ps-hp">
          <div className="ps-hp-max">
            Максимум хитов:{' '}
            <b>
              <E k="hp.max" text={String(v.combat.hit_points.max)} />
            </b>
          </div>
          <div className="ps-hp-write" />
          <span className="ps-field-label">Текущие хиты</span>
        </div>
        <div className="ps-hp ps-hp--temp">
          <div className="ps-hp-write" />
          <span className="ps-field-label">Временные хиты</span>
        </div>
        <div className="ps-stats-row">
          <div className="ps-stat ps-stat--text">
            <span className="ps-stat-sub">
              Всего: <E k="hd" text={ruDice(v.combat.hit_dice.total)} />
            </span>
            <span className="ps-hp-write ps-hp-write--sm" />
            <span>Кости хитов</span>
          </div>
          <div className="ps-stat ps-stat--text">
            <span className="ps-death">
              Успехи <Circles n={3} />
            </span>
            <span className="ps-death">
              Провалы <Circles n={3} />
            </span>
            <span>Спасброски от смерти</span>
          </div>
        </div>
      </div>
    ),
    attacks: (part) => (
      <Box title={title('Атаки и заклинания', part)} lined={lined && !part.cont}>
        <table className="ps-table">
          <thead>
            <tr>
              <th>Название</th>
              <th>Бонус</th>
              <th>Урон / вид</th>
            </tr>
          </thead>
          <tbody>
            {slice([...attacks.map((a) => ({ a })), ...extra('attacks').map((n) => ({ n }))], part).map((row) =>
              'n' in row ? (
                <tr key={`x${row.n}`} data-item="" className="ps-extra-row">
                  <td>
                    <E k={`atk.x${row.n}.name`} text="" />
                  </td>
                  <td>
                    <E k={`atk.x${row.n}.bonus`} text="" />
                  </td>
                  <td>
                    <E k={`atk.x${row.n}.dmg`} text="" />
                  </td>
                </tr>
              ) : (
              <tr key={row.a.key} data-item="">
                <td>
                  <E k={`atk.${row.a.key}.name`} text={row.a.name + (row.a.range ? ` · ${row.a.range}` : '')} />
                </td>
                <td>
                  <E k={`atk.${row.a.key}.bonus`} text={signed(row.a.attack_bonus)} />
                </td>
                <td>
                  <E
                    k={`atk.${row.a.key}.dmg`}
                    text={`${ruDice(row.a.damage)} ${row.a.damage_type}${row.a.versatile ? ` (${ruDice(row.a.versatile)} двумя руками)` : ''}`}
                    multiline
                  />
                </td>
              </tr>
              ),
            )}
          </tbody>
        </table>
        {!part.cont && (v.extras?.perAction ?? 1) > 1 && <p className="ps-note">Атак за действие «Атака»: {v.extras?.perAction}</p>}
      </Box>
    ),
    equipment: (part) => (
      <Box title={title('Снаряжение', part)} lined={lined && !part.cont} className="ps-equipment">
        {!part.cont && (
          <div className="ps-coins">
            {COINS.map((c) => (
              <span key={c.key}>
                <i>{c.label}</i>
                <b>
                  <E k={`coin.${c.key}`} text={v.inventory.currency[c.key] ? String(v.inventory.currency[c.key]) : ''} />
                </b>
              </span>
            ))}
          </div>
        )}
        <ul className={`ps-items${part.cont ? ' is-cont' : ''}`}>
          {slice([...items.map((it, i) => ({ it, i })), ...extra('equipment').map((n) => ({ n }))], part).map((row) =>
            'n' in row ? (
              <li key={`x${row.n}`} data-item="" className="ps-extra-row">
                <E k={`item.x${row.n}`} text="" />
              </li>
            ) : (
              <li key={row.i} data-item="">
                <E
                  k={`item.${row.i}`}
                  text={`${row.it.name}${row.it.qty > 1 ? ` ×${row.it.qty}` : ''}${row.it.marks ? ` (${row.it.marks})` : ''}`}
                />
              </li>
            ),
          )}
        </ul>
      </Box>
    ),
    persona: () => (
      <Box title="Личность" className="ps-persona">
        {(
          [
            ['traits', 'Черты характера', p.traits],
            ['ideals', 'Идеалы', p.ideals],
            ['bonds', 'Привязанности', p.bonds],
            ['flaws', 'Слабости', p.flaws],
          ] as const
        ).map(([key, label, text]) => (
          <div key={key} className="ps-persona-row">
            <span className="ps-field-label">{label}</span>
            <p>
              <E k={`persona.${key}`} text={text.trim() ? clip(text, 240) : ''} multiline />
            </p>
          </div>
        ))}
      </Box>
    ),
    looks: () => (
      <Box title="Внешность" className="ps-looks-box">
        <div className="ps-looks">
          {looks.map(([label, val]) => (
            <Field key={label} k={`look.${label}`} label={label} value={val} />
          ))}
        </div>
      </Box>
    ),
    features: (part) => (
      <Box title={title('Умения и особенности', part)} className="ps-features" lined={lined && !part.cont}>
        {slice(featureRows, part).map((row) =>
          'extra' in row ? (
            <p key={`x${row.extra}`} data-item="" className="ps-extra-row">
              <E k={`feat.x${row.extra}`} text="" multiline />
            </p>
          ) : 'flags' in row ? (
            <div key="flags" data-item="">
              <h4 className="ps-sub">Помнить за столом</h4>
              <ul className="ps-flags">
                {flags.map((f) => (
                  <li key={f.key}>
                    <E k={`flag.${f.key}`} text={f.label} />
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p key={row.f.key} className={row.f.disabled ? 'is-off' : ''} data-item="">
              <b>
                <E k={`feat.${row.f.key}.title`} text={`${row.f.title.replace(/\.$/, '')}.`} />
              </b>{' '}
              {row.f.sub && <i>{row.f.sub.replace(/\.$/, '')}. </i>}
              <E k={`feat.${row.f.key}.text`} text={featLen ? clip(featurePlain(row.f.text), featLen) : ''} multiline />
            </p>
          ),
        )}
      </Box>
    ),
  }

  /* ---------- расстановка ---------- */

  const [drag, setDrag] = useState<BlockId | null>(null)
  const [over, setOver] = useState<{ col: number; before: BlockId | null } | null>(null)
  const dropTo = (col: number, before: BlockId | null) => {
    if (drag) update((pr) => ({ ...pr, layout: moveBlock(pr.layout, drag, col, before) }))
    setDrag(null)
    setOver(null)
  }
  const onSlotOver = (e: DragEvent, col: number, id: BlockId, next: BlockId | null) => {
    if (!drag) return
    e.preventDefault()
    e.stopPropagation()
    const r = e.currentTarget.getBoundingClientRect()
    const before = e.clientY < r.top + r.height / 2 ? id : next
    if (over?.col !== col || over.before !== before) setOver({ col, before })
  }

  const visibleCols = layout.cols.map((c) => c.filter((b) => !layout.hidden.includes(b)))
  const contBlocks: { id: BlockId; part: Part }[] = []

  const page1 = visibleCols.map((col, ci) => {
    const shown = col.filter((b) => measuring || !sp.whole.includes(b))
    for (const b of col) {
      if (measuring) break
      if (sp.whole.includes(b)) contBlocks.push({ id: b, part: FULL })
      else if (sp.keep[b] !== undefined) contBlocks.push({ id: b, part: { from: sp.keep[b]!, cont: true } })
    }
    return (
      <div
        key={ci}
        className={`ps-col${over?.col === ci && over.before === null ? ' is-drop-end' : ''}`}
        onDragOver={(e) => {
          if (!drag) return
          e.preventDefault()
          if (over?.col !== ci || over.before !== null) setOver({ col: ci, before: null })
        }}
        onDrop={(e) => {
          e.preventDefault()
          dropTo(ci, over?.col === ci ? over.before : null)
        }}
      >
        {shown.map((b, i) => {
          const part: Part = !measuring && sp.keep[b] !== undefined ? { from: 0, to: sp.keep[b] } : FULL
          const next = shown[i + 1] ?? null
          return (
            <div
              key={b}
              data-block={b}
              className={`ps-slot${i === shown.length - 1 ? ' is-last' : ''}${drag === b ? ' is-dragging' : ''}${over?.col === ci && over.before === b ? ' is-drop-before' : ''}`}
              onDragOver={(e) => onSlotOver(e, ci, b, next)}
            >
              {editing && (
                <div className="ps-slot-tools" contentEditable={false}>
                  <span
                    className="ps-slot-grip"
                    draggable
                    title="Перетащить блок"
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move'
                      e.dataTransfer.setData('text/plain', b)
                      setDrag(b)
                    }}
                    onDragEnd={() => {
                      setDrag(null)
                      setOver(null)
                    }}
                  >
                    <GripVertical aria-hidden="true" />
                  </span>
                  <span className="ps-slot-name">{BLOCK_LABEL[b]}</span>
                  {(
                    [
                      ['up', ArrowUp, 'Выше'],
                      ['down', ArrowDown, 'Ниже'],
                      ['left', ArrowLeft, 'В колонку левее'],
                      ['right', ArrowRight, 'В колонку правее'],
                    ] as const
                  ).map(([dir, Icon, label]) => (
                    <button key={dir} type="button" title={label} aria-label={`${label}: ${BLOCK_LABEL[b]}`} onClick={() => update((pr) => ({ ...pr, layout: nudgeBlock(pr.layout, b, dir) }))}>
                      <Icon aria-hidden="true" />
                    </button>
                  ))}
                  {EXTRA_ROW_BLOCKS.includes(b) && (
                    <>
                      <button type="button" title="Добавить пустую строку" aria-label={`Добавить строку: ${BLOCK_LABEL[b]}`} onClick={() => update((pr) => addExtraRows(pr, b, 1))}>
                        <Plus aria-hidden="true" />
                      </button>
                      {(prefs.extra[b] ?? 0) > 0 && (
                        <button type="button" title="Убрать добавленную строку" aria-label={`Убрать строку: ${BLOCK_LABEL[b]}`} onClick={() => update((pr) => addExtraRows(pr, b, -1))}>
                          <Minus aria-hidden="true" />
                        </button>
                      )}
                    </>
                  )}
                  <button type="button" title="Скрыть блок" aria-label={`Скрыть: ${BLOCK_LABEL[b]}`} onClick={() => update((pr) => ({ ...pr, layout: setHidden(pr.layout, b, true) }))}>
                    <EyeOff aria-hidden="true" />
                  </button>
                </div>
              )}
              {blocks[b](part)}
            </div>
          )
        })}
      </div>
    )
  })

  const contNode = contBlocks.length > 0 && hasSpill(sp) && (
    <div className="ps-cont">
      {contBlocks.map(({ id, part }) => (
        <div key={id} className={`ps-cont-slot is-${id}`}>
          {blocks[id](part)}
        </div>
      ))}
    </div>
  )

  return (
    <div className="ps-paper">
      {/* ---------- страница 1: ровно один лист ---------- */}
      <section className="ps-page ps-page--first">
        <header className="ps-head">
          <div className="ps-name">
            <E k="name" text={info.name || ''} className="ps-field-value" />
            <span className="ps-field-label">Имя персонажа</span>
          </div>
          <div className="ps-head-grid">
            <Field k="head.class" label="Класс и уровень" value={classesLine(info)} wide />
            <Field k="head.bg" label="Предыстория" value={info.background?.name && info.background.name !== '—' ? info.background.name : ''} />
            <Field k="head.player" label="Игрок" value={info.player_display_name ?? ''} />
            <Field k="head.race" label="Раса" value={race} />
            <Field k="head.align" label="Мировоззрение" value={info.alignment ?? ''} />
            <Field k="head.xp" label="Опыт" value={info.experience_points ? String(info.experience_points) : ''} />
            <Field k="head.level" label="Уровень" value={String(info.total_level)} />
          </div>
        </header>
        <div className="ps-cols" ref={colsRef}>
          {page1}
        </div>
      </section>

      {/* ---------- страница 2: продолжение первой и заклинания ---------- */}
      {(hasSpells || contNode) && (
        <section className="ps-page ps-page--break">
          {contNode}
          {hasSpells && (
            <Fragment>
              <header className="ps-head ps-head--spells">
                <div className="ps-name">
                  <E k="spells.caster" text={caster?.name ?? info.name ?? ''} className="ps-field-value" />
                  <span className="ps-field-label">Заклинатель</span>
                </div>
                <div className="ps-stats-row">
                  <Stat
                    k="spells.ability"
                    label="Базовая характеристика"
                    value={sc.spellcasting_ability ? ABILITY_LABELS[sc.spellcasting_ability].label : '—'}
                  />
                  <Stat k="spells.dc" label="Сл спасброска" value={sc.spell_save_dc != null ? String(sc.spell_save_dc) : '—'} />
                  <Stat k="spells.atk" label="Бонус атаки" value={sc.spell_attack_bonus != null ? signed(sc.spell_attack_bonus) : '—'} />
                </div>
              </header>
              <p className="ps-legend">
                <span className="ps-check is-on" /> подготовлено · <span className="ps-check" /> не подготовлено (можно отмечать карандашом) · К —
                концентрация · Р — ритуал
              </p>
              <div className="ps-spells">
                {levels.map((l) => (
                  <section key={l.level} className="ps-spell-level">
                    <header>
                      <b>{l.level === 0 ? 'Заговоры' : `${l.level} круг`}</b>
                      {l.slots > 0 && (
                        <span>
                          {l.pact ? 'ячейки договора' : 'ячейки'} <Circles n={l.slots} />
                        </span>
                      )}
                    </header>
                    {l.spells.length === 0 && <p className="ps-note">—</p>}
                    <ul>
                      {l.spells.map((s) => (
                        <li key={s.name}>
                          {s.fixed ? <span className="ps-check is-none" /> : <span className={`ps-check${s.prepared ? ' is-on' : ''}`} />}
                          <span className="ps-spell-main">
                            <b>
                              <E k={`spell.${s.name}.name`} text={s.name} />
                            </b>
                            {(s.conc || s.ritual) && <em> {[s.conc && 'К', s.ritual && 'Р'].filter(Boolean).join(' ')}</em>}
                            {s.note && <i> · {s.note}</i>}
                            <span className="ps-spell-facts">
                              <E k={`spell.${s.name}.facts`} text={[s.school, s.time, s.range, s.components, s.duration].filter(Boolean).join(' · ')} multiline />
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </Fragment>
          )}
        </section>
      )}

      {/* ---------- страница 3: предыстория и заметки ---------- */}
      {hasStory && (
        <section className="ps-page ps-page--break">
          {v.backstory.trim() && (
            <Box title="Предыстория персонажа">
              <div className="ps-prose">
                <E k="backstory" text={cleanDescription(v.backstory).trim()} multiline />
              </div>
            </Box>
          )}
          {v.notes.trim() && (
            <Box title="Заметки">
              <div className="ps-prose">
                <E k="notes" text={cleanDescription(v.notes).trim()} multiline />
              </div>
            </Box>
          )}
        </section>
      )}
    </div>
  )
}
