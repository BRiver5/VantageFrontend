/**
 * Итог конструктора на телефоне: разделы листа вкладками.
 */
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Tabs } from '../../ui/kit'

/** Итог создания на телефоне: разделы вместо длинной ленты */
export function ReviewTabs({
  tabs,
  current,
  onSelect,
}: {
  tabs: { id: string; label: string; icon: LucideIcon; body: ReactNode }[]
  current: { id: string; body: ReactNode }
  onSelect: (id: string) => void
}) {
  return (
    <>
      <Tabs
        className="cw-rtabs"
        label="Разделы листа"
        value={current.id}
        onChange={onSelect}
        options={tabs.map(({ id, label, icon: Icon }) => ({ value: id, icon: <Icon aria-hidden="true" />, label: <span>{label}</span> }))}
      />
      <div key={current.id} className="cw-rpane">
        {current.body}
      </div>
    </>
  )
}
