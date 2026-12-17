/** Шапка списка-каталога: «Создать», «Папка», свои кнопки, поиск, «Свернуть всё», порядок (по алфавиту / вручную) */
import type { ReactNode } from 'react'
import { ArrowDownAZ, ChevronsDownUp, FolderPlus, ListOrdered, Plus, Search } from 'lucide-react'
import type { SortMode } from './model'

export function DirHead({
  create,
  createLabel,
  createActive,
  newFolder,
  toolbar,
  query,
  setQuery,
  searchPlaceholder,
  collapseAll,
  mode,
  toggleMode,
}: {
  /** «Создать» в шапке; нет — кнопки нет */
  create?: () => void
  createLabel?: string
  createActive?: boolean
  /** «Папка»; нет — у списка нет папок */
  newFolder?: () => void
  toolbar?: ReactNode
  query: string
  setQuery: (q: string) => void
  searchPlaceholder?: string
  collapseAll: () => void
  mode: SortMode
  toggleMode: () => void
}) {
  return (
    <div className="dir-head">
      <div className="dir-head-row">
        {create && (
          <button type="button" className={`dir-btn is-main${createActive ? ' is-on' : ''}`} aria-pressed={createActive} onClick={create}>
            <Plus aria-hidden="true" /> {createLabel ?? 'Создать'}
          </button>
        )}
        {newFolder && (
          <button type="button" className="dir-btn" onClick={newFolder} title="Новая папка">
            <FolderPlus aria-hidden="true" /> Папка
          </button>
        )}
        {toolbar}
      </div>
      <div className="dir-head-row">
        <label className="dir-search">
          <Search aria-hidden="true" />
          <input type="search" value={query} placeholder={searchPlaceholder ?? 'Найти…'} aria-label="Поиск" onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button type="button" className="dir-icon-btn" title="Свернуть всё" aria-label="Свернуть всё" onClick={collapseAll}>
          <ChevronsDownUp aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`dir-icon-btn${mode === 'manual' ? ' is-on' : ''}`}
          aria-pressed={mode === 'manual'}
          title={mode === 'manual' ? 'Порядок: вручную (нажмите — по алфавиту)' : 'Порядок: по алфавиту (нажмите — вручную)'}
          aria-label={mode === 'manual' ? 'Порядок вручную' : 'Порядок по алфавиту'}
          onClick={toggleMode}
        >
          {mode === 'manual' ? <ListOrdered aria-hidden="true" /> : <ArrowDownAZ aria-hidden="true" />}
        </button>
      </div>
    </div>
  )
}
