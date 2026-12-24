/** Генератор НИП: список типажей — собрать человека вокруг выбранного (имя и народ остаются). */
import { useState } from 'react'
import { List } from 'lucide-react'

import { getNpcTypes, type GeneratedSet, type NpcType } from '../../api/namegen'
import { useLatest } from './kit'
import { IconButton, Menu, MenuItem } from '../../ui/kit'

export function NpcTypePicker({ set, busy, onPick }: { set: GeneratedSet; busy: boolean; onPick: (id: string) => void }) {
  const sex = set.state.sex ?? 'm'
  const age = set.options.age ?? ''
  const key = `${sex}|${age}`
  const [loaded, setLoaded] = useState<{ key: string; items: NpcType[] | null }>({ key: '', items: null })
  const latest = useLatest()
  const items = loaded.key === key ? loaded.items : undefined

  const load = () => {
    if (items) return
    const isLatest = latest()
    getNpcTypes(sex, age).then(
      (found) => isLatest() && setLoaded({ key, items: found }),
      () => isLatest() && setLoaded({ key, items: null }),
    )
  }

  return (
    <Menu
      align="end"
      label="Типаж"
      trigger={({ open, toggle }) => (
        <IconButton
          className="gen-reroll"
          label="Выбрать типаж"
          aria-haspopup="menu"
          aria-expanded={open}
          disabled={busy}
          onClick={() => {
            if (!open) load()
            toggle()
          }}
        >
          <List aria-hidden="true" />
        </IconButton>
      )}
    >
      <div className="gen-types">
        {items ? (
          items.map((x) => (
            <MenuItem key={x.id} checked={x.id === set.state.type} onClick={() => onPick(x.id)}>
              {x.label}
            </MenuItem>
          ))
        ) : (
          <p role="status">{items === null ? 'Не удалось загрузить' : 'Загружаем…'}</p>
        )}
      </div>
    </Menu>
  )
}
