/** Карта города: верхняя строка — назад, отмена, «Создать само», «Вид», «Ещё», «Сохранить» — и левая колонка инструментов. */
import {
  ArrowLeft,
  BookOpen,
  Building2,
  Check,
  Download,
  Ellipsis,
  Eraser,
  GraduationCap,
  Keyboard,
  Loader2,
  Maximize,
  Redo2,
  Save,
  SlidersHorizontal,
  Undo2,
  Wand2,
} from 'lucide-react'

import { Button, IconButton, Menu, MenuItem } from '../../../ui/kit'
import { CITY_TOOLS, type CityPanelId, type CityTool } from './cityTools'

export function CityTopBar({
  world,
  name,
  editable,
  ready,
  save,
  panel,
  canUndo,
  canRedo,
  article,
  edited,
  onBack,
  onUndo,
  onRedo,
  onPanel,
  onDownload,
  onArticle,
  onReset,
  onTour,
  onSave,
}: {
  world: string
  name: string
  editable: boolean
  ready: boolean
  save: 'clean' | 'dirty' | 'saving' | 'saved' | 'error'
  panel: CityPanelId | null
  canUndo: boolean
  canRedo: boolean
  article: boolean
  edited: boolean
  onBack: () => void
  onUndo: () => void
  onRedo: () => void
  onPanel: (p: CityPanelId) => void
  onDownload: () => void
  onArticle: () => void
  onReset: () => void
  onTour: () => void
  onSave: () => void
}) {
  return (
    <header className="wm-top">
      <Button variant="link" className="wm-back" onClick={onBack} title="К карте мира">
        <ArrowLeft aria-hidden="true" /> <span>{world}</span>
      </Button>
      <span className="wm-title">{name}</span>
      {editable && (
        <>
          <IconButton label="Отменить" onClick={onUndo} disabled={!canUndo} title="Отменить (Ctrl+Z)">
            <Undo2 aria-hidden="true" />
          </IconButton>
          <IconButton label="Вернуть" onClick={onRedo} disabled={!canRedo} title="Вернуть (Ctrl+Shift+Z)">
            <Redo2 aria-hidden="true" />
          </IconButton>
        </>
      )}
      <span className="wm-top-gap" />
      {editable && (
        <Button
          variant="frame"
          size="sm"
          on={panel === 'generate'}
          aria-pressed={panel === 'generate'}
          data-tour="wc-generate"
          disabled={!ready}
          onClick={() => onPanel('generate')}
          aria-label="Создать само"
          title="План, вода, занятия, места и статья"
        >
          <Wand2 aria-hidden="true" /> <span>Создать само</span>
        </Button>
      )}
      <Button
        variant="flat"
        size="sm"
        on={panel === 'view'}
        aria-pressed={panel === 'view'}
        disabled={!ready}
        onClick={() => onPanel('view')}
        aria-label="Вид"
        title="Что видно на плане"
      >
        <SlidersHorizontal aria-hidden="true" /> <span>Вид</span>
      </Button>
      <Menu
        label="Ещё"
        align="end"
        trigger={({ open, toggle }) => (
          <Button variant="flat" size="sm" onClick={toggle} aria-label="Ещё" aria-expanded={open} disabled={!ready}>
            <Ellipsis aria-hidden="true" /> <span>Ещё</span>
          </Button>
        )}
      >
        <MenuItem icon={<Building2 aria-hidden="true" />} onClick={() => onPanel('about')}>
          Название и заметки
        </MenuItem>
        {article && (
          <MenuItem icon={<BookOpen aria-hidden="true" />} onClick={onArticle}>
            Статья города
          </MenuItem>
        )}
        <MenuItem icon={<Download aria-hidden="true" />} onClick={onDownload}>
          Скачать картинку
        </MenuItem>
        {editable && (
          <>
            <MenuItem icon={<Keyboard aria-hidden="true" />} onClick={() => onPanel('keys')}>
              Клавиши
            </MenuItem>
            <MenuItem icon={<GraduationCap aria-hidden="true" />} onClick={onTour}>
              Показать, что где
            </MenuItem>
            <MenuItem
              icon={<Eraser aria-hidden="true" />}
              danger
              disabled={!edited}
              onClick={onReset}
              title="Вернуть кварталы и дома как построил генератор; места и подписи останутся"
            >
              Сбросить правки
            </MenuItem>
          </>
        )}
      </Menu>
      {editable && (
        <Button
          variant="primary"
          size="sm"
          className={`wm-save${save === 'dirty' ? ' is-dirty' : ''}`}
          data-tour="wc-save"
          onClick={onSave}
          disabled={!ready || save === 'saving'}
          aria-label="Сохранить"
          title="Сохранить (Ctrl+S)"
        >
          {save === 'saving' ? <Loader2 className="spin" aria-hidden="true" /> : save === 'saved' ? <Check aria-hidden="true" /> : <Save aria-hidden="true" />}
          <span>{save === 'saving' ? 'Сохраняю…' : save === 'saved' ? 'Сохранено' : 'Сохранить'}</span>
        </Button>
      )}
    </header>
  )
}

export function CityToolRail({
  tool,
  active,
  zoom,
  onPick,
  onAgain,
  onFit,
}: {
  tool: CityTool
  /** в правой панели сейчас инструмент */
  active: boolean
  zoom: number
  onPick: (t: CityTool) => void
  /** нажали уже открытый инструмент: на телефоне сворачивает панель */
  onAgain: () => void
  onFit: () => void
}) {
  return (
    <nav className="wm-tools" aria-label="Инструменты">
      {CITY_TOOLS.map((t) => {
        const on = active && tool === t.id
        return (
          <Button
            key={t.id}
            variant="flat"
            size="sm"
            on={on}
            aria-pressed={on}
            data-tour={`wc-tool-${t.id}`}
            title={`${t.hint} (${t.key})`}
            onClick={() => (on ? onAgain() : onPick(t.id))}
          >
            <t.icon aria-hidden="true" /> {t.label}
          </Button>
        )
      })}
      <Button variant="flat" size="sm" className="wm-fit" onClick={onFit} title="Показать весь город (0). Колесо — ближе и дальше, пробел — двигать">
        <Maximize aria-hidden="true" /> {Math.round(zoom * 100)}%
      </Button>
    </nav>
  )
}
