/**
 * Одна панель стола на всё: слева у колонки мастера (разделы), справа у шапки
 * (лента, люди, комната). Одинаковые шапка, фон и ширина; Esc закрывает.
 * Стол под панелью остаётся живым: из неё тащат жетоны на карту.
 */
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useKeybinding } from '../../input/useKeybinding'
import { Tabs } from '../../ui/kit'

export interface PanelTab<T extends string> {
  id: T
  label: string
  badge?: number
}

interface Props<T extends string> {
  side: 'left' | 'right'
  title?: string
  onClose: () => void
  tabs?: PanelTab<T>[]
  tab?: T
  onTab?: (t: T) => void
  /** справа от заголовка: кнопки раздела */
  tools?: ReactNode
  wide?: boolean
  className?: string
  children: ReactNode
}

export function Panel<T extends string>({ side, title, onClose, tabs, tab, onTab, tools, wide, className = '', children }: Props<T>) {
  useKeybinding('dialog.close', () => {
    // окна поверх панели закрываются первыми
    if (document.querySelector('.ui-modal-layer, .tb-layer, .kb-suggest, .tp-pop')) return
    onClose()
  })
  return createPortal(
    <aside
      className={`tp-panel is-${side}${wide ? ' is-wide' : ''}${className ? ` ${className}` : ''}`}
      aria-label={title ?? tabs?.find((t) => t.id === tab)?.label}
    >
      <header className="tp-head">
        {tabs ? (
          <Tabs
            className="tp-tabs"
            label={title ?? 'Разделы'}
            value={tab ?? tabs[0].id}
            options={tabs.map((t) => ({
              value: t.id,
              label: t.badge ? (
                <>
                  {t.label}
                  <em>{t.badge}</em>
                </>
              ) : (
                t.label
              ),
            }))}
            onChange={(t) => onTab?.(t)}
          />
        ) : (
          <h2>{title}</h2>
        )}
        {tools}
        <button type="button" className="tp-x" onClick={onClose} aria-label="Закрыть">
          <X aria-hidden="true" />
        </button>
      </header>
      <div className="tp-body">{children}</div>
    </aside>,
    document.body,
  )
}
