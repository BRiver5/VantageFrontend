/**
 * Каталог: кнопка сортировки и обратный порядок.
 */
import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronDown, X } from 'lucide-react'
import { type SortOption, flipSort, parseSort } from './config'
import { useDismiss } from '../../input/useDismiss'
import { Button } from '../../ui/kit'

/** Кнопка с текущей сортировкой: на компьютере — выпадающий список, на телефоне — нижняя шторка. Рядом — обратный порядок. */
export function SortMenu<T>({
  sorts,
  value,
  onChange,
  allowNone = true,
}: {
  sorts: SortOption<T>[]
  value: string
  onChange: (key: string) => void
  /** пункт «Без сортировки» */
  allowNone?: boolean
}) {
  const [open, setOpen] = useState(false)
  const { key: selected, reverse } = parseSort(value)
  const current = sorts.find((s) => s.key === selected)
  const currentLabel = (reverse && current?.reverseLabel) || current?.label

  const ref = useRef<HTMLDivElement>(null)

  // на компьютере меню выпадающее — закрывается кликом мимо (на телефоне есть затемнение)
  useDismiss(ref, () => setOpen(false), { enabled: open, on: 'mousedown' })

  const choose = (key: string) => {
    // повторный выбор той же сортировки порядок не сбрасывает
    if (key !== selected) onChange(key)
    setOpen(false)
  }
  const options = allowNone ? [{ key: 'none', label: 'Без сортировки', icon: X }, ...sorts] : sorts

  return (
    <div className="sort-menu" ref={ref}>
      <Button variant="frame" className="sort-menu-btn" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <ArrowUpDown aria-hidden="true" />
        <span className="sort-menu-label">{currentLabel ?? 'Сортировка'}</span>
        <ChevronDown className="ct-btn-caret" aria-hidden="true" />
      </Button>
      {current && (
        <Button
          variant="frame"
          className="sort-dir-btn"
          on={reverse}
          aria-label="Обратный порядок"
          title={reverse ? 'Вернуть прямой порядок' : 'Обратный порядок'}
          onClick={() => onChange(flipSort(value))}
        >
          {reverse ? <ArrowUp aria-hidden="true" /> : <ArrowDown aria-hidden="true" />}
        </Button>
      )}
      {open && (
        <>
          <button type="button" className="sort-sheet-scrim" aria-label="Закрыть" onClick={() => setOpen(false)} />
          <div className="sort-sheet ui-menu ui-menu--end" role="dialog" aria-label="Сортировка">
            <p className="sort-sheet-title">Сортировка</p>
            {options.map(({ key, label, icon: Icon }) => (
              <button
                type="button"
                key={key}
                className={`ui-menu-item${selected === key ? ' is-on' : ''}`}
                aria-pressed={selected === key}
                onClick={() => choose(key)}
              >
                <Icon aria-hidden="true" />
                <span>{label}</span>
                {selected === key && <Check aria-hidden="true" className="sort-sheet-check" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
