/** Генераторы: настройка «подпись — список» и панель редких настроек под кнопкой. */
import type { ReactNode } from 'react'
import { SlidersHorizontal } from 'lucide-react'

import { cx } from '../../ui/kit/cx'
import { Button, Menu, Select } from '../../ui/kit'

interface OptProps<T extends string> {
  label: string
  value: T
  options: readonly { value: T; label: string; group?: string }[]
  /** стоит обычное значение */
  plain?: boolean
  /** строкой панели: подпись слева. Без неё список — одно значение, подпись влита в него: «Любой народ» */
  row?: boolean
  onChange: (v: T) => void
  /** свой поиск по серверу: отобранное приходит обратно в options */
  onSearch?: (q: string) => void
  empty?: string
}

export function Opt<T extends string>({ label, value, options, plain = true, row, onChange, onSearch, empty }: OptProps<T>) {
  return (
    <div className={cx('gen-opt', row && 'is-row', !plain && 'is-set')}>
      {row && <span aria-hidden="true">{label}</span>}
      {/* у «любого» на сервере бывает пустое значение: список считает его невыбранным и показывает placeholder */}
      <Select
        label={label}
        look="bare"
        value={value}
        placeholder={options.find((o) => o.value === value)?.label}
        options={options}
        onChange={onChange}
        onSearch={onSearch}
        empty={empty}
      />
    </div>
  )
}

/** «Любой» + «Народ» → «Любой народ» */
export const anyOf = (any: string, label: string) => `${any} ${label.toLowerCase()}`

/** Редкие настройки: под кнопкой, с числом изменённых */
export function MoreOptions({ count, children }: { count: number; children: ReactNode }) {
  return (
    <div className="gen-more">
      <Menu
        role="dialog"
        label="Настройки"
        trigger={({ open, toggle }) => (
          <Button variant="bare" on={count > 0} aria-pressed={undefined} aria-haspopup="dialog" aria-expanded={open} onClick={toggle}>
            <SlidersHorizontal aria-hidden="true" /> Настройки{count > 0 && ` · ${count}`}
          </Button>
        )}
      >
        <div className="gen-more-list">{children}</div>
      </Menu>
    </div>
  )
}
