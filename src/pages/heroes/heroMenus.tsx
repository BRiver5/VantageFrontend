/**
 * Меню лобби «Мои персонажи»: копия героя, раскладка по папкам (по одному и
 * выбранных разом), переименование и удаление папки. Ошибки — через alert,
 * как и раньше; список героев правится на месте, без перезагрузки.
 */
import type { Dispatch, SetStateAction } from 'react'
import type { NavigateFunction } from 'react-router-dom'
import { CheckSquare, Copy, ExternalLink, FolderInput, FolderMinus, FolderPlus, PenLine, Trash2 } from 'lucide-react'
import { assignCharacterFolder, copyCharacter, deleteCharacterFolder, renameCharacterFolder, type Character } from '../../api'
import { folderOf, insertAfter, normalizeFolder } from '../../characters/heroFolders'
import { countLabel } from '../../lib/plural'
import type { MenuEntry } from '../../ui/directory/ContextMenu'
import { HEROES, type MenuState } from './model'
import type { HeroFilters } from './useHeroFilters'

export function heroMenus({
  f,
  setItems,
  setMenu,
  setPicked,
  navigate,
  onDelete,
}: {
  f: HeroFilters
  setItems: Dispatch<SetStateAction<Character[]>>
  setMenu: (m: MenuState) => void
  setPicked: (s: Set<string>) => void
  navigate: NavigateFunction
  onDelete: (c: Character) => Promise<void>
}) {
  const { setOrder, custom, folders, folderF, setFolderPick } = f
  const fail = (e: unknown, text: string) => alert(e instanceof Error ? e.message : text)

  const onCopy = async (c: Character) => {
    try {
      const created = await copyCharacter(c.id)
      setItems((prev) => [...prev, created])
      setOrder(
        insertAfter(
          custom.map((x) => x.id),
          c.id,
          created.id,
        ),
      )
    } catch (e) {
      fail(e, 'Не удалось сделать копию')
    }
  }

  const assign = async (ids: string[], raw: string | null) => {
    const folder = normalizeFolder(raw)
    if (ids.length === 0 || (raw != null && !folder)) return
    try {
      await assignCharacterFolder(ids, folder)
      const set = new Set(ids)
      setItems((prev) => prev.map((c) => (set.has(c.id) ? { ...c, folder } : c)))
    } catch (e) {
      fail(e, 'Не удалось переложить героев')
    }
  }

  const askFolderName = (title: string, current = '') => {
    const v = prompt(title, current)
    return v == null ? null : normalizeFolder(v)
  }

  const renameFolder = async (name: string) => {
    const next = askFolderName('Новое название папки', name)
    if (!next || next === name) return
    if (folders.some((f) => f.name === next) && !confirm(`Папка «${next}» уже есть. Слить папки?`)) return
    try {
      await renameCharacterFolder(name, next)
      setItems((prev) => prev.map((c) => (folderOf(c) === name ? { ...c, folder: next } : c)))
      if (folderF === name) setFolderPick(next)
    } catch (e) {
      fail(e, 'Не удалось переименовать папку')
    }
  }

  const removeFolder = async (name: string, count: number) => {
    if (!confirm(`Удалить папку «${name}»? ${countLabel(count, HEROES)} останутся — просто без папки.`)) return
    try {
      await deleteCharacterFolder(name)
      setItems((prev) => prev.map((c) => (folderOf(c) === name ? { ...c, folder: null } : c)))
    } catch (e) {
      fail(e, 'Не удалось удалить папку')
    }
  }

  /** «В папку…»: существующие папки, новая, убрать из папки */
  const folderEntries = (ids: string[], current: string | null | undefined): MenuEntry[] => [
    ...folders
      .filter((f) => f.name !== current)
      .map<MenuEntry>((f) => ({ id: `to:${f.name}`, label: `В папку «${f.name}»`, icon: <FolderInput />, run: () => void assign(ids, f.name) })),
    {
      id: 'new-folder',
      label: 'В новую папку…',
      icon: <FolderPlus />,
      run: () => {
        const name = askFolderName('Название новой папки')
        if (name) void assign(ids, name)
      },
    },
    ...(current !== null ? [{ id: 'unfile', label: 'Убрать из папки', icon: <FolderMinus />, run: () => void assign(ids, null) } satisfies MenuEntry] : []),
  ]

  const heroMenu = (c: Character, x: number, y: number) =>
    setMenu({
      x,
      y,
      label: `Герой «${c.character_name || 'Без имени'}»`,
      entries: [
        { id: 'open', label: 'Открыть лист', icon: <ExternalLink />, run: () => navigate(`/characters/${c.id}`) },
        { id: 'copy', label: 'Сделать копию', icon: <Copy />, run: () => void onCopy(c) },
        ...folderEntries([c.id], folderOf(c)),
        { id: 'pick', label: 'Выбрать несколько', icon: <CheckSquare />, run: () => setPicked(new Set([c.id])) },
        { id: 'remove', label: 'Удалить', icon: <Trash2 />, danger: true, run: () => void onDelete(c) },
      ],
    })

  const folderMenu = (name: string, count: number, x: number, y: number) =>
    setMenu({
      x,
      y,
      label: `Папка «${name}»`,
      entries: [
        { id: 'rename', label: 'Переименовать', icon: <PenLine />, run: () => void renameFolder(name) },
        { id: 'remove', label: 'Удалить папку', icon: <Trash2 />, danger: true, run: () => void removeFolder(name, count) },
      ],
    })

  return { folderEntries, heroMenu, folderMenu }
}
