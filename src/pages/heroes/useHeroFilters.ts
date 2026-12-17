/**
 * Фильтры, порядок и папки лобби «Мои персонажи»: поиск, класс, раса, уровень,
 * редакция, сортировка и свой порядок (перетаскивание), открытая папка.
 * Выбор запоминается на устройстве; сортировка и свой порядок — в браузере.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Character, GameClass, Race } from '../../api'
import { DEFAULT_EDITION, isEdition, type Edition } from '../../editions/edition'
import { EDITION_FILTER_KEY, countByEdition, matchesEditionFilter, sanitizeEditionFilter, type EditionFilter } from '../../characters/editionFilter'
import { NEW_HERO_EDITION_KEY, newHeroHref } from '../../create/createEdition'
import {
  ALL_FOLDERS,
  folderOf,
  heroFolders,
  liveFilter,
  matchesFolder,
  reorderSubset,
  sanitizeFolderFilter,
  type FolderFilter,
} from '../../characters/heroFolders'
import { FOLDER_KEY, ORDER_KEY, SORT_KEY, levelOf, readPref, savePref, type SortKey } from './model'

export type HeroFilters = ReturnType<typeof useHeroFilters>

export function useHeroFilters({
  items,
  loading,
  classById,
  raceById,
}: {
  items: Character[]
  loading: boolean
  classById: Map<string, GameClass>
  raceById: Map<string, Race>
}) {
  // поиск, фильтры и порядок; сортировка и свой порядок — в браузере
  const [q, setQ] = useState('')
  const [classF, setClassF] = useState('')
  const [raceF, setRaceF] = useState('')
  const [levelF, setLevelF] = useState('')
  // редакция: фильтр и редакция нового героя запоминаются на устройстве
  const [edF, setEdF] = useState<EditionFilter>(() => sanitizeEditionFilter(readPref<unknown>(EDITION_FILTER_KEY, 'all')))
  const [newEd, setNewEd] = useState<Edition>(() => {
    const v = readPref<unknown>(NEW_HERO_EDITION_KEY, DEFAULT_EDITION)
    return isEdition(v) ? v : DEFAULT_EDITION
  })
  useEffect(() => savePref(EDITION_FILTER_KEY, edF), [edF])
  useEffect(() => savePref(NEW_HERO_EDITION_KEY, newEd), [newEd])
  const edCounts = useMemo(() => countByEdition(items), [items])
  const newHref = newHeroHref(newEd)
  const [sort, setSort] = useState<SortKey>(() => readPref<SortKey>(SORT_KEY, 'custom'))
  const [order, setOrder] = useState<string[]>(() => readPref<string[]>(ORDER_KEY, []))
  const [arranging, setArranging] = useState(false)
  const dragId = useRef<string | null>(null)
  useEffect(() => savePref(SORT_KEY, sort), [sort])
  useEffect(() => savePref(ORDER_KEY, order), [order])

  // папки: хранятся у героев на сервере; какая открыта — помнит устройство
  const folders = useMemo(() => heroFolders(items), [items])
  const unfiled = useMemo(() => items.filter((c) => !folderOf(c)).length, [items])
  const [folderPick, setFolderPick] = useState<FolderFilter>(() => sanitizeFolderFilter(readPref<unknown>(FOLDER_KEY, ALL_FOLDERS)))
  useEffect(() => savePref(FOLDER_KEY, folderPick), [folderPick])
  // папку переименовали или опустошили — показываем всех (пока список не загружен, выбор не трогаем)
  const folderF = loading ? folderPick : liveFilter(folderPick, items)

  /** все герои в своём порядке: сохранённые id сначала, новые — в конец */
  const custom = useMemo(() => {
    const pos = new Map(order.map((id, i) => [id, i]))
    return [...items].sort(
      (a, b) => (pos.get(a.id) ?? 1e6 + Date.parse(a.created_at ?? '0') / 1e13) - (pos.get(b.id) ?? 1e6 + Date.parse(b.created_at ?? '0') / 1e13),
    )
  }, [items, order])
  const shown = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase('ru')
    const [lo, hi] = levelF ? levelF.split('-').map(Number) : [0, 99]
    const list = custom.filter((c) => {
      if (!matchesFolder(c, folderF)) return false
      if (!matchesEditionFilter(c, edF)) return false
      if (needle) {
        const hay = [
          c.character_name,
          ...(c.classes ?? []).map((cl) => classById.get(cl.class_id)?.class_name),
          c.race_id ? raceById.get(c.race_id)?.race_name : '',
        ]
          .join(' ')
          .toLocaleLowerCase('ru')
        if (!hay.includes(needle)) return false
      }
      if (classF && !(c.classes ?? []).some((cl) => cl.class_id === classF)) return false
      if (raceF && c.race_id !== raceF) return false
      const lv = levelOf(c)
      return lv >= lo && lv <= hi
    })
    const by: Record<SortKey, ((a: Character, b: Character) => number) | null> = {
      custom: null,
      name: (a, b) => (a.character_name || '').localeCompare(b.character_name || '', 'ru'),
      'level-desc': (a, b) => levelOf(b) - levelOf(a),
      'level-asc': (a, b) => levelOf(a) - levelOf(b),
      new: (a, b) => Date.parse(b.created_at ?? '0') - Date.parse(a.created_at ?? '0'),
      updated: (a, b) => Date.parse(b.updated_at ?? b.created_at ?? '0') - Date.parse(a.updated_at ?? a.created_at ?? '0'),
    }
    const cmp = by[sort]
    return cmp ? [...list].sort(cmp) : list
  }, [custom, q, classF, raceF, levelF, edF, folderF, sort, classById, raceById])
  const otherFilters = !!(q.trim() || classF || raceF || levelF)
  // в папке «свой порядок» расставлять можно: двигаются только её герои
  const arrangeBlocked = otherFilters || edF !== 'all'
  const filtered = arrangeBlocked || folderF !== ALL_FOLDERS

  // свой порядок: сдвиг стрелкой или перетаскиванием (среди видимых)
  const move = (id: string, to: number) => {
    setOrder(
      reorderSubset(
        custom.map((c) => c.id),
        shown.map((c) => c.id),
        id,
        to,
      ),
    )
  }
  const usedClasses = useMemo(
    () => [...new Set(items.flatMap((c) => (c.classes ?? []).map((cl) => cl.class_id)))].map((id) => classById.get(id)).filter((x): x is GameClass => !!x),
    [items, classById],
  )
  const usedRaces = useMemo(
    () => [...new Set(items.map((c) => c.race_id).filter((x): x is string => !!x))].map((id) => raceById.get(id)).filter((x): x is Race => !!x),
    [items, raceById],
  )

  return {
    q,
    setQ,
    classF,
    setClassF,
    raceF,
    setRaceF,
    levelF,
    setLevelF,
    edF,
    setEdF,
    newEd,
    setNewEd,
    edCounts,
    newHref,
    sort,
    setSort,
    setOrder,
    arranging,
    setArranging,
    dragId,
    folders,
    unfiled,
    setFolderPick,
    folderF,
    custom,
    shown,
    otherFilters,
    arrangeBlocked,
    filtered,
    move,
    usedClasses,
    usedRaces,
  }
}
