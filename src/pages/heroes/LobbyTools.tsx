/**
 * Панели лобби «Мои персонажи»: инструменты (редакция, поиск, фильтры,
 * порядок, «Расставить», «Выбрать»), полоса папок и панель выбранных героев.
 */
import { ArrowUpDown, CheckSquare, Folder, FolderInput, GripVertical, Hexagon, MoreHorizontal, Search, Swords, VenetianMask, X } from 'lucide-react'
import type { Dispatch, SetStateAction } from 'react'
import type { Character } from '../../api'
import { editionFilterOptions } from '../../characters/editionFilter'
import { ALL_FOLDERS, NO_FOLDER } from '../../characters/heroFolders'
import { HexSelect } from '../../hexSelect'
import { countLabel } from '../../lib/plural'
import type { MenuEntry } from '../../ui/directory/ContextMenu'
import { HEROES, type MenuState, type SortKey } from './model'
import type { HeroFilters } from './useHeroFilters'

/** Поиск, фильтры и порядок */
export function LobbyTools({ f, picked, setPicked }: { f: HeroFilters; picked: Set<string> | null; setPicked: Dispatch<SetStateAction<Set<string> | null>> }) {
  const {
    edF,
    setEdF,
    edCounts,
    q,
    setQ,
    usedClasses,
    classF,
    setClassF,
    usedRaces,
    raceF,
    setRaceF,
    levelF,
    setLevelF,
    sort,
    setSort,
    arranging,
    setArranging,
    arrangeBlocked,
  } = f
  return (
    <div className="lobby-tools" role="search">
      <div className="lobby-ed-filter" role="radiogroup" aria-label="Редакция правил">
        {editionFilterOptions(edCounts).map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={edF === o.value}
            className={`sort-btn${edF === o.value ? ' is-active' : ''}`}
            title={o.title}
            onClick={() => setEdF(o.value)}
          >
            {o.label} <span className="lobby-ed-count">{o.count}</span>
          </button>
        ))}
      </div>
      <label className="lobby-search">
        <Search aria-hidden="true" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Имя, класс или раса" aria-label="Поиск по персонажам" />
        {q && (
          <button type="button" onClick={() => setQ('')} aria-label="Очистить поиск">
            <X aria-hidden="true" />
          </button>
        )}
      </label>
      {usedClasses.length > 1 && (
        <HexSelect
          label="Класс"
          icon={<Swords aria-hidden="true" />}
          value={classF}
          onChange={setClassF}
          options={[{ value: '', label: 'Все классы' }, ...usedClasses.map((c) => ({ value: c.id, label: c.class_name }))]}
        />
      )}
      {usedRaces.length > 1 && (
        <HexSelect
          label="Раса"
          icon={<VenetianMask aria-hidden="true" />}
          value={raceF}
          onChange={setRaceF}
          options={[{ value: '', label: 'Все расы' }, ...usedRaces.map((r) => ({ value: r.id, label: r.race_name }))]}
        />
      )}
      <HexSelect
        label="Уровень"
        icon={<Hexagon aria-hidden="true" />}
        value={levelF}
        onChange={setLevelF}
        options={[
          { value: '', label: 'Любой уровень' },
          { value: '1-4', label: 'Уровни 1–4' },
          { value: '5-10', label: 'Уровни 5–10' },
          { value: '11-16', label: 'Уровни 11–16' },
          { value: '17-20', label: 'Уровни 17–20' },
        ]}
      />
      <HexSelect
        label="Порядок"
        icon={<ArrowUpDown aria-hidden="true" />}
        value={sort}
        defaultValue="custom"
        onChange={(v) => {
          setSort(v as SortKey)
          setArranging(false)
        }}
        options={[
          { value: 'custom', label: 'Свой порядок' },
          { value: 'name', label: 'По имени' },
          { value: 'level-desc', label: 'Сначала старшие' },
          { value: 'level-asc', label: 'Сначала младшие' },
          { value: 'new', label: 'Сначала новые' },
          { value: 'updated', label: 'Недавно изменённые' },
        ]}
      />
      {sort === 'custom' && (
        <button
          type="button"
          className={`sort-btn lobby-arrange-btn${arranging ? ' is-active' : ''}`}
          onClick={() => {
            setArranging((v) => !v)
            setPicked(null)
          }}
          aria-pressed={arranging}
          disabled={arrangeBlocked}
        >
          <GripVertical aria-hidden="true" /> {arranging ? 'Готово' : 'Расставить'}
        </button>
      )}
      <button
        type="button"
        className={`sort-btn lobby-arrange-btn${picked ? ' is-active' : ''}`}
        onClick={() => {
          setPicked((v) => (v ? null : new Set()))
          setArranging(false)
        }}
        aria-pressed={!!picked}
        title="Отметить нескольких героев и разложить по папкам"
        data-tour="chars-pick"
      >
        <CheckSquare aria-hidden="true" /> {picked ? 'Готово' : 'Выбрать'}
      </button>
    </div>
  )
}

