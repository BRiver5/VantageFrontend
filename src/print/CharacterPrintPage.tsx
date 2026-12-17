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
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ChevronLeft, Loader2, Plus, Printer, RotateCcw, Rows3, SlidersHorizontal, WalletCards } from 'lucide-react'
import { classesLine, printSpellLevels } from './sheetPrint'
import { usePrintData, usePrintDocument, type PrintData } from './usePrintData'
import { E } from './Editable'
import { PrintEditContext } from './printEditContext'
import {
  BLOCK_LABEL,
  DEFAULT_PREFS,
  hasSpill,
  isDefaultPrefs,
  loadPrefs,
  moveBlock,
  savePrefs,
  setHidden,
  withEdit,
  type BlockId,
  type PrintPrefs,
  type Spill,
} from './printLayout'
import { usePageSpill } from './usePageSpill'
import { Field } from './printBits'
import { FULL, sheetBlocks, type Part } from './printBlocks'
import { SlotTools, SpellsPage, StoryPage } from './printPages'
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
        <button
          type="button"
          className={`cw-mini-btn${editing ? ' is-on' : ''}`}
          onClick={() => setEditing((e) => !e)}
          aria-pressed={editing}
          data-tour="print-setup"
        >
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
        <button type="button" className="cs-btn" onClick={() => window.print()} disabled={!ready} data-tour="print-go">
          <Printer aria-hidden="true" /> Печать
        </button>
        {editing && (
          <button
            type="button"
            className={`cw-mini-btn${prefs.lined ? ' is-on' : ''}`}
            aria-pressed={prefs.lined}
            title="Расчертить свободное место внизу блоков линиями для записи"
            data-tour="print-lined"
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
  const levels = printSpellLevels(v, data.lookup)
  const sc = v.spellcasting
  const race = [info.race.name, info.subrace?.name].filter((x) => x && x !== '—').join(', ')
  const hasStory = !!(v.backstory.trim() || v.notes.trim())
  const hasSpells = sc.is_spellcaster || levels.length > 0
  const layout = prefs.layout
  const blocks = sheetBlocks(data, prefs)

  const colsRef = useRef<HTMLDivElement>(null)
  const spill = usePageSpill(colsRef, [layout, prefs.edits, prefs.extra, prefs.lined, data])
  const measuring = spill === null
  const sp: Spill = spill ?? { keep: {}, whole: [] }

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

  /** Панель блока в «Настроить лист» — и на первой странице, и в продолжении */
  const slotTools = (b: BlockId, cont = false) => (
    <SlotTools
      b={b}
      cont={cont}
      prefs={prefs}
      update={update}
      onDragStart={setDrag}
      onDragEnd={() => {
        setDrag(null)
        setOver(null)
      }}
    />
  )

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
              {editing && slotTools(b)}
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
        <div key={id} className={`ps-cont-slot is-${id}${drag === id ? ' is-dragging' : ''}`}>
          {editing && slotTools(id, true)}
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
          {hasSpells && <SpellsPage view={v} levels={levels} />}
        </section>
      )}

      {/* ---------- страница 3: предыстория и заметки ---------- */}
      {hasStory && (
        <section className="ps-page ps-page--break">
          <StoryPage view={v} />
        </section>
      )}
    </div>
  )
}
