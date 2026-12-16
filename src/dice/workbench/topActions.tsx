/**
 * Кнопки шапки редактора кубиков: отмена и повтор; новый набор, файлы .dce, сохранить,
 * «бросать эти кубики». На компьютере — в шапке, на телефоне — в меню «Ещё».
 */
import { Redo2, Undo2 } from 'lucide-react'
import { pickDceFile } from '../design/dce'
import type { useHistory } from './state'
import type { DesignStore } from './useDesignStore'

export function UndoRedo({ history }: { history: ReturnType<typeof useHistory> }) {
  return (
    <>
      <button type="button" className="dw-icon" onClick={history.undo} disabled={!history.canUndo} title="Отменить (Ctrl+Z)" aria-label="Отменить">
        <Undo2 size={17} />
      </button>
      <button type="button" className="dw-icon" onClick={history.redo} disabled={!history.canRedo} title="Повторить (Ctrl+Shift+Z)" aria-label="Повторить">
        <Redo2 size={17} />
      </button>
    </>
  )
}

export function FileActions({ store }: { store: DesignStore }) {
  const { user, saving, designId, activeId } = store
  return (
    <>
      <button type="button" onClick={store.create}>
        Новый
      </button>
      <button
        type="button"
        onClick={() => void pickDceFile().then(store.importFile)}
        title="Открыть набор из файла .dce (можно просто перетащить файл на стол)"
      >
        Открыть .dce
      </button>
      <button type="button" onClick={store.exportFile} title="Скачать этот набор файлом .dce">
        Скачать .dce
      </button>
      <button type="button" onClick={() => void store.save()} disabled={saving}>
        Сохранить
      </button>
      <button
        type="button"
        className="dw-primary"
        onClick={() => void store.adoptAsMine()}
        disabled={saving || !user}
        title={user ? undefined : 'Войдите, чтобы бросать эти кубики'}
      >
        {designId && designId === activeId ? 'Это мои кубики' : 'Бросать эти кубики'}
      </button>
    </>
  )
}
