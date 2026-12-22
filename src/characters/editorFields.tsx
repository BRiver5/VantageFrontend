/**
 * Поля окна «Правка листа»: плотные, как в редакторах для тех, кто знает
 * правила. Число со степпером, «авто / вручную» для производных значений,
 * сегменты, переключатели, списки-чипы и поиск по каталогу.
 */
import { applySmartSearch, useSmartRanks } from '../search/sectionSearch'
import { useId, useMemo, useState, type ReactNode } from 'react'
import { Search, Wand2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Button, Checkbox, CloseButton, NumberStepper, TextArea, TextField as KitTextField } from '../ui/kit'

const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`)

/** Раздел окна: значок, заголовок, подсказка и действия справа */
export function EdSection({
  id,
  icon: Icon,
  title,
  lead,
  actions,
  children,
}: {
  id: string
  icon: LucideIcon
  title: string
  lead?: string
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="ed-sec" id={`ed-${id}`} data-section={id}>
      <header className="ed-sec-head">
        <span className="ed-sec-ico">
          <Icon aria-hidden="true" />
        </span>
        <span className="ed-sec-titles">
          <h4>{title}</h4>
          {lead && <p>{lead}</p>}
        </span>
        {actions && <span className="ed-sec-actions">{actions}</span>}
      </header>
      <div className="ed-sec-body">{children}</div>
    </section>
  )
}

/** Подпись поля сверху и подсказка справа от неё */
export function EdField({
  label,
  hint,
  wide,
  className = '',
  as: Tag = 'div',
  children,
}: {
  label: string
  hint?: ReactNode
  wide?: boolean
  className?: string
  /** label — только для одиночного поля ввода: клик по подписи ставит в него курсор */
  as?: 'div' | 'label'
  children: ReactNode
}) {
  return (
    <Tag className={`ed-field${wide ? ' is-wide' : ''} ${className}`}>
      <span className="ed-label">
        {label}
        {hint != null && <em>{hint}</em>}
      </span>
      {children}
    </Tag>
  )
}

export function Stepper({
  value,
  onChange,
  min = -99,
  max = 999,
  disabled,
  sign,
  label = 'Число',
}: {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  disabled?: boolean
  /** показывать знак: +3 / −1 */
  sign?: boolean
  /** имя для чтения с экрана */
  label?: string
}) {
  return (
    <NumberStepper
      className="ed-step"
      editable
      label={label}
      value={value}
      onChange={onChange}
      min={min}
      max={max}
      disabled={disabled}
      format={sign ? signed : undefined}
    />
  )
}

export function NumField({
  label,
  hint,
  value,
  onChange,
  min,
  max,
  sign,
}: {
  label: string
  hint?: ReactNode
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  sign?: boolean
}) {
  return (
    <EdField label={label} hint={hint}>
      <Stepper value={value} onChange={onChange} min={min} max={max} sign={sign} label={label} />
    </EdField>
  )
}

/**
 * Производное число: «авто» — считается по правилам и показывается как есть,
 * «вручную» — степпер со своим значением.
 */
export function AutoNum({
  label,
  auto,
  computed,
  value,
  onAuto,
  onChange,
  min,
  max,
  sign,
  note,
}: {
  label: string
  auto: boolean
  /** значение по правилам; null — посчитать нельзя (нет снаряжения и т.п.) */
  computed: number | null
  value: number
  onAuto: (auto: boolean) => void
  onChange: (v: number) => void
  min?: number
  max?: number
  sign?: boolean
  note?: string
}) {
  const canAuto = computed != null
  const on = auto && canAuto
  return (
    <div className={`ed-field ed-auto${on ? ' is-auto' : ''}`}>
      <span className="ed-label">
        {label}
        <Button
          variant="quiet"
          className={on ? 'ed-auto-tag is-on' : 'ed-auto-tag'}
          icon={<Wand2 aria-hidden="true" />}
          onClick={() => onAuto(!on)}
          disabled={!canAuto}
          title={canAuto ? (on ? 'Считается по правилам — нажмите, чтобы вписать вручную' : `Вернуть расчёт по правилам (${sign ? signed(computed!) : computed})`) : 'Посчитать по правилам нельзя'}
        >
          {on ? 'авто' : 'вручную'}
        </Button>
      </span>
      <Stepper value={on ? computed! : value} onChange={onChange} min={min} max={max} sign={sign} disabled={on} label={label} />
      {note && <span className="ed-note">{note}</span>}
    </div>
  )
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  wide,
  hint,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  wide?: boolean
  hint?: ReactNode
}) {
  return (
    <EdField label={label} wide={wide} hint={hint}>
      <KitTextField look="plain" size="sm" aria-label={label} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </EdField>
  )
}

export function AreaField({
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
}) {
  return (
    <EdField label={label} wide>
      <TextArea aria-label={label} rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </EdField>
  )
}

export function Toggle({ on, onChange, label, title }: { on: boolean; onChange: (v: boolean) => void; label?: ReactNode; title?: string }) {
  return (
    <Checkbox className="ed-switch" role="switch" checked={on} onChange={onChange} title={title}>
      {label}
    </Checkbox>
  )
}

/** Список строк чипами: × убирает, Enter или запятая добавляет */
export function ChipList({ items, onChange, placeholder }: { items: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [text, setText] = useState('')
  const add = () => {
    const parts = text
      .split(/[,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((p) => !items.some((i) => i.toLocaleLowerCase('ru') === p.toLocaleLowerCase('ru')))
    if (parts.length) onChange([...items, ...parts])
    setText('')
  }
  return (
    <div className="ed-chips">
      {items.map((it) => (
        <span key={it} className="ed-chip">
          {it}
          <CloseButton size="sm" label={`Убрать «${it}»`} onClick={() => onChange(items.filter((x) => x !== it))} />
        </span>
      ))}
      <KitTextField
        look="plain"
        size="sm"
        className="ed-chip-input"
        value={text}
        placeholder={placeholder ?? 'добавить…'}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault()
            add()
          } else if (e.key === 'Backspace' && !text && items.length) {
            onChange(items.slice(0, -1))
          }
        }}
        onBlur={add}
      />
    </div>
  )
}

/** Поиск по каталогу с выпадающим списком; выбранное уходит в onPick */
export function CatalogSearch<T>({
  items,
  label,
  sub,
  onPick,
  placeholder,
  exclude,
  entity,
  idOf,
  limit = 12,
}: {
  items: T[]
  label: (x: T) => string
  sub?: (x: T) => string
  onPick: (x: T) => void
  placeholder: string
  /** уже есть у героя — по названию: в поиске видны с пометкой «уже есть», выбрать нельзя */
  exclude?: Set<string>
  /** сущность умного поиска (как на главной: опечатки, раскладка, части слов) и id записи */
  entity?: string
  idOf?: (x: T) => string
  /** сколько вариантов показывать */
  limit?: number
}) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const listId = useId()
  const ranks = useSmartRanks(entity, q)
  const found = useMemo(() => {
    if (!q.trim()) return []
    return applySmartSearch(items, q, ranks, idOf ?? ((x) => label(x)), label).slice(0, limit)
  }, [q, items, label, ranks, idOf, limit])
  const owned = (x: T) => !!exclude?.has(label(x))

  return (
    <div className="ed-search">
      <KitTextField
        look="plain"
        size="sm"
        icon={<Search aria-hidden="true" />}
        aria-label={placeholder}
        value={q}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={open && found.length > 0}
        aria-controls={listId}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          const first = found.find((x) => !owned(x))
          if (e.key === 'Enter' && first) {
            e.preventDefault()
            onPick(first)
            setQ('')
          }
        }}
      />
      {open && found.length > 0 && (
        <ul className="ui-menu ed-search-list" id={listId} role="listbox">
          {found.map((x) => (
            <li key={idOf ? idOf(x) : label(x)}>
              <button
                type="button"
                className="ui-menu-item"
                disabled={owned(x)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onPick(x)
                  setQ('')
                }}
              >
                <b>
                  {label(x)}
                  {owned(x) && <span className="owned-tag">уже есть</span>}
                </b>
                {sub && <i>{sub(x)}</i>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
