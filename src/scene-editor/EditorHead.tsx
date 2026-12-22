/**
 * Шапка редактора сцены: название карты, состояние сохранения, «Живая сцена» для карты из картинки,
 * отмена и повтор, сохранить, список объектов, настройки карты, сохранить и закрыть.
 */
import { List, Redo2, Save, ScrollText, Sparkles, Undo2 } from 'lucide-react'
import type { BattleMap } from '../maps/types'
import { STATE_RU } from './editorModel'
import { Button, IconButton, TextField } from '../ui/kit'
import type { PatchProps, SaveState } from './types'
import { CloseButton } from '../ui/kit'

interface HeadProps {
  map: BattleMap
  state: SaveState
  save: () => Promise<void>
  patchProps: PatchProps
  enableScene: () => Promise<void>
  showList: boolean
  setShowList: (f: (v: boolean) => boolean) => void
  mapWin: boolean
  setMapWin: (f: (v: boolean) => boolean) => void
  onClose: () => void
}

export function EditorHead({ map, state, save, patchProps, enableScene, showList, setShowList, mapWin, setMapWin, onClose }: HeadProps) {
  return (
    <header className="se-head">
      <TextField
        key={map.name}
        look="plain"
        size="sm"
        className="se-name"
        defaultValue={map.name}
        aria-label="Название карты"
        onBlur={(e) => e.target.value.trim() && e.target.value !== map.name && void patchProps({ name: e.target.value.trim() })}
      />
      <span className={`se-state is-${state}`}>{STATE_RU[state]}</span>
      {!map.scene && (
        <Button variant="primary" size="sm" onClick={() => void enableScene()} title="Земля биома, пути, стены-сплайны, свет; картинка карты останется слоем">
          <Sparkles aria-hidden="true" /> Живая сцена
        </Button>
      )}
      <span className="se-head-gap" />
      <div className="se-head-group">
        <IconButton label="Отменить" title="Отменить (Ctrl+Z)" onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))}>
          <Undo2 aria-hidden="true" />
        </IconButton>
        <IconButton
          label="Повторить"
          title="Повторить (Ctrl+Shift+Z)"
          onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true }))}
        >
          <Redo2 aria-hidden="true" />
        </IconButton>
        <IconButton label="Сохранить" title="Сохранить сейчас" disabled={state === 'saved' || state === 'saving'} onClick={() => void save()}>
          <Save aria-hidden="true" />
        </IconButton>
      </div>
      <div className="se-head-group">
        <IconButton label="Список объектов" on={showList} onClick={() => setShowList((v) => !v)} data-tour="map-editor-list">
          <List aria-hidden="true" />
        </IconButton>
        <Button variant="frame" size="sm" on={mapWin} onClick={() => setMapWin((v) => !v)} title="Фон, сетка, свет и туман, погода, правила, этажи, сценарий">
          <ScrollText aria-hidden="true" /> Карта
        </Button>
      </div>
      <CloseButton
        onClick={async () => {
          await save()
          onClose()
        }}
        label="Закрыть редактор"
        title="Сохранить и закрыть"
      />
    </header>
  )
}
