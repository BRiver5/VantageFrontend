/**
 * База знаний: строка страницы вне дерева папок (закреплённые).
 */
import { Eye, Pin } from 'lucide-react'
import type { ScreenNote } from '../../types/rooms'
import { PageIcon } from './PageIcon'

/** Строка страницы вне директории (закреплённые); дерево папок — src/ui/directory */
export function PageRow({ n, current, onOpen }: { n: ScreenNote; current: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      className={`kb-row${current ? ' is-on' : ''}`}
      onClick={onOpen}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/x-kb-page', n.id)
        // в текст страницы падает ссылка [[…]]
        e.dataTransfer.setData('text/plain', `[[${n.title}]]`)
        e.dataTransfer.effectAllowed = 'copyMove'
      }}
    >
      <span className="kb-row-icon">
        <PageIcon type={n.page_type} />
      </span>
      <span className="kb-row-title">{n.title || 'Без названия'}</span>
      {n.shared && <Eye className="kb-row-mark" aria-label="видят игроки" />}
      {n.pinned && <Pin className="kb-row-mark" aria-label="закреплена" />}
    </button>
  )
}
