/**
 * Редактор текста поста: пишешь — и сразу видишь оформление (TipTap). **жирный**, *курсив*, «> »,
 * «- », «## » превращаются в разметку при наборе; Ctrl/⌘+B, I, K — жирный, курсив, ссылка;
 * Ctrl/⌘+Enter — отправить. Ссылка, оставшаяся одна в строке, становится карточкой прямо в тексте.
 * На сервер уходит Markdown — тот же, что рисует postBody.tsx.
 */
import { useRef, useState, type MouseEvent } from 'react'
import { Extension, Node } from '@tiptap/core'
import { Markdown } from '@tiptap/markdown'
import { Placeholder } from '@tiptap/extensions'
import { Plugin } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, useEditorState, type Editor, type NodeViewProps } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Bold, Heading2, Italic, Link2, List, ListOrdered, Quote, X } from 'lucide-react'
import { UrlCard, cardUrl, normalizeLink, splitPost } from './postBody'

const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
export const MOD = MAC ? '⌘' : 'Ctrl+'

/* ---------- карточка в тексте ---------- */

function CardView({ node, deleteNode, selected }: NodeViewProps) {
  const url = String(node.attrs.url ?? '')
  // в поле карточка — образец: по ней не переходим
  const stop = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('a')) e.preventDefault()
  }
  return (
    <NodeViewWrapper className={`pe-card${selected ? ' is-selected' : ''}`} contentEditable={false} data-drag-handle onClickCapture={stop}>
      <UrlCard url={url} />
      <button type="button" className="post-act" onClick={deleteNode} aria-label="Убрать карточку">
        <X aria-hidden="true" />
      </button>
    </NodeViewWrapper>
  )
}

/** Абзац, в котором только ссылка, — в карточку; тот, где сейчас курсор, не трогаем, пока его пишут */
const cardify = new Plugin({
  appendTransaction(trs, _old, state) {
    const all = trs.some((t) => t.getMeta('cardifyAll'))
    if (!all && !trs.some((t) => t.docChanged || t.selectionSet)) return null
    const type = state.schema.nodes.card
    const at = state.selection.from
    const hits: { from: number; to: number; url: string }[] = []
    state.doc.forEach((node, offset) => {
      if (node.type.name !== 'paragraph') return
      const url = cardUrl(node.textContent)
      if (!url) return
      const to = offset + node.nodeSize
      if (!all && at >= offset && at <= to) return
      hits.push({ from: offset, to, url })
    })
    if (!hits.length) return null
    const tr = state.tr
    for (const h of hits.reverse()) tr.replaceWith(h.from, h.to, type.create({ url: h.url }))
    return tr
  },
})

const Card = Node.create({
  name: 'card',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,
  addAttributes() {
    return { url: { default: '', parseHTML: (el) => el.getAttribute('data-card') ?? '', renderHTML: (a) => ({ 'data-card': a.url }) } }
  },
  parseHTML() {
    return [{ tag: 'div[data-card]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', HTMLAttributes]
  },
  renderMarkdown: (node) => String(node.attrs?.url ?? ''),
  addNodeView() {
    return ReactNodeViewRenderer(CardView)
  },
  addProseMirrorPlugins() {
    return [cardify]
  },
})

/** #теги золотом, как в ленте */
export const Hashtags = Extension.create({
  name: 'hashtags',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          decorations(state) {
            const out: Decoration[] = []
            state.doc.descendants((node, pos) => {
              if (!node.isText || !node.text) return
              for (const m of node.text.matchAll(/(^|\s)(#[\p{L}\d_/-]+)/gu)) {
                if (/^#\d+$/.test(m[2])) continue
                const from = pos + (m.index ?? 0) + m[1].length
                out.push(Decoration.inline(from, from + m[2].length, { class: 'kb-tag' }))
              }
            })
            return DecorationSet.create(state.doc, out)
          },
        },
      }),
    ]
  },
})

/* ---------- редактор ---------- */

/** TipTap экранирует «_» везде; внутри слов (snake_case, #тег_2) экранирование не нужно и ломает теги */
export const postMarkdown = (editor: Editor) =>
  editor
    .getMarkdown()
    .replace(/(?<=[\p{L}\d])\\_(?=[\p{L}\d])/gu, '_')
    .trim()

/** Текст поста для редактора: строка-ссылка — отдельным абзацем, иначе Markdown склеит её с соседней */
export const editorMarkdown = (text: string) =>
  splitPost(text)
    .map((s) => (s.t === 'card' ? s.url : s.src.trim()))
    .join('\n\n')

