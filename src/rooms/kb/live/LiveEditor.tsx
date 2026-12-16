/**
 * Живой редактор заметки: пишешь прямо на странице, оформление видно сразу.
 * «## », «- », «[ ] », «> » превращаются в разметку при наборе; «/» — меню
 * вставки (заголовки, тайна, таблица случайностей, доска, карточки
 * справочника); «[[» — поиск страницы. Хранится прежний Markdown (convert.ts).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Extension, type JSONContent } from '@tiptap/core'
import { TextSelection } from '@tiptap/pm/state'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import StarterKit from '@tiptap/starter-kit'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { Placeholder } from '@tiptap/extensions'
import {
  Backpack,
  Bold,
  Dices,
  FileText,
  Gem,
  Hammer,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  LayoutDashboard,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Lock,
  MessageSquareQuote,
  Minus,
  Plus,
  Quote,
  Skull,
  Sparkles,
  Strikethrough,
  Table2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { uploadMedia } from '../../../api'
import { Hashtags, LinkInput } from '../../../homebrew/postEditor'
import { HomebrewPickList } from '../../../homebrew/HomebrewPickList'
import { CatalogPicker } from '../CatalogPicker'
import { norm } from '../context'
import { ENTITY_EMBED } from '../pageKinds'
import type { EmbedKind } from '../mdparse'
import { docToMd, mdToDoc } from './convert'
import {
  Callout,
  EmbedBlock,
  InlineEmbed,
  InlineImage,
  LiveContext,
  LiveDoc,
  MdTable,
  Secret,
  TrailingParagraph,
  WikiLink,
  Widget,
  type LiveCtx,
} from './nodes'

/* ---------- меню «/» ---------- */

type Pick = 'page' | 'homebrew' | 'creatures' | 'spells' | 'items' | 'equipment'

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

