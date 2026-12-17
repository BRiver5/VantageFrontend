/**
 * Меню живого редактора: пункты «/», чтение «/запрос» и «[[запрос» перед курсором,
 * место всплывающего окна; Enter в пустой последней строке тайны или выноски.
 */
import { TextSelection } from '@tiptap/pm/state'
import type { Editor } from '@tiptap/react'
import {
  Backpack,
  Dices,
  FileText,
  Gem,
  Hammer,
  Heading2,
  Heading3,
  ImagePlus,
  LayoutDashboard,
  List,
  ListChecks,
  ListOrdered,
  Lock,
  MessageSquareQuote,
  Minus,
  Quote,
  Skull,
  Sparkles,
  Table2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/* ---------- меню «/» ---------- */

export type Pick = 'page' | 'homebrew' | 'creatures' | 'spells' | 'items' | 'equipment'

interface Item {
  id: string
  label: string
  icon: LucideIcon
  /** что ещё ищется: «h2», «чекбокс» */
  also?: string
  run?: (e: Editor) => void
  pick?: Pick
  file?: boolean
}

export const ITEMS: Item[] = [
  { id: 'h2', label: 'Заголовок', icon: Heading2, also: 'h2', run: (e) => e.chain().focus().setNode('heading', { level: 2 }).run() },
  { id: 'h3', label: 'Подзаголовок', icon: Heading3, also: 'h3', run: (e) => e.chain().focus().setNode('heading', { level: 3 }).run() },
  { id: 'ul', label: 'Список', icon: List, run: (e) => e.chain().focus().toggleBulletList().run() },
  { id: 'ol', label: 'Нумерованный список', icon: ListOrdered, run: (e) => e.chain().focus().toggleOrderedList().run() },
  { id: 'task', label: 'Задачи', icon: ListChecks, also: 'чекбокс галочка', run: (e) => e.chain().focus().toggleTaskList().run() },
  { id: 'quote', label: 'Цитата', icon: Quote, run: (e) => e.chain().focus().toggleBlockquote().run() },
  {
    id: 'callout',
    label: 'Выноска',
    icon: MessageSquareQuote,
    also: 'заметка подсказка',
    run: (e) =>
      e
        .chain()
        .focus()
        .insertContent({ type: 'callout', attrs: { kind: 'note' }, content: [{ type: 'paragraph' }] })
        .run(),
  },
  {
    id: 'secret',
    label: 'Тайна',
    icon: Lock,
    also: 'секрет скрыто',
    run: (e) =>
      e
        .chain()
        .focus()
        .insertContent({ type: 'secret', content: [{ type: 'paragraph' }] })
        .run(),
  },
  {
    id: 'random',
    label: 'Таблица случайностей',
    icon: Dices,
    also: 'бросок к6 к20',
    run: (e) =>
      e
        .chain()
        .focus()
        .insertContent({ type: 'widget', attrs: { kind: 'random', raw: 'Таблица случайностей\n- \n- ' } })
        .run(),
  },
  {
    id: 'board',
    label: 'Доска',
    icon: LayoutDashboard,
    also: 'расследование фото',
    run: (e) =>
      e
        .chain()
        .focus()
        .insertContent({ type: 'widget', attrs: { kind: 'board', raw: '{"h":420,"items":[]}' } })
        .run(),
  },
  {
    id: 'table',
    label: 'Таблица',
    icon: Table2,
    run: (e) =>
      e
        .chain()
        .focus()
        .insertContent({ type: 'mdTable', attrs: { md: '|  |  |\n| --- | --- |\n|  |  |' } })
        .run(),
  },
  { id: 'hr', label: 'Разделитель', icon: Minus, also: 'линия', run: (e) => e.chain().focus().setHorizontalRule().run() },
  { id: 'image', label: 'Картинка', icon: ImagePlus, also: 'фото', file: true },
  { id: 'page', label: 'Страница целиком', icon: FileText, also: 'встроить заметку', pick: 'page' },
  { id: 'creatures', label: 'Существо', icon: Skull, also: 'монстр бестиарий', pick: 'creatures' },
  { id: 'spells', label: 'Заклинание', icon: Sparkles, pick: 'spells' },
  { id: 'items', label: 'Предмет', icon: Gem, also: 'магический', pick: 'items' },
  { id: 'equipment', label: 'Снаряжение', icon: Backpack, also: 'оружие доспех', pick: 'equipment' },
  { id: 'homebrew', label: 'Из мастерской', icon: Hammer, also: 'своё', pick: 'homebrew' },
]

export type Menu = { kind: 'slash' | 'wiki'; q: string; from: number; to: number; x: number; y: number }
export type Picker = { pick: Pick; at: number; x: number; y: number }

/** «/запрос» или «[[запрос» перед курсором */
export function readMenu(editor: Editor): Menu | null {
  const { selection } = editor.state
  if (!selection.empty || !editor.isFocused) return null
  const $from = selection.$from
  if ($from.parent.type.name === 'codeBlock') return null
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, '￼')
  const at = (kind: Menu['kind'], q: string, len: number): Menu => {
    const from = $from.pos - len
    const c = editor.view.coordsAtPos(from)
    return { kind, q, from, to: $from.pos, x: c.left, y: c.bottom }
  }
  const w = /\[\[([^\]￼\n]{0,60})$/.exec(before)
  if (w) return at('wiki', w[1], w[0].length)
  const s = /(?:^|\s)\/([\p{L}\d ]{0,24})$/u.exec(before)
  if (s && !/ {2}/.test(s[1])) return at('slash', s[1], s[1].length + 1)
  return null
}

export const place = (x: number, y: number, w = 300, h = 340) => ({
  left: Math.max(8, Math.min(x, window.innerWidth - w - 8)),
  top: y + h + 8 > window.innerHeight ? Math.max(8, y - h - 28) : y + 6,
})

/** Enter в пустой последней строке тайны или выноски — выйти из блока вниз */
export function leaveBox(e: Editor): boolean {
  const { selection, schema } = e.state
  const { $from, empty } = selection
  if (!empty || $from.depth < 2 || $from.parent.type.name !== 'paragraph' || $from.parent.content.size) return false
  const box = $from.node(-1)
  if (!['secret', 'callout'].includes(box.type.name) || box.childCount < 2 || $from.index(-1) !== box.childCount - 1) return false
  const start = $from.before()
  const size = $from.parent.nodeSize
  const after = $from.after(-1) - size
  const tr = e.state.tr.delete(start, start + size)
  tr.insert(after, schema.nodes.paragraph.create())
  tr.setSelection(TextSelection.create(tr.doc, after + 1))
  e.view.dispatch(tr.scrollIntoView())
  return true
}
