/**
 * Вкладки и сегменты — один компонент.
 *  line — чертой снизу: разделы страницы или окна;
 *  box  — плашками в рамке: им же рисуются сегменты (выбор одного из нескольких: «2014 / 2024», «Сетка / Список»).
 * Сегмент отличается только семантикой: as="radio" — группа переключателей, а не вкладки.
 */
import type { ReactNode } from 'react'
import { cx } from './cx'

export interface TabOption<T extends string> {
  value: T
  label: ReactNode
  icon?: ReactNode
  disabled?: boolean
  /** подсказка; у вкладки-значка без текста — и её имя для чтения с экрана */
  title?: string
  /** метка для тура по сайту */
  'data-tour'?: string
  className?: string
}

export interface TabsProps<T extends string> {
  value: T
  options: readonly TabOption<T>[]
  onChange: (v: T) => void
  label: string
  variant?: 'line' | 'box'
  as?: 'tabs' | 'radio'
  /** не растягивать на всю ширину */
  inline?: boolean
  className?: string
  /** метка для тура по сайту */
  'data-tour'?: string
  /** id вкладок: `${idPrefix}-${value}` — чтобы панель сослалась на вкладку (aria-labelledby) */
  idPrefix?: string
  /** id панели, которой управляют вкладки (aria-controls) */
  panelId?: string
}

export function Tabs<T extends string>({
  value,
  options,
  onChange,
  label,
  variant = 'line',
  as = 'tabs',
  inline,
  className,
  'data-tour': tour,
  idPrefix,
  panelId,
}: TabsProps<T>) {
  const radio = as === 'radio'
  const move = (dir: number) => {
    const live = options.filter((o) => !o.disabled)
    const i = live.findIndex((o) => o.value === value)
    const next = live[(i + dir + live.length) % live.length]
    if (next) onChange(next.value)
  }
  return (
    <div
      className={cx('ui-tabs', `ui-tabs--${variant}`, inline && 'ui-tabs--inline', className)}
      role={radio ? 'radiogroup' : 'tablist'}
      aria-label={label}
      data-tour={tour}
      onKeyDown={(e) => {
        const live = options.filter((o) => !o.disabled)
        const edge = e.key === 'Home' ? live[0] : e.key === 'End' ? live[live.length - 1] : undefined
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || edge) {
          e.preventDefault()
          if (edge) onChange(edge.value)
          else move(e.key === 'ArrowRight' ? 1 : -1)
          // currentTarget после события обнуляется — запоминаем группу сейчас
          const group = e.currentTarget
          requestAnimationFrame(() => (group.querySelector('.is-on') as HTMLElement | null)?.focus())
        }
      }}
    >
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            id={idPrefix ? `${idPrefix}-${o.value}` : undefined}
            aria-controls={panelId}
            type="button"
            role={radio ? 'radio' : 'tab'}
            aria-selected={radio ? undefined : on}
            aria-checked={radio ? on : undefined}
            tabIndex={on ? 0 : -1}
            disabled={o.disabled}
            title={o.title}
            aria-label={o.title}
            data-tour={o['data-tour']}
            className={cx('ui-tab', on && 'is-on', o.className)}
            onClick={() => onChange(o.value)}
          >
            {o.icon}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Сегменты: те же вкладки рамкой, но группа переключателей */
export function Segmented<T extends string>(props: Omit<TabsProps<T>, 'variant' | 'as'>) {
  return <Tabs {...props} variant="box" as="radio" inline={props.inline ?? true} />
}