const ITEMS: Item[] = [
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

type Menu = { kind: 'slash' | 'wiki'; q: string; from: number; to: number; x: number; y: number }
type Picker = { pick: Pick; at: number; x: number; y: number }

/** «/запрос» или «[[запрос» перед курсором */
function readMenu(editor: Editor): Menu | null {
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

const place = (x: number, y: number, w = 300, h = 340) => ({
  left: Math.max(8, Math.min(x, window.innerWidth - w - 8)),
  top: y + h + 8 > window.innerHeight ? Math.max(8, y - h - 28) : y + 6,
})

function Pop({ x, y, children, wide }: { x: number; y: number; children: ReactNode; wide?: boolean }) {
  return createPortal(
    <div
      className={`kb-live-menu${wide ? ' is-wide' : ''}`}
      style={place(x, y, wide ? 360 : 280)}
      onMouseDown={(e) => e.target instanceof HTMLInputElement || e.preventDefault()}
    >
      {children}
    </div>,
    document.body,
  )
}

/* ---------- редактор ---------- */

export function LiveEditor({
  value,
  onChange,
  ctx,
  pages,
}: {
  /** тело страницы без шапки */
  value: string
  onChange: (md: string) => void
  ctx: LiveCtx
  /** страницы для «[[» и «Страница целиком» */
  pages: { id: string; title: string }[]
}) {
  const [menu, setMenu] = useState<Menu | null>(null)
  const [active, setActive] = useState(0)
  const [picker, setPicker] = useState<Picker | null>(null)
  const [linking, setLinking] = useState(false)
  const [pageQ, setPageQ] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const fileAt = useRef<number | null>(null)
  const change = useRef(onChange)
  change.current = onChange
  /** клавиши меню: ref, чтобы расширение создавалось один раз */
  const keys = useRef<(key: string) => boolean>(() => false)

  const editor = useEditor({
    extensions: [
      LiveDoc,
      StarterKit.configure({
        document: false,
        heading: { levels: [1, 2, 3, 4], HTMLAttributes: { class: 'kb-h' } },
        blockquote: { HTMLAttributes: { class: 'kb-quote' } },
        bulletList: { HTMLAttributes: { class: 'kb-list' } },
        orderedList: { HTMLAttributes: { class: 'kb-list' } },
        codeBlock: { HTMLAttributes: { class: 'kb-code' } },
        horizontalRule: { HTMLAttributes: { class: 'kb-hr' } },
        underline: false,
        link: { openOnClick: false, autolink: true, linkOnPaste: true, HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } },
      }),
      TaskList.configure({ HTMLAttributes: { class: 'kb-list is-tasks' } }),
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: ({ editor: e }) => (e.isEmpty ? 'Текст страницы' : '') }),
      Hashtags,
      WikiLink,
      InlineImage,
      InlineEmbed,
      EmbedBlock,
      Widget,
      MdTable,
      Secret,
      Callout,
      TrailingParagraph,
      Extension.create({
        name: 'liveKeys',
        priority: 1000,
        addKeyboardShortcuts: () => ({
          ArrowDown: () => keys.current('down'),
          ArrowUp: () => keys.current('up'),
          Enter: ({ editor: e }) => keys.current('enter') || leaveBox(e),
          Tab: () => keys.current('enter'),
          Escape: () => keys.current('esc'),
          'Mod-k': () => (setLinking(true), true),
        }),
      }),
    ],
    content: mdToDoc(value),
    editorProps: {
      attributes: { class: 'kb-doc kb-live', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Текст страницы' },
      handlePaste: (view, e) => {
        const text = e.clipboardData?.getData('text/plain') ?? ''
        if (e.clipboardData?.files.length) {
          void uploadFiles(Array.from(e.clipboardData.files), view.state.selection.from)
          return true
        }
        // разметка из другой заметки или Obsidian — сразу оформленной
        if (e.clipboardData?.getData('text/html') || !/\n|\[\[|@Embed\[|^#{1,4} |^[-*] |\*\*/m.test(text)) return false
        editorRef.current
          ?.chain()
          .focus()
          .insertContent(mdToDoc(text).content ?? [])
          .run()
        return true
      },
      handleDrop: (view, e, _slice, moved) => {
        if (moved) return false
        const dt = (e as DragEvent).dataTransfer
        const at = view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos
        if (!dt || at == null) return false
        if (dt.files.length) {
          e.preventDefault()
          void uploadFiles(Array.from(dt.files), at)
          return true
        }
        // страница из дерева или карточка из каталога
        const text = dt.getData('text/plain').trim()
        if (!/^(@Embed\[[\w:-]+\]|!?\[\[[^\]]+\]\])$/.test(text)) return false
        e.preventDefault()
        const doc = mdToDoc(text).content?.[0]
        const nodes: JSONContent[] = doc?.type === 'paragraph' ? (doc.content ?? []) : doc ? [doc] : []
        editorRef.current?.chain().focus().insertContentAt(at, nodes).run()
        return true
      },
    },
    onUpdate: ({ editor: e }) => change.current(docToMd(e.getJSON())),
  })
  const editorRef = useRef<Editor | null>(null)
  editorRef.current = editor

  const uploadFiles = async (files: File[], at: number) => {
    for (const f of files.filter((x) => x.type.startsWith('image/'))) {
      try {
        const { url } = await uploadMedia(f)
        editorRef.current
          ?.chain()
          .focus()
          .insertContentAt(at, { type: 'image', attrs: { src: url, alt: f.name.replace(/\.[^.]+$/, '') } })
          .run()
      } catch {
        /* не загрузилась — картинки просто не будет */
      }
    }
  }

  // меню следует за курсором
  useEffect(() => {
    if (!editor) return
    const check = () => {
      const m = readMenu(editor)
      setMenu((old) => (old?.kind === m?.kind && old?.q === m?.q && old?.from === m?.from ? old : m))
    }
    editor.on('transaction', check)
    editor.on('blur', check)
    return () => {
      editor.off('transaction', check)
      editor.off('blur', check)
    }
  }, [editor])
  useEffect(() => setActive(0), [menu?.kind, menu?.q])

  const slashItems = useMemo(() => {
    if (menu?.kind !== 'slash') return []
    const q = norm(menu.q.trim())
    return ITEMS.filter((it) => !q || norm(`${it.label} ${it.also ?? ''}`).includes(q))
  }, [menu])
  const wikiItems = useMemo(() => {
    if (menu?.kind !== 'wiki') return []
    const q = norm(menu.q.trim())
    const found = pages
      .map((p) => p.title)
      .filter((t) => !q || norm(t).includes(q))
      .slice(0, 8)
    return menu.q.trim() && !found.some((t) => norm(t) === q) ? [...found, menu.q.trim()] : found
  }, [menu, pages])
  const count = menu?.kind === 'slash' ? slashItems.length : wikiItems.length

  const choose = (i: number) => {
    if (!editor || !menu) return
    const range = { from: menu.from, to: menu.to }
    if (menu.kind === 'wiki') {
      const title = wikiItems[i]
      if (title == null) return
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent([
          { type: 'wikiLink', attrs: { page: title } },
          { type: 'text', text: ' ' },
        ])
        .run()
      setMenu(null)
      return
    }
    const it = slashItems[i]
    if (!it) return
    editor.chain().focus().deleteRange(range).run()
    setMenu(null)
    if (it.run) it.run(editor)
    else if (it.file) {
      fileAt.current = range.from
      file.current?.click()
    } else if (it.pick) {
      setPageQ('')
      setPicker({ pick: it.pick, at: editor.state.selection.from, x: menu.x, y: menu.y })
    }
  }

  keys.current = (key) => {
    if (picker && key === 'esc') {
      setPicker(null)
      return true
    }
    if (!menu || count === 0) return false
    if (key === 'down') setActive((a) => (a + 1) % count)
    else if (key === 'up') setActive((a) => (a - 1 + count) % count)
    else if (key === 'enter') choose(active)
    else if (key === 'esc') setMenu(null)
    return true
  }

  const insertEmbed = (kind: EmbedKind, id: string) => {
    if (!editor || !picker) return
    editor.chain().focus().insertContentAt(picker.at, { type: 'embedBlock', attrs: { kind, id } }).run()
    setPicker(null)
  }

  // окно выбора закрывается щелчком мимо
  useEffect(() => {
    if (!picker) return
    const off = (e: MouseEvent) => !(e.target as HTMLElement).closest('.kb-live-menu') && setPicker(null)
    document.addEventListener('mousedown', off)
    return () => document.removeEventListener('mousedown', off)
  }, [picker])

  if (!editor) return null
  const shownPages = pages.filter((p) => norm(p.title).includes(norm(pageQ))).slice(0, 12)

  return (
    <LiveContext.Provider value={ctx}>
      <EditorContent editor={editor} />
      <input
        ref={file}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          void uploadFiles(files, fileAt.current ?? editor.state.selection.from)
        }}
      />

      <BubbleMenu
        editor={editor}
        className="kb-live-bubble"
        shouldShow={({ state }) => !state.selection.empty && state.selection instanceof TextSelection && state.selection.$from.parent.type.name !== 'codeBlock'}
      >
        {linking ? (
          <LinkInput editor={editor} onClose={() => setLinking(false)} />
        ) : (
          <>
            <button
              type="button"
              className={editor.isActive('bold') ? 'is-on' : ''}
              onClick={() => editor.chain().focus().toggleBold().run()}
              aria-label="Жирный"
              title="Жирный"
            >
              <Bold aria-hidden="true" />
            </button>
            <button
              type="button"
              className={editor.isActive('italic') ? 'is-on' : ''}
              onClick={() => editor.chain().focus().toggleItalic().run()}
              aria-label="Курсив"
              title="Курсив"
            >
              <Italic aria-hidden="true" />
            </button>
            <button
              type="button"
              className={editor.isActive('strike') ? 'is-on' : ''}
              onClick={() => editor.chain().focus().toggleStrike().run()}
              aria-label="Зачеркнуть"
              title="Зачеркнуть"
            >
              <Strikethrough aria-hidden="true" />
            </button>
            <button type="button" className={editor.isActive('link') ? 'is-on' : ''} onClick={() => setLinking(true)} aria-label="Ссылка" title="Ссылка">
              <Link2 aria-hidden="true" />
            </button>
          </>
        )}
      </BubbleMenu>

      {menu && count > 0 && (
        <Pop x={menu.x} y={menu.y}>
          <ul role="listbox">
            {menu.kind === 'slash'
              ? slashItems.map((it, i) => (
                  <li key={it.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={i === active}
                      className={i === active ? 'is-on' : ''}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(i)}
                    >
                      <it.icon aria-hidden="true" />
                      {it.label}
                    </button>
                  </li>
                ))
              : wikiItems.map((t, i) => {
                  const fresh = i === wikiItems.length - 1 && !pages.some((p) => norm(p.title) === norm(t))
                  return (
                    <li key={`${t}-${i}`}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={i === active}
                        className={i === active ? 'is-on' : ''}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => choose(i)}
                      >
                        {fresh ? <Plus aria-hidden="true" /> : <FileText aria-hidden="true" />}
                        {t}
                      </button>
                    </li>
                  )
                })}
          </ul>
        </Pop>
      )}

      {picker && (
        <Pop x={picker.x} y={picker.y} wide>
          {picker.pick === 'page' ? (
            <div className="kb-picker">
              <label className="kb-search">
                <FileText aria-hidden="true" />
                <input
                  type="search"
                  value={pageQ}
                  placeholder="Страница"
                  autoFocus
                  onChange={(e) => setPageQ(e.target.value)}
                  onKeyDown={(e) => e.key === 'Escape' && setPicker(null)}
                />
              </label>
              <ul className="kb-picker-list">
                {shownPages.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => insertEmbed('page', p.id)}>
                      <b>{p.title}</b>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : picker.pick === 'homebrew' ? (
            <HomebrewPickList onPick={(h) => insertEmbed('homebrew', h.id)} />
          ) : (
            <CatalogPicker
              entities={[picker.pick]}
              autoFocus
              placeholder={ITEMS.find((x) => x.pick === picker.pick)?.label}
              onPick={(h) => insertEmbed(ENTITY_EMBED[h.entity] ?? 'item', h.id)}
            />
          )}
        </Pop>
      )}
    </LiveContext.Provider>
  )
}

/** Enter в пустой последней строке тайны или выноски — выйти из блока вниз */
function leaveBox(e: Editor): boolean {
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