export function usePostEditor(opts: { initial?: string; placeholder: string; autoFocus?: boolean; onSubmit: () => void; onFiles?: (files: File[]) => void }) {
  const ref = useRef(opts)
  ref.current = opts
  const [linking, setLinking] = useState(false)
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3], HTMLAttributes: { class: 'kb-h' } },
        blockquote: { HTMLAttributes: { class: 'kb-quote' } },
        bulletList: { HTMLAttributes: { class: 'kb-list' } },
        orderedList: { HTMLAttributes: { class: 'kb-list' } },
        codeBlock: { HTMLAttributes: { class: 'kb-code' } },
        horizontalRule: { HTMLAttributes: { class: 'kb-hr' } },
        underline: false,
        link: { openOnClick: false, autolink: true, linkOnPaste: true, HTMLAttributes: { rel: 'noopener noreferrer nofollow ugc', target: null } },
      }),
      Markdown,
      Placeholder.configure({ placeholder: opts.placeholder }),
      Card,
      Hashtags,
      Extension.create({
        name: 'postKeys',
        // выше переноса строки StarterKit, который тоже слушает Mod-Enter
        priority: 1000,
        addKeyboardShortcuts: () => ({
          'Mod-Enter': () => {
            ref.current.onSubmit()
            return true
          },
          'Mod-k': () => {
            setLinking(true)
            return true
          },
        }),
      }),
    ],
    content: opts.initial ? editorMarkdown(opts.initial) : '',
    contentType: 'markdown',
    autofocus: opts.autoFocus ? 'end' : false,
    editorProps: {
      attributes: { class: 'post-md pe-doc', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Текст поста' },
      handlePaste: (_view, e) => {
        const files = Array.from(e.clipboardData?.files ?? [])
        if (!files.length || !ref.current.onFiles) return false
        ref.current.onFiles(files)
        return true
      },
      handleDrop: (_view, e, _slice, moved) => {
        const files = Array.from((e as DragEvent).dataTransfer?.files ?? [])
        if (moved || !files.length || !ref.current.onFiles) return false
        e.preventDefault()
        ref.current.onFiles(files)
        return true
      },
    },
    onCreate: ({ editor: ed }) => {
      // загруженный текст: строки-ссылки сразу карточками
      ed.view.dispatch(ed.state.tr.setMeta('cardifyAll', true))
    },
  })
  return { editor, linking, setLinking }
}

export const PostEditorContent = ({ editor }: { editor: Editor }) => <EditorContent editor={editor} className="pe" />

/** Вставить карточку отдельной строкой там, где курсор */
export function insertCard(editor: Editor, url: string) {
  editor.chain().focus().insertContent({ type: 'card', attrs: { url } }).run()
}

/* ---------- панель ---------- */

export function FormatTools({ editor, onLink }: { editor: Editor; onLink: () => void }) {
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      link: e.isActive('link'),
      h: e.isActive('heading'),
      quote: e.isActive('blockquote'),
      ul: e.isActive('bulletList'),
      ol: e.isActive('orderedList'),
    }),
  })
  const tool = (label: string, Icon: typeof Bold, active: boolean, run: () => void, hint?: string) => (
    <button
      type="button"
      className="pn-tool"
      title={hint ? `${label} · ${hint}` : label}
      aria-label={label}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
    >
      <Icon aria-hidden="true" />
    </button>
  )
  const c = () => editor.chain().focus()
  return (
    <>
      {tool('Жирный', Bold, on.bold, () => c().toggleBold().run(), `${MOD}B`)}
      {tool('Курсив', Italic, on.italic, () => c().toggleItalic().run(), `${MOD}I`)}
      {tool('Ссылка', Link2, on.link, onLink, `${MOD}K`)}
      {tool('Заголовок', Heading2, on.h, () => c().toggleHeading({ level: 2 }).run(), '## в начале строки')}
      {tool('Цитата', Quote, on.quote, () => c().toggleBlockquote().run(), '> в начале строки')}
      {tool('Список', List, on.ul, () => c().toggleBulletList().run(), '- в начале строки')}
      {tool('Нумерованный список', ListOrdered, on.ol, () => c().toggleOrderedList().run(), '1. в начале строки')}
    </>
  )
}

/** Адрес ссылки: для выделения, для ссылки под курсором или новой ссылкой-текстом */
export function LinkInput({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const current = (editor.getAttributes('link').href as string | undefined) ?? ''
  const [href, setHref] = useState(current)
  const done = () => {
    onClose()
    editor.commands.focus()
  }
  const apply = () => {
    const raw = href.trim()
    const chain = editor.chain().focus().extendMarkRange('link')
    if (!raw) {
      chain.unsetLink().run()
      return done()
    }
    const url = raw.startsWith('/') || /^[a-z]+:/i.test(raw) ? normalizeLink(raw) : `https://${raw}`
    if (editor.state.selection.empty && !editor.isActive('link')) {
      chain.insertContent({ type: 'text', text: url, marks: [{ type: 'link', attrs: { href: url } }] }).run()
    } else {
      chain.setLink({ href: url }).run()
    }
    done()
  }
  return (
    <label className="pe-link">
      <Link2 aria-hidden="true" />
      <input
        autoFocus
        value={href}
        onChange={(e) => setHref(e.target.value)}
        placeholder="https://… или /bestiary/…"
        aria-label="Адрес ссылки"
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            apply()
          } else if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            done()
          }
        }}
      />
      {current && (
        <button
          type="button"
          className="pn-tool is-text"
          onClick={() => {
            editor.chain().focus().extendMarkRange('link').unsetLink().run()
            done()
          }}
        >
          Убрать
        </button>
      )}
    </label>
  )
}
