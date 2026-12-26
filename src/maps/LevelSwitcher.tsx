/**
 * Этажи: мастер переключает видимый этаж, «Все» есть только в редакторе (all), игрок
 * видит название этажа своего жетона (переключается сам, за жетоном).
 */
import { Layers } from 'lucide-react'
import { sortedLevels } from './levels'
import type { MapLevel } from './types'
import { Segmented } from '../ui/kit'

export function LevelSwitcher({
  levels,
  level,
  onLevel,
  all = false,
  className = '',
}: {
  levels: MapLevel[]
  level: string | null
  onLevel?: (id: string | null) => void
  /** показывать «Все»: в редакторе так ставят вещи сразу на все этажи */
  all?: boolean
  className?: string
}) {
  // сверху вниз, как этажи дома
  const list = sortedLevels(levels).reverse()
  const current = list.find((l) => l.id === level)
  if (!onLevel) {
    return current ? (
      <p className={`mp-levels is-readonly ${className}`} title="Этаж вашего жетона">
        <Layers aria-hidden="true" /> {current.name || 'Этаж'}
      </p>
    ) : null
  }
  return (
    <div className={`mp-levels ${className}`}>
      <Layers aria-hidden="true" />
      <Segmented
        label="Этаж"
        value={level ?? ''}
        onChange={(v) => onLevel(v || null)}
        options={[
          ...(all ? [{ value: '', label: 'Все' }] : []),
          ...list.map((l) => ({ value: l.id, label: <span title={`${l.bottom_ft}–${l.top_ft} фт`}>{l.name || 'Этаж'}</span> })),
        ]}
      />
    </div>
  )
}
