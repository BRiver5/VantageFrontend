/**
 * Живой редактор: панель оформления над текстом и меню правой кнопки (как в мессенджерах:
 * вырезать, копировать, вставить, оформление, ссылка, картинка).
 */
import type { Editor } from '@tiptap/react'
import { useEditorState } from '@tiptap/react'
import {
  Bold,
  ClipboardPaste,
  Copy,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Quote,
  RemoveFormatting,
  Scissors,
  Strikethrough,
} from 'lucide-react'
import type { MenuEntry } from '../../../ui/directory/ContextMenu'

export interface ToolActions {
  onLink: () => void
  onImage: () => void
  onPaste: () => void
}

/** Панель над текстом: что включено — подсвечено; «жирный» без выделения — пишем дальше жирным */
export function LiveToolbar({ editor, actions }: { editor: Editor; actions: ToolActions }) {
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      strike: e.isActive('strike'),
      ul: e.isActive('bulletList'),
      ol: e.isActive('orderedList'),
      task: e.isActive('taskList'),
      quote: e.isActive('blockquote'),
      link: e.isActive('link') || e.isActive('wikiLink'),
    }),
  })
  const c = () => editor.chain().focus()
  const btn = (key: keyof typeof on | null, label: string, Icon: typeof Bold, run: () => void, hint?: string) => (
    <button
      type="button"
      className={key && on[key] ? 'is-on' : undefined}
      aria-pressed={key ? on[key] : undefined}
      title={hint ? `${label} (${hint})` : label}
      aria-label={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
    >
      <Icon aria-hidden="true" />
    </button>
  )
  return (
    <div className="kb-live-tools" role="toolbar" aria-label="Оформление">
      {btn('h2', 'Заголовок', Heading2, () => c().toggleHeading({ level: 2 }).run())}
      {btn('h3', 'Подзаголовок', Heading3, () => c().toggleHeading({ level: 3 }).run())}
      <i />
      {btn('bold', 'Жирный', Bold, () => c().toggleBold().run(), 'Ctrl+B')}
      {btn('italic', 'Курсив', Italic, () => c().toggleItalic().run(), 'Ctrl+I')}
      {btn('strike', 'Зачеркнуть', Strikethrough, () => c().toggleStrike().run())}
      <i />
      {btn('ul', 'Список', List, () => c().toggleBulletList().run())}
      {btn('ol', 'Нумерованный список', ListOrdered, () => c().toggleOrderedList().run())}
      {btn('task', 'Задачи', ListChecks, () => c().toggleTaskList().run())}
      {btn('quote', 'Цитата', Quote, () => c().toggleBlockquote().run())}
      {btn(null, 'Разделитель', Minus, () => c().setHorizontalRule().run())}
      <i />
      {btn('link', 'Ссылка или статья', Link2, actions.onLink, 'Ctrl+K')}
      {btn(null, 'Картинка', ImagePlus, actions.onImage)}
    </div>
  )
}

/** Пункты меню правой кнопки */
export function contextEntries(editor: Editor, actions: ToolActions): MenuEntry[] {
  const empty = editor.state.selection.empty
  const c = () => editor.chain().focus()
  const exec = (cmd: 'copy' | 'cut') => () => {
    editor.view.focus()
    document.execCommand(cmd)
  }
  return [
    { id: 'cut', label: 'Вырезать', icon: <Scissors />, hint: 'Ctrl+X', disabled: empty, run: exec('cut') },
    { id: 'copy', label: 'Копировать', icon: <Copy />, hint: 'Ctrl+C', disabled: empty, run: exec('copy') },
    { id: 'paste', label: 'Вставить', icon: <ClipboardPaste />, hint: 'Ctrl+V', run: actions.onPaste },
    { id: 'bold', sep: true, label: 'Жирный', icon: <Bold />, hint: 'Ctrl+B', run: () => c().toggleBold().run() },
    { id: 'italic', label: 'Курсив', icon: <Italic />, hint: 'Ctrl+I', run: () => c().toggleItalic().run() },
    { id: 'strike', label: 'Зачеркнуть', icon: <Strikethrough />, run: () => c().toggleStrike().run() },
    { id: 'clear', label: 'Убрать оформление', icon: <RemoveFormatting />, disabled: empty, run: () => c().unsetAllMarks().run() },
    { id: 'link', sep: true, label: 'Ссылка или статья…', icon: <Link2 />, hint: 'Ctrl+K', run: actions.onLink },
    { id: 'image', label: 'Картинка…', icon: <ImagePlus />, run: actions.onImage },
    { id: 'h2', sep: true, label: 'Заголовок', icon: <Heading2 />, run: () => c().toggleHeading({ level: 2 }).run() },
    { id: 'ul', label: 'Список', icon: <List />, run: () => c().toggleBulletList().run() },
    { id: 'quote', label: 'Цитата', icon: <Quote />, run: () => c().toggleBlockquote().run() },
  ]
}
