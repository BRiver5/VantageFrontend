/**
 * Нижняя панель «Помещения»: клик внутри замкнутых стен делает помещение (крыша: солнце и небо внутрь
 * не светят, погоды нет). Здесь — сколько света снаружи попадает внутрь (у выбранного или у новых)
 * и удаление выбранного.
 */
import { House, Trash2 } from 'lucide-react'
import type { SceneInterior } from '../scene/types'
import { DockSlider } from './dockParts'
import { Button } from '../ui/kit'

type Props = {
  count: number
  selected: SceneInterior | null
  light: number
  setLight: (v: number) => void
  onRemove: () => void
}

const pct = (v: number) => `${Math.round(v * 100)}%`

export function RoomDock({ count, selected, light, setLight, onRemove }: Props) {
  return (
    <div className="se-bar" role="toolbar" aria-label="Помещения">
      <span className="se-bar-title">Помещения</span>
      <p className="se-hint se-bar-hint">
        <House aria-hidden="true" /> Клик внутри замкнутых стен — помещение. Двери и окна стену не размыкают, пролом — размыкает.
        {count > 0 && ` На карте: ${count}.`}
      </p>
      <i className="se-bar-sep" />
      <div className="se-dsliders">
        <DockSlider
          label="Свет"
          value={light}
          min={0}
          max={1}
          step={0.02}
          show={pct}
          onChange={setLight}
          title={`${selected ? 'Выбранное помещение' : 'Новые помещения'}: сколько дневного света проходит внутрь (окна, щели). 0 — темнота, только свои лампы; до 25 % — темно, до 60 % — сумерки`}
        />
      </div>
      {selected && (
        <Button variant="frame" size="sm" danger onClick={onRemove} title="Убрать помещение (Delete): снова светит солнце">
          <Trash2 aria-hidden="true" /> Убрать
        </Button>
      )}
    </div>
  )
}
