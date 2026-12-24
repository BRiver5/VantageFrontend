/** Генератор НИП: список типажей внешности этого народа — выбрать облик вместо случайного. */
import { useRef, useState } from 'react'
import { List } from 'lucide-react'

import { getLooks, type GeneratedSet, type NpcLook } from '../../api/namegen'
import { IconButton, Menu, MenuItem } from '../../ui/kit'

export function LookPicker({ set, busy, onPick }: { set: GeneratedSet; busy: boolean; onPick: (id: string) => void }) {
  const { people = '', sex = 'm', look } = set.state
  const age = set.options.age ?? ''
  const key = `${people}|${sex}|${age}`
  const [loaded, setLoaded] = useState<{ key: string; items: NpcLook[] | null }>({ key: '', items: null })
  const wanted = useRef('')
  const items = loaded.key === key ? loaded.items : undefined

  const load = () => {
    if (items) return
    wanted.current = key
    getLooks(people, sex, age).then(
      (found) => wanted.current === key && setLoaded({ key, items: found }),
      () => wanted.current === key && setLoaded({ key, items: null }),
    )
  }

  return (
    <Menu
      align="end"
      label="Облик"
      trigger={({ open, toggle }) => (
        <IconButton
          className="gen-reroll"
          label="Выбрать облик"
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
      <div className="gen-looks">
        {items ? (
          items.map((x) => (
            <MenuItem key={x.id} checked={x.id === look} onClick={() => onPick(x.id)}>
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
