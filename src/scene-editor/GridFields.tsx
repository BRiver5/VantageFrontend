/**
 * Редактор сцены: поля сетки карты в боковой панели — вид (квадраты или шестиугольники), размер клетки,
 * футы на клетку, число клеток и сдвиг. Числа уходят на сервер при потере фокуса,
 * вид сетки — сразу.
 */
import { useState } from 'react'
import { isHex, normalizeKind } from '../maps/hex'
import type { BattleMap, GridKind } from '../maps/types'
import { Num, Pick } from './fields'

const KINDS: [GridKind, string][] = [
  ['square', 'Квадраты'],
  ['hex_rows_odd', 'Шестиугольники рядами, сдвиг нечётных'],
  ['hex_rows_even', 'Шестиугольники рядами, сдвиг чётных'],
  ['hex_cols_odd', 'Шестиугольники столбцами, сдвиг нечётных'],
  ['hex_cols_even', 'Шестиугольники столбцами, сдвиг чётных'],
]

export function GridFields({ grid, onChange }: { grid: BattleMap['grid']; onChange: (g: BattleMap['grid']) => void }) {
  const [g, setG] = useState(grid)
  const [seen, setSeen] = useState(grid)
  if (seen !== grid) {
    setSeen(grid)
    setG(grid)
  }
  const hex = isHex(g)
  const field = (key: 'cell_px' | 'feet_per_cell' | 'cols' | 'rows' | 'offset_x' | 'offset_y', label: string, min = 0) => (
    <Num
      label={label}
      type="number"
      min={min}
      value={g[key]}
      onChange={(e) => setG({ ...g, [key]: Number(e.target.value) || 0 })}
      onBlur={() => JSON.stringify(g) !== JSON.stringify(grid) && g.cell_px >= 10 && onChange(g)}
    />
  )
  const commit = (patch: Partial<BattleMap['grid']>) => {
    const next = { ...g, ...patch }
    setG(next)
    if (next.cell_px >= 10) onChange(next)
  }
  return (
    <div className="me-grid">
      <Pick<GridKind>
        label="Сетка"
        value={normalizeKind(g.kind)}
        options={KINDS.map(([value, label]) => ({ value, label }))}
        onChange={(kind) => commit({ kind })}
      />
      {field('cell_px', hex ? 'Между центрами клеток, px' : 'Клетка, px', 10)}
      {field('feet_per_cell', 'Футов в клетке', 1)}
      {field('cols', 'Столбцов', 1)}
      {field('rows', 'Строк', 1)}
      {field('offset_x', 'Сдвиг X')}
      {field('offset_y', 'Сдвиг Y')}
      {!hex && (
        <Pick<BattleMap['grid']['diagonal']>
          label="Диагональ"
          value={g.diagonal}
          options={[
            { value: '5', label: 'Всегда 5 футов' },
            { value: '5-10', label: 'Чередование 5 и 10 футов' },
          ]}
          onChange={(diagonal) => commit({ diagonal })}
        />
      )}
      <Pick<BattleMap['grid']['area_rule']>
        label="Область задевает клетку"
        value={g.area_rule}
        options={[
          { value: 'touch', label: 'Хоть немного' },
          { value: 'center', label: 'Центром' },
        ]}
        onChange={(area_rule) => commit({ area_rule })}
      />
    </div>
  )
}
