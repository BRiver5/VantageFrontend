/**
 * Панель чисел: система счёта, шрифт, размер, краска и материал; своё слово на грани вместо числа.
 */
import { useState } from 'react'
import { DICE_FONTS, diceFont, fontCss, loadDiceFont } from '../design/fonts'
import { SYSTEM_TITLES, glyphText } from '../design/numbers'
import { LABEL_MAX, NUMBER_SYSTEMS, defaultNumbers, numbersOf, type DiceDesign, type DieKind, type NumberStyle } from '../design/types'
import { useAsync } from '../../hooks/useAsync'
import { Row, Slider, Choice, PaintPicker } from './controls'
import { MaterialRow } from './layerOptions'

/* ---------- числа ---------- */

export function NumbersPanel({
  design,
  die,
  face,
  onChange,
}: {
  design: DiceDesign
  die: DieKind
  /** значение выбранной грани: для своего слова на ней */
  face?: number
  onChange: (d: DiceDesign) => void
}) {
  const own = !!design.dice[die].numbers
  const style = numbersOf(design, die)
  const [, tick] = useState(0)
  const set = (p: Partial<NumberStyle>) => {
    const next = { ...style, ...p }
    onChange(own ? { ...design, dice: { ...design.dice, [die]: { ...design.dice[die], numbers: next } } } : { ...design, numbers: next })
  }
  // образцы шрифтов: подгружаем по мере показа
  useAsync(
    [],
    () => Promise.all(DICE_FONTS.map((f) => loadDiceFont(f))),
    () => tick((t) => t + 1),
  )
  const usesFont = style.system !== 'pips' && style.system !== 'custom' && style.system !== 'runes'
  const fonts = style.system === 'script' ? DICE_FONTS.filter((f) => f.script) : DICE_FONTS.filter((f) => !f.script)
  return (
    <>
      <Row label="Для кубиков">
        <Choice
          value={own ? 'die' : 'all'}
          options={[
            ['all', 'Всех'],
            ['die', `Только ${die}`],
          ]}
          onChange={(v) => {
            if (v === 'all' && own && !window.confirm(`У ${die} свои настройки чисел — они заменятся общими для набора. Продолжить?`)) return
            onChange(
              v === 'die'
                ? { ...design, dice: { ...design.dice, [die]: { ...design.dice[die], numbers: { ...design.numbers } } } }
                : { ...design, dice: { ...design.dice, [die]: { ...design.dice[die], numbers: null } } },
            )
          }}
        />
      </Row>
      <Row label="Знаки">
        <select
          value={style.system}
          onChange={(e) => {
            const system = e.target.value as NumberStyle['system']
            const font = system === 'script' ? 'script-dethek' : diceFont(style.font).script ? defaultNumbers().font : style.font
            set({ system, font })
          }}
        >
          {NUMBER_SYSTEMS.map((s) => (
            <option key={s} value={s}>
              {SYSTEM_TITLES[s]}
            </option>
          ))}
        </select>
      </Row>
      {usesFont && (
        <div className="dw-fonts" role="listbox" aria-label="Шрифт">
          {fonts.map((f) => (
            <button
              key={f.id}
              type="button"
              role="option"
              aria-selected={f.id === style.font}
              className={f.id === style.font ? 'is-on' : ''}
              onClick={() => set({ font: f.id })}
            >
              <span className="dw-font-sample" style={{ font: fontCss(f, 22 * (f.scale ?? 1)) }}>
                {['1', '7', '13', '20'].map((v) => glyphText(style.system, v)).join(' ')}
              </span>
              <span className="dw-font-name">{f.title}</span>
            </button>
          ))}
        </div>
      )}
      <Row label="Краска" wide>
        <PaintPicker value={style.paint} onChange={(paint) => set({ paint })} />
      </Row>
      <MaterialRow value={style.material ?? 'paint'} onChange={(material) => set({ material })} />
      <Row label="Обводка">
        <span className="dw-inline">
          <input
            type="checkbox"
            checked={!!style.outline}
            onChange={(e) => set({ outline: e.target.checked ? { color: '#1a1410', width: 0.06 } : null })}
            aria-label="Обводка"
          />
          {style.outline && (
            <>
              <input
                type="color"
                value={style.outline.color}
                onChange={(e) => set({ outline: { ...style.outline!, color: e.target.value } })}
                aria-label="Цвет обводки"
              />
              <Slider value={style.outline.width} min={0.01} max={0.25} onChange={(width) => set({ outline: { ...style.outline!, width } })} />
            </>
          )}
        </span>
      </Row>
      <Row label="Размер">
        <Slider value={style.size} min={0.4} max={1.8} onChange={(size) => set({ size })} />
      </Row>
      <Row label="Гравировка">
        <input type="checkbox" checked={style.engrave} onChange={(e) => set({ engrave: e.target.checked })} aria-label="Числа выгравированы" />
      </Row>
      {(style.system === 'arabic' || style.system === 'script') && (
        <Row label="Черта 6 и 9">
          <input type="checkbox" checked={style.mark69} onChange={(e) => set({ mark69: e.target.checked })} aria-label="Черта под 6 и 9" />
        </Row>
      )}
      {face !== undefined && face >= 0 && <FaceWord design={design} die={die} value={face} onChange={onChange} />}
      <Row label="Крит без числа">
        <input
          type="checkbox"
          checked={!!style.blankTop}
          onChange={(e) => set({ blankTop: e.target.checked })}
          aria-label="Старшая грань без числа (кроме d4)"
          title="Старшая грань без числа (кроме d4)"
        />
      </Row>
    </>
  )
}

/** Своё слово на грани вместо числа (у d4 — во всех углах, где стоит это число) */
function FaceWord({ design, die, value, onChange }: { design: DiceDesign; die: DieKind; value: number; onChange: (d: DiceDesign) => void }) {
  const key = String(value)
  const labels = design.dice[die].labels ?? {}
  const shown = die === 'd100' ? String(value).padStart(2, '0') : key
  const setWord = (text: string) => {
    const next = { ...labels }
    const t = [...text].slice(0, LABEL_MAX).join('')
    if (t.trim()) next[key] = t
    else delete next[key]
    const dieDesign = { ...design.dice[die] }
    if (Object.keys(next).length) dieDesign.labels = next
    else delete dieDesign.labels
    onChange({ ...design, dice: { ...design.dice, [die]: dieDesign } })
  }
  return (
    <Row label={`Текст на грани ${shown}`}>
      <input
        type="text"
        value={labels[key] ?? ''}
        maxLength={LABEL_MAX}
        placeholder={shown}
        onChange={(e) => setWord(e.target.value)}
        aria-label={`Своё слово вместо числа ${shown}`}
        title="Своё слово вместо числа — например «КРИТ» на 20. Пусто — обычное число. Бросок читается как прежде."
      />
    </Row>
  )
}
