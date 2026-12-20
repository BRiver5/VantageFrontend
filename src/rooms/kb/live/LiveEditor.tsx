/**
 * Живой редактор заметки: пишешь прямо на странице, оформление видно сразу.
 * «## », «- », «[ ] », «> » превращаются в разметку при наборе; «/» — меню
 * вставки (заголовки, тайна, таблица случайностей, доска, карточки
 * справочника); «[[» — поиск страницы. Хранится прежний Markdown (convert.ts).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Extension, type JSONContent } from '@tiptap/core'
import { TextSelection } from '@tiptap/pm/state'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import StarterKit from '@tiptap/starter-kit'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { Placeholder } from '@tiptap/extensions'
import { Bold, FileText, Italic, Link2, Plus, Strikethrough } from 'lucide-react'
import { uploadMedia } from '../../../api'
import { Hashtags } from '../../../homebrew/postEditor'
import { DirMenu } from '../../../ui/directory/ContextMenu'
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
import { ITEMS, leaveBox, readMenu, type Menu, type Picker } from './liveMenu'
import { Pop } from './LivePop'
import { LinkPop, linkTarget, type LinkTarget } from './LinkPop'
import { LiveToolbar, contextEntries, type ToolActions } from './LiveTools'

/** Слово под курсором (правая кнопка выделяет слово, как в мессенджерах); не слово — просто курсор */
function wordAt(editor: Editor, pos: number): { from: number; to: number } {
  const $pos = editor.state.doc.resolve(pos)
  const text = $pos.parent.textBetween(0, $pos.parent.content.size, undefined, '\ufffc')
  const at = $pos.parentOffset
  const isWord = (ch: string | undefined) => !!ch && /[\p{L}\p{N}_-]/u.test(ch)
  let a = at
  let b = at
  while (isWord(text[a - 1])) a--
  while (isWord(text[b])) b++
  const start = $pos.start()
  return a === b ? { from: pos, to: pos } : { from: start + a, to: start + b }
}

/* ---------- редактор ---------- */

export function LiveEditor({
  value,
  onChange,
  ctx,
  pages,
  toolbar = false,
  placeholder = 'Текст страницы',
  onCreate,
}: {
  /** тело страницы без шапки */
  value: string
  onChange: (md: string) => void
  ctx: LiveCtx
  /** страницы для «[[» и «Страница целиком» */
  pages: { id: string; title: string }[]
  /** панель оформления над текстом */
  toolbar?: boolean
  placeholder?: string
  /** «Создать статью» из окна ссылки и меню «[[» — создать её сразу, без перехода */
  onCreate?: (title: string) => void
}) {
  const [menu, setMenu] = useState<Menu | null>(null)
  const [active, setActive] = useState(0)
  const [picker, setPicker] = useState<Picker | null>(null)
  const [linkAt, setLinkAt] = useState<LinkTarget | null>(null)
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null)
  const hint = useRef(placeholder)
  hint.current = placeholder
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
      Placeholder.configure({ placeholder: ({ editor: e }) => (e.isEmpty ? hint.current : '') }),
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
          'Mod-k': ({ editor: e }) => (setLinkAt(linkTarget(e as Editor)), true),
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
      if (!pages.some((p) => norm(p.title) === norm(title))) onCreate?.(title)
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
  const actions: ToolActions = {
    onLink: () => setLinkAt(linkTarget(editor)),
    onImage: () => {
      fileAt.current = editor.state.selection.from
      file.current?.click()
    },
    onPaste: () => void pasteFromClipboard(),
  }
  // «Вставить» из меню: картинка — загрузить, разметка — оформленной, остальное — текстом
  const pasteFromClipboard = async () => {
    const at = editor.state.selection.from
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith('image/'))
        if (type) {
          const blob = await item.getType(type)
          await uploadFiles([new File([blob], 'image', { type })], at)
          return
        }
      }
    } catch {
      /* браузер не дал читать картинки — пробуем текст */
    }
    try {
      const text = await navigator.clipboard.readText()
      if (!text) return
      const doc = mdToDoc(text)
      const one = doc.content?.length === 1 && doc.content[0].type === 'paragraph'
      editor.chain().focus().insertContent(one ? (doc.content![0].content ?? []) : (doc.content ?? [])).run()
    } catch {
      /* доступа к буферу нет — Ctrl+V всё равно работает */
    }
  }
  const shownPages = pages.filter((p) => norm(p.title).includes(norm(pageQ))).slice(0, 12)

  return (
    <LiveContext.Provider value={ctx}>
      {toolbar && <LiveToolbar editor={editor} actions={actions} />}
      <div
        className="kb-live-wrap"
        onContextMenu={(e) => {
          e.preventDefault()
          // щелчок вне выделения — курсор туда, где щёлкнули
          const pos = editor.view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos
          const { from, to } = editor.state.selection
          if (pos != null && (from === to || pos < from || pos > to)) editor.commands.setTextSelection(wordAt(editor, pos))
          setCtxMenu({ x: e.clientX, y: e.clientY })
        }}
      >
        <EditorContent editor={editor} />
      </div>
      {ctxMenu && <DirMenu x={ctxMenu.x} y={ctxMenu.y} label="Текст" entries={contextEntries(editor, actions)} onClose={() => setCtxMenu(null)} />}
      {linkAt && <LinkPop editor={editor} at={linkAt} pages={pages} onCreate={onCreate} onClose={() => setLinkAt(null)} />}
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
            <button type="button" className={editor.isActive('link') ? 'is-on' : ''} onClick={actions.onLink} aria-label="Ссылка или статья" title="Ссылка или статья">
              <Link2 aria-hidden="true" />
            </button>
          </>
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
