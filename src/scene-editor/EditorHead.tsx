/**
 * Шапка редактора сцены: название карты, состояние сохранения, «Живая сцена» для карты из картинки,
 * отмена и повтор, сохранить, список объектов, настройки карты, сохранить и закрыть.
 */
import { List, Redo2, Save, ScrollText, Sparkles, Undo2, X } from 'lucide-react'
import type { BattleMap } from '../maps/types'
import { STATE_RU } from './editorModel'
import type { PatchProps, SaveState } from './types'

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
      <input
        key={map.name}
        className="se-name"
        defaultValue={map.name}
        aria-label="Название карты"
        onBlur={(e) => e.target.value.trim() && e.target.value !== map.name && void patchProps({ name: e.target.value.trim() })}
      />
      <span className={`se-state is-${state}`}>{STATE_RU[state]}</span>
      {!map.scene && (
        <button
          type="button"
          className="se-bbtn is-accent"
          onClick={() => void enableScene()}
          title="Земля биома, пути, стены-сплайны, свет; картинка карты останется слоем"
        >
          <Sparkles aria-hidden="true" /> Живая сцена
        </button>
      )}
      <span className="se-head-gap" />
      <div className="se-head-group">
        <button
          type="button"
          className="se-bbtn is-icon"
          onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))}
          aria-label="Отменить"
          title="Отменить (Ctrl+Z)"
        >
          <Undo2 aria-hidden="true" />
        </button>
        <button
          type="button"
          className="se-bbtn is-icon"
          onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true }))}
          aria-label="Повторить"
          title="Повторить (Ctrl+Shift+Z)"
        >
          <Redo2 aria-hidden="true" />
        </button>
        <button
          type="button"
          className="se-bbtn is-icon"
          disabled={state === 'saved' || state === 'saving'}
          onClick={() => void save()}
          aria-label="Сохранить"
          title="Сохранить сейчас"
        >
          <Save aria-hidden="true" />
        </button>
      </div>
      <div className="se-head-group">
        <button
          type="button"
          className={`se-bbtn is-icon${showList ? ' is-on' : ''}`}
          aria-pressed={showList}
          onClick={() => setShowList((v) => !v)}
          aria-label="Список объектов"
          title="Список объектов"
          data-tour="map-editor-list"
        >
          <List aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`se-bbtn${mapWin ? ' is-on' : ''}`}
          aria-pressed={mapWin}
          onClick={() => setMapWin((v) => !v)}
          title="Фон, сетка, свет и туман, погода, правила, этажи, сценарий"
        >
          <ScrollText aria-hidden="true" /> Карта
        </button>
      </div>
      <button
        type="button"
        className="se-bbtn is-icon"
        onClick={async () => {
          await save()
          onClose()
        }}
        aria-label="Закрыть редактор"
        title="Сохранить и закрыть"
      >
        <X aria-hidden="true" />
      </button>
    </header>
  )
}
