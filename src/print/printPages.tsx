/**
 * Страницы листа после первой: заклинания (числа заклинателя, круги с ячейками, отметки
 * подготовки) и предыстория с заметками. Панель блока в «Настроить лист»: перетащить,
 * стрелки, пустые строки, скрыть — и на первой странице, и в продолжении.
 */
import type { ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, EyeOff, GripVertical, Minus, Plus } from 'lucide-react'
import { cleanDescription } from '../api'
import { ABILITY_LABELS } from '../types/character'
import type { SheetView } from '../types/character'
import { E } from './Editable'
import { Box, Circles, Stat } from './printBits'
import { addExtraRows, BLOCK_LABEL, EXTRA_ROW_BLOCKS, nudgeBlock, setHidden, type BlockId, type PrintPrefs } from './printLayout'
import { signed, type PrintSpellLevel } from './sheetPrint'

/** Вторая страница: заклинатель, его числа и заклинания по кругам */
export function SpellsPage({ view, levels }: { view: SheetView; levels: PrintSpellLevel[] }) {
  const info = view.basic_info
  const sc = view.spellcasting
  const caster = info.classes.find((c) => c.is_caster)
  return (
    <>
      <header className="ps-head ps-head--spells">
        <div className="ps-name">
          <E k="spells.caster" text={caster?.name ?? info.name ?? ''} className="ps-field-value" />
          <span className="ps-field-label">Заклинатель</span>
        </div>
        <div className="ps-stats-row">
          <Stat k="spells.ability" label="Базовая характеристика" value={sc.spellcasting_ability ? ABILITY_LABELS[sc.spellcasting_ability].label : '—'} />
          <Stat k="spells.dc" label="Сл спасброска" value={sc.spell_save_dc != null ? String(sc.spell_save_dc) : '—'} />
          <Stat k="spells.atk" label="Бонус атаки" value={sc.spell_attack_bonus != null ? signed(sc.spell_attack_bonus) : '—'} />
        </div>
      </header>
      <p className="ps-legend">
        <span className="ps-check is-on" /> подготовлено · <span className="ps-check" /> не подготовлено (можно отмечать карандашом) · К — концентрация · Р —
        ритуал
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
    </>
  )
}

/** Третья страница: предыстория и заметки (только непустые) */
export function StoryPage({ view: v }: { view: SheetView }) {
  return (
    <>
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
    </>
  )
}

/** Панель блока в «Настроить лист»: перетащить, стрелки, строки, скрыть. И на первой странице, и в продолжении */
export function SlotTools({
  b,
  cont = false,
  prefs,
  update,
  onDragStart,
  onDragEnd,
}: {
  b: BlockId
  cont?: boolean
  prefs: PrintPrefs
  update: (fn: (p: PrintPrefs) => PrintPrefs) => void
  onDragStart: (b: BlockId) => void
  onDragEnd: () => void
}): ReactNode {
  return (
    <div className="ps-slot-tools" contentEditable={false}>
      <span
        className="ps-slot-grip"
        draggable
        title="Перетащить блок"
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move'
          e.dataTransfer.setData('text/plain', b)
          onDragStart(b)
        }}
        onDragEnd={onDragEnd}
      >
        <GripVertical aria-hidden="true" />
      </span>
      <span className="ps-slot-name">
        {BLOCK_LABEL[b]}
        {cont ? ' (продолжение)' : ''}
      </span>
      {(
        [
          ['up', ArrowUp, 'Выше'],
          ['down', ArrowDown, 'Ниже'],
          ['left', ArrowLeft, 'В колонку левее'],
          ['right', ArrowRight, 'В колонку правее'],
        ] as const
      ).map(([dir, Icon, label]) => (
        <button
          key={dir}
          type="button"
          title={label}
          aria-label={`${label}: ${BLOCK_LABEL[b]}`}
          onClick={() => update((pr) => ({ ...pr, layout: nudgeBlock(pr.layout, b, dir) }))}
        >
          <Icon aria-hidden="true" />
        </button>
      ))}
      {EXTRA_ROW_BLOCKS.includes(b) && (
        <>
          <button
            type="button"
            title="Добавить пустую строку"
            aria-label={`Добавить строку: ${BLOCK_LABEL[b]}`}
            onClick={() => update((pr) => addExtraRows(pr, b, 1))}
          >
            <Plus aria-hidden="true" />
          </button>
          {(prefs.extra[b] ?? 0) > 0 && (
            <button
              type="button"
              title="Убрать добавленную строку"
              aria-label={`Убрать строку: ${BLOCK_LABEL[b]}`}
              onClick={() => update((pr) => addExtraRows(pr, b, -1))}
            >
              <Minus aria-hidden="true" />
            </button>
          )}
        </>
      )}
      <button
        type="button"
        title="Скрыть блок"
        aria-label={`Скрыть: ${BLOCK_LABEL[b]}`}
        onClick={() => update((pr) => ({ ...pr, layout: setHidden(pr.layout, b, true) }))}
      >
        <EyeOff aria-hidden="true" />
      </button>
    </div>
  )
}
