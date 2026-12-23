/** Редактор карты мира: верхняя строка — назад, отмена, «Создать само», «Вид», «Ещё», «Сохранить». */
import type { ReactNode } from 'react'
import {
  ArrowLeft,
  Check,
  Download,
  Ellipsis,
  Eraser,
  Eye,
  Footprints,
  GraduationCap,
  Image as ImageIcon,
  Keyboard,
  Loader2,
  Pencil,
  Redo2,
  Ruler,
  Save,
  SlidersHorizontal,
  Undo2,
  Wand2,
} from 'lucide-react'

import { Button, IconButton, Menu, MenuItem } from '../../../ui/kit'
import type { SaveState, Tool } from './painterTools'

/** Что открыто в правой панели вместо настроек инструмента */
export type MapPanel = 'generate' | 'view' | 'underlay' | 'keys'

export function MapTopBar({
  name,
  ready,
  save,
  panel,
  canUndo,
  canRedo,
  onBack,
  onUndo,
  onRedo,
  onPanel,
  onTool,
  onDownload,
  onWorldPage,
  onClear,
  onTour,
  onSave,
}: {
  name: string
  ready: boolean
  save: SaveState
  panel: MapPanel | null
  canUndo: boolean
  canRedo: boolean
  onBack: () => void
  onUndo: () => void
  onRedo: () => void
  onPanel: (p: MapPanel) => void
  onTool: (t: Tool) => void
  onDownload: () => void
  onWorldPage: () => void
  onClear: () => void
  onTour: () => void
  onSave: () => void
}) {
  const saveLabel: Partial<Record<SaveState, ReactNode>> = {
    saving: (
      <>
        <Loader2 className="spin" aria-hidden="true" /> <span>Сохраняю…</span>
      </>
    ),
    saved: (
      <>
        <Check aria-hidden="true" /> <span>Сохранено</span>
      </>
    ),
  }
  return (
    <header className="wm-top">
      <Button variant="link" className="wm-back" onClick={onBack} title="К миру">
        <ArrowLeft aria-hidden="true" /> <span>{name}</span>
      </Button>
      <IconButton label="Отменить" onClick={onUndo} disabled={!canUndo} title="Отменить (Ctrl+Z)">
        <Undo2 aria-hidden="true" />
      </IconButton>
      <IconButton label="Вернуть" onClick={onRedo} disabled={!canRedo} title="Вернуть (Ctrl+Shift+Z)">
        <Redo2 aria-hidden="true" />
      </IconButton>
      <span className="wm-top-gap" />
      <Button
        variant="frame"
        size="sm"
        on={panel === 'generate'}
        aria-pressed={panel === 'generate'}
        data-tour="wm-generate"
        disabled={!ready}
        onClick={() => onPanel('generate')}
        aria-label="Создать само"
        title="Мир, климат, реки, города и статьи"
      >
        <Wand2 aria-hidden="true" /> <span>Создать само</span>
      </Button>
      <Button
        variant="flat"
        size="sm"
        on={panel === 'view'}
        aria-pressed={panel === 'view'}
        data-tour="wm-view"
        disabled={!ready}
        onClick={() => onPanel('view')}
        aria-label="Вид"
        title="Стиль карты, снег, горизонтали, слои"
      >
        <SlidersHorizontal aria-hidden="true" /> <span>Вид</span>
      </Button>
      <Menu
        label="Ещё"
        align="end"
        trigger={({ open, toggle }) => (
          <Button variant="flat" size="sm" onClick={toggle} aria-label="Ещё" aria-expanded={open} disabled={!ready} data-tour="wm-more">
            <Ellipsis aria-hidden="true" /> <span>Ещё</span>
          </Button>
        )}
      >
        <MenuItem icon={<Ruler aria-hidden="true" />} onClick={() => onTool('measure')}>
          Линейка
        </MenuItem>
        <MenuItem icon={<Footprints aria-hidden="true" />} onClick={() => onTool('travel')}>
          Путешествие
        </MenuItem>
        <MenuItem icon={<Pencil aria-hidden="true" />} onClick={() => onTool('sketch')}>
          Набросок
        </MenuItem>
        <MenuItem icon={<ImageIcon aria-hidden="true" />} onClick={() => onPanel('underlay')}>
          Подложка
        </MenuItem>
        <MenuItem icon={<Download aria-hidden="true" />} onClick={onDownload}>
          Скачать картинку
        </MenuItem>
        <MenuItem icon={<Eye aria-hidden="true" />} onClick={onWorldPage}>
          Страница мира
        </MenuItem>
        <MenuItem icon={<Keyboard aria-hidden="true" />} onClick={() => onPanel('keys')}>
          Клавиши
        </MenuItem>
        <MenuItem icon={<GraduationCap aria-hidden="true" />} onClick={onTour}>
          Показать, что где
        </MenuItem>
        <MenuItem
          icon={<Eraser aria-hidden="true" />}
          danger
          onClick={onClear}
          title="Стереть места, дороги, границы, королевства, подписи и наброски; рельеф и реки останутся"
        >
          Очистить мир
        </MenuItem>
      </Menu>
      <Button
        variant="primary"
        size="sm"
        className={`wm-save${save === 'dirty' ? ' is-dirty' : ''}`}
        data-tour="wm-save"
        onClick={onSave}
        disabled={!ready || save === 'saving'}
        aria-label="Сохранить"
        title="Сохранить (Ctrl+S)"
      >
        {saveLabel[save] ?? (
          <>
            <Save aria-hidden="true" /> <span>Сохранить</span>
          </>
        )}
      </Button>
    </header>
  )
}
