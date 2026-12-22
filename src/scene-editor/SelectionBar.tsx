/**
 * Нижняя полоса при выделении: сколько и чего выбрано (клик по виду — оставить только его), и действия
 * сразу над всеми: свойства, группа, копия, поворот, размер, скрыть, закрепить, этаж, удалить.
 */
import { Copy, Eye, EyeOff, Group, Lock, Minus, Plus, RotateCcw, RotateCw, Settings2, Trash2, X } from 'lucide-react'
import { sortedLevels } from '../maps/levels'
import type { BattleMap } from '../maps/types'
import { setLocked } from './placeables'
import { toggleGroup, transformObjects } from './sceneOps'
import { allHidden, canHide, countKinds, onlyKind, setHiddenMany, setLevelMany } from './selection'
import type { Change } from './types'
import { Button, IconButton, Select } from '../ui/kit'

type Props = {
  map: BattleMap
  picked: string[]
  setPicked: (ids: string[]) => void
  change: Change
  onProps: () => void
  propsOpen: boolean
  onDuplicate: () => void
  onRemove: () => void
  /** имя одиночного выбора */
  name: string | null
}

export function SelectionBar({ map, picked, setPicked, change, onProps, propsOpen, onDuplicate, onRemove, name }: Props) {
  const kinds = countKinds(map, picked)
  const objects = picked.some((id) => map.objects.some((o) => o.id === id))
  const hideable = canHide(map, picked)
  const hidden = hideable && allHidden(map, picked)
  const levels = sortedLevels(map.levels ?? []).reverse()
  const btn = (label: string, Icon: typeof Copy, onClick: () => void, tone: { on?: boolean; danger?: boolean } = {}) => (
    <IconButton label={label} className={tone.on ? 'is-on' : undefined} danger={tone.danger} onClick={onClick}>
      <Icon aria-hidden="true" />
    </IconButton>
  )
  return (
    <div className="se-bar" role="toolbar" aria-label="Выбранное">
      <span className="se-bar-title">{picked.length === 1 ? (name ?? kinds[0]?.label ?? 'Выбрано') : `Выбрано: ${picked.length}`}</span>
      {kinds.length > 1 && (
        <div className="se-kinds" role="group" aria-label="Оставить только">
          {kinds.map((k) => (
            <Button
              key={k.id}
              variant="frame"
              size="sm"
              title={`Оставить только: ${k.label.toLowerCase()}`}
              onClick={() => setPicked(onlyKind(map, picked, k.id))}
            >
              {k.label} <b>{k.n}</b>
            </Button>
          ))}
        </div>
      )}
      <i className="se-bar-sep" />
      <div className="se-acts">
        {picked.length === 1 && btn('Свойства (двойной клик, Enter)', Settings2, onProps, { on: propsOpen })}
        {objects && btn('Группа (Ctrl+G)', Group, () => change((m) => toggleGroup(m, picked)))}
        {btn('Копия рядом (Ctrl+D)', Copy, onDuplicate)}
        {objects && (
          <>
            {btn('Повернуть влево (Q)', RotateCcw, () => change((m) => transformObjects(m, picked, -15, 1)))}
            {btn('Повернуть вправо (E)', RotateCw, () => change((m) => transformObjects(m, picked, 15, 1)))}
            {btn('Меньше (−)', Minus, () => change((m) => transformObjects(m, picked, 0, 1 / 1.1)))}
            {btn('Больше (+)', Plus, () => change((m) => transformObjects(m, picked, 0, 1.1)))}
          </>
        )}
        {hideable &&
          btn(hidden ? 'Показать игрокам' : 'Скрыть от игроков', hidden ? Eye : EyeOff, () => change((m) => setHiddenMany(m, picked, !hidden)), { on: hidden })}
        {btn('Закрепить: на холсте больше не выбирается', Lock, () => {
          change((m) => setLocked(m, picked, true))
          setPicked([])
        })}
        {levels.length > 0 && (
          <Select
            size="sm"
            label="Перенести на этаж"
            placeholder="Этаж…"
            value=""
            options={[{ value: '*', label: 'на все этажи' }, ...levels.map((l) => ({ value: l.id, label: l.name || 'Этаж' }))]}
            onChange={(v) => change((m) => setLevelMany(m, picked, v === '*' ? null : v))}
          />
        )}
        {btn('Удалить (Delete)', Trash2, onRemove, { danger: true })}
      </div>
      <i className="se-bar-sep" />
      {btn('Снять выбор (Esc)', X, () => setPicked([]))}
    </div>
  )
}
