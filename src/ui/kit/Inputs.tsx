/**
 * Ввод: поле, многострочное, выпадающий список, чекбокс, ползунок, счётчик «− N +».
 * Системный <select> не используем: список — Dropdown с кнопкой в виде поля.
 */
import { forwardRef, useId, useState, type CSSProperties, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { Minus, Plus } from 'lucide-react'
import { Dropdown, type DropdownOption } from '../Dropdown'
import { cx } from './cx'

/* ---------- поле ---------- */
export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  /** подпись над полем; без неё обязателен aria-label */
  label?: ReactNode
  icon?: ReactNode
  /** gold — рамка с золотым отливом (поиск, главное поле); plain — ровная рамка (формы) */
  look?: 'gold' | 'plain'
  size?: 'md' | 'sm'
  /** что-то справа внутри рамки: кнопка очистки, единицы */
  end?: ReactNode
  boxClassName?: string
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, icon, look = 'gold', size = 'md', end, className, boxClassName, ...rest },
  ref,
) {
  const box = (
    <span className={cx('ui-field-box', boxClassName)}>
      {icon}
      <input ref={ref} {...rest} />
      {end}
    </span>
  )
  return (
    <label className={cx('ui-field', look === 'plain' && 'ui-field--plain', size === 'sm' && 'ui-field--sm', className)}>
      {label && <span>{label}</span>}
      {box}
    </label>
  )
})

/* ---------- многострочное ---------- */
export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cx('ui-area', className)} {...rest} />
})

/* ---------- выпадающий список ---------- */
export function Select<T extends string>(props: {
  value: T
  options: readonly DropdownOption<T>[]
  onChange: (v: T) => void
  label: string
  placeholder?: string
  /** вторая строка пустой кнопки (у списков с картинками) */
  placeholderHint?: string
  icon?: ReactNode
  /** поле поиска вверху списка: ищет по названию и второй строке; по умолчанию — когда пунктов больше восьми */
  searchable?: boolean
  searchPlaceholder?: string
  /** свой поиск: получает запрос, отобранное приходит обратно в options */
  onSearch?: (q: string) => void
  /** текст пустого списка */
  empty?: string
  /** field — как поле ввода (формы); bare — текстом без рамки (панели инструментов) */
  look?: 'field' | 'bare'
  /** sm — высотой с TextField size="sm" (плотные формы) */
  size?: 'md' | 'sm'
  disabled?: boolean
  className?: string
}) {
  const { look = 'field', size = 'md', className, ...rest } = props
  return <Dropdown {...rest} className={cx(look === 'field' && 'ui-dd--field', size === 'sm' && 'ui-dd--sm', className)} />
}

/* ---------- чекбокс ---------- */
export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> {
  checked: boolean
  onChange: (v: boolean) => void
  children?: ReactNode
  /** строкой настроек: подпись слева, флажок справа, черта снизу */
  row?: boolean
  /** пояснение мелким под подписью (только row) */
  hint?: ReactNode
}

export function Checkbox({ checked, onChange, children, row, hint, className, ...rest }: CheckboxProps) {
  return (
    <label className={cx('ui-check', row && 'ui-check--row', className)}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} {...rest} />
      {(children || hint) && (
        <span>
          {children}
          {hint && <small>{hint}</small>}
        </span>
      )}
    </label>
  )
}

/* ---------- ползунок ---------- */
export interface SliderProps {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  label: string
  /** подпись слева; без неё label только для чтения с экрана */
  showLabel?: boolean
  /** как показать число справа; null — не показывать */
  format?: ((v: number) => ReactNode) | null
  /** подпись правого конца шкалы («Север», «Теплее»): между ползунком и числом */
  after?: ReactNode
  disabled?: boolean
  className?: string
  /** нажатие на дорожку (начало перетаскивания) */
  onPointerDown?: () => void
  /** отпустили: мышь или клавиша — значение пишут на сервер один раз, а не на каждый шаг */
  onRelease?: () => void
  onBlur?: () => void
}