/** Папки героев: все, каждая папка, без папки; правая кнопка или «⋯» — меню папки */
export function FolderBar({
  f,
  total,
  folderMenu,
}: {
  f: HeroFilters
  total: number
  folderMenu: (name: string, count: number, x: number, y: number) => void
}) {
  const { folders, folderF, setFolderPick, unfiled } = f
  return (
    <div className="lobby-folders" role="radiogroup" aria-label="Папки героев" data-tour="chars-folders">
      <button
        type="button"
        role="radio"
        aria-checked={folderF === ALL_FOLDERS}
        className={`sort-btn${folderF === ALL_FOLDERS ? ' is-active' : ''}`}
        onClick={() => setFolderPick(ALL_FOLDERS)}
      >
        Все <span className="lobby-ed-count">{total}</span>
      </button>
      {folders.map((f) => (
        <button
          key={f.name}
          type="button"
          role="radio"
          aria-checked={folderF === f.name}
          className={`sort-btn lobby-folder${folderF === f.name ? ' is-active' : ''}`}
          title="Правая кнопка — переименовать или удалить папку"
          onClick={() => setFolderPick(f.name)}
          onContextMenu={(e) => {
            e.preventDefault()
            folderMenu(f.name, f.count, e.clientX, e.clientY)
          }}
        >
          <Folder aria-hidden="true" /> {f.name} <span className="lobby-ed-count">{f.count}</span>
        </button>
      ))}
      {unfiled > 0 && (
        <button
          type="button"
          role="radio"
          aria-checked={folderF === NO_FOLDER}
          className={`sort-btn${folderF === NO_FOLDER ? ' is-active' : ''}`}
          onClick={() => setFolderPick(NO_FOLDER)}
        >
          Без папки <span className="lobby-ed-count">{unfiled}</span>
        </button>
      )}
      {folderF && (
        <button
          type="button"
          className="sort-btn lobby-folder-more"
          aria-label={`Папка «${folderF}»: переименовать или удалить`}
          aria-haspopup="menu"
          title="Переименовать или удалить папку"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            folderMenu(folderF, folders.find((f) => f.name === folderF)?.count ?? 0, r.left, r.bottom + 4)
          }}
        >
          <MoreHorizontal aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

/** Выбранные герои: отметить всех, разложить по папке, отмена */
export function PickedBar({
  pickedIds,
  shown,
  setPicked,
  setMenu,
  folderEntries,
}: {
  pickedIds: string[]
  shown: Character[]
  setPicked: Dispatch<SetStateAction<Set<string> | null>>
  setMenu: (m: MenuState) => void
  folderEntries: (ids: string[], current: string | null | undefined) => MenuEntry[]
}) {
  return (
    <div className="lobby-picked" role="toolbar" aria-label="Выбранные герои">
      <span>{pickedIds.length ? `Выбрано: ${countLabel(pickedIds.length, HEROES)}` : 'Щёлкните по героям, чтобы отметить их'}</span>
      <button type="button" className="sort-btn" onClick={() => setPicked(new Set(shown.map((c) => c.id)))} disabled={pickedIds.length === shown.length}>
        Отметить всех
      </button>
      <button
        type="button"
        className="sort-btn"
        disabled={pickedIds.length === 0}
        aria-haspopup="menu"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setMenu({ x: r.left, y: r.bottom + 4, label: 'Переложить выбранных', entries: folderEntries(pickedIds, undefined) })
        }}
      >
        <FolderInput aria-hidden="true" /> В папку…
      </button>
      <button type="button" className="sort-btn" onClick={() => setPicked(null)}>
        <X aria-hidden="true" /> Отмена
      </button>
    </div>
  )
}
