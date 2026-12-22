/**
 * Кнопки шапки редактора кубиков: отмена и повтор; новый набор, файлы .dce, сохранить,
 * «бросать эти кубики». На компьютере — в шапке, на телефоне — пунктами меню «Ещё».
 */
import type { ButtonHTMLAttributes } from 'react'
import { Redo2, Undo2 } from 'lucide-react'
import { Button, IconButton, MenuItem } from '../../ui/kit'
import { pickDceFile } from '../design/dce'
import type { useHistory } from './state'
import type { DesignStore } from './useDesignStore'

export function UndoRedo({ history }: { history: ReturnType<typeof useHistory> }) {
  return (
    <>
      <IconButton label="Отменить" title="Отменить (Ctrl+Z)" onClick={history.undo} disabled={!history.canUndo}>
        <Undo2 size={17} />
      </IconButton>
      <IconButton label="Повторить" title="Повторить (Ctrl+Shift+Z)" onClick={history.redo} disabled={!history.canRedo}>
        <Redo2 size={17} />
      </IconButton>
    </>
  )
}

/** menu — пунктами меню «Ещё» (телефон), иначе кнопками шапки; «бросать эти кубики» в меню первым */
export function FileActions({ store, menu }: { store: DesignStore; menu?: boolean }) {
  const { user, saving, designId, activeId } = store
  const act = (key: string, p: ButtonHTMLAttributes<HTMLButtonElement>, main = false) =>
    menu ? <MenuItem key={key} {...p} /> : <Button key={key} variant={main ? 'primary' : 'secondary'} size="sm" {...p} />
  const adopt = act(
    'adopt',
    {
      onClick: () => void store.adoptAsMine(),
      disabled: saving || !user,
      title: user ? undefined : 'Войдите, чтобы бросать эти кубики',
      children: designId && designId === activeId ? 'Это мои кубики' : 'Бросать эти кубики',
    },
    true,
  )
  return (
    <>
      {menu && adopt}
      {act('new', { onClick: store.create, children: 'Новый' })}
      {act('open', {
        onClick: () => void pickDceFile().then(store.importFile),
        title: 'Открыть набор из файла .dce (можно просто перетащить файл на стол)',
        children: 'Открыть .dce',
      })}
      {act('export', { onClick: store.exportFile, title: 'Скачать этот набор файлом .dce', children: 'Скачать .dce' })}
      {act('save', { onClick: () => void store.save(), disabled: saving, children: 'Сохранить' })}
      {!menu && adopt}
    </>
  )
}