export function Slider({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  showLabel,
  format = (v) => v,
  after,
  disabled,
  className,
  onPointerDown,
  onRelease,
  onBlur,
}: SliderProps) {
  const id = useId()
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0
  const shown = format ? format(value) : null
  // экранный диктор читает то же, что видно справа («75 %», «Север»), а не голое число шкалы
  const valueText = typeof shown === 'string' || typeof shown === 'number' ? String(shown) : undefined
  return (
    <div className={cx('ui-slider', className)}>
      {showLabel && <label htmlFor={id}>{label}</label>}
      <input
        id={id}
        className="ui-range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={showLabel ? undefined : label}
        aria-valuetext={valueText}
        style={{ '--pct': `${pct}%` } as CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerDown={onPointerDown}
        onPointerUp={onRelease}
        onKeyUp={onRelease}
        onBlur={onBlur}
      />
      {after && <span className="ui-slider-end">{after}</span>}
      {format && <output htmlFor={id}>{shown}</output>}
    </div>
  )
}

/* ---------- счётчик «− N +» ---------- */
export interface NumberStepperProps {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  label: string
  /** chip — плашка-шестигранник (общий); hex — кнопки-соты (бестиарий, бой); slot — крупное число (характеристики) */
  look?: 'chip' | 'hex' | 'slot'
  format?: (v: number) => ReactNode
  /** число можно вписать с клавиатуры (редакторы: хиты, бонусы); стрелки ↑↓ меняют на шаг */
  editable?: boolean
  disabled?: boolean
  className?: string
}

export function NumberStepper({
  value,
  onChange,
  min = -Infinity,
  max = Infinity,
  step = 1,
  label,
  look = 'chip',
  format = (v) => v,
  editable,
  disabled,
  className,
}: NumberStepperProps) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, v)))
  const [draft, setDraft] = useState<string | null>(null)
  const arrows = (e: React.KeyboardEvent, horizontal: boolean) => {
    if (e.key === 'ArrowUp' || (horizontal && e.key === 'ArrowRight')) set(value + step)
    else if (e.key === 'ArrowDown' || (horizontal && e.key === 'ArrowLeft')) set(value - step)
    else return
    e.preventDefault()
  }
  const range = {
    'aria-valuenow': value,
    'aria-valuemin': Number.isFinite(min) ? min : undefined,
    'aria-valuemax': Number.isFinite(max) ? max : undefined,
  }
  return (
    <span
      className={cx('ui-stepper', `ui-stepper--${look}`, editable && 'ui-stepper--edit', disabled && 'is-off', className)}
      {...(editable ? {} : { role: 'spinbutton', 'aria-label': label, 'aria-disabled': disabled || undefined, tabIndex: disabled ? -1 : 0, ...range })}
      onKeyDown={editable || disabled ? undefined : (e) => arrows(e, true)}
    >
      <button type="button" tabIndex={-1} aria-label="Меньше" disabled={disabled || value <= min} onClick={() => set(value - step)}>
        <Minus aria-hidden="true" />
      </button>
      {editable ? (
        <input
          type="text"
          inputMode="numeric"
          role="spinbutton"
          aria-label={label}
          {...range}
          disabled={disabled}
          value={draft ?? String(format(value))}
          onFocus={(e) => {
            setDraft(String(value))
            const el = e.target
            requestAnimationFrame(() => el.select())
          }}
          onChange={(e) => {
            setDraft(e.target.value)
            const n = parseInt(e.target.value.replace('−', '-'), 10)
            if (!Number.isNaN(n)) set(n)
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={(e) => arrows(e, false)}
        />
      ) : (
        <b>{format(value)}</b>
      )}
      <button type="button" tabIndex={-1} aria-label="Больше" disabled={disabled || value >= max} onClick={() => set(value + step)}>
        <Plus aria-hidden="true" />
      </button>
    </span>
  )
}
