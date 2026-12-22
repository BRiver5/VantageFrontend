/**
 * Узлы живого редактора заметок: всё, что в Markdown записано особым
 * синтаксисом (convert.ts), здесь — готовые блоки на странице.
 */
import { createContext, useContext, useState } from 'react'
import { Extension, InputRule, Node, mergeAttributes } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react'
import { BookOpen, Eye, EyeOff, Lock, Pencil } from 'lucide-react'
import { CALLOUT_KINDS, EmbedView, MarkdownBody, calloutDef, type PageLookup } from '../Markdown'
import type { EmbedKind } from '../mdparse'
import { newSecretId } from '../mdparse'
import { BoardWidget, RandomWidget } from '../widgets'
import { Button, CloseButton, IconButton, TextArea } from '../../../ui/kit'

/* ---------- что нужно блокам от страницы ---------- */

export interface LiveCtx {
  pages: PageLookup
  onOpen: (title: string) => void
  /** раскрытые игрокам тайны */
  revealed: string[]
  onReveal: (id: string) => void
}

export const LiveContext = createContext<LiveCtx | null>(null)
const useLive = () => useContext(LiveContext)!

/* ---------- документ: тайны только на верхнем уровне (так их ищет сервер) ---------- */

export const LiveDoc = Node.create({ name: 'doc', topNode: true, content: '(block | topblock)+' })

/** В конце всегда пустой абзац: после блока есть куда писать */
export const TrailingParagraph = Extension.create({
  name: 'trailingParagraph',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction: (_trs, _old, state) => {
          const last = state.doc.lastChild
          if (!last || last.type.name === 'paragraph') return null
          return state.tr.insert(state.doc.content.size, state.schema.nodes.paragraph.create())
        },
      }),
    ]
  },
})

/* ---------- ссылка на страницу [[…]] ---------- */

function WikiView({ node }: NodeViewProps) {
  const ctx = useLive()
  const page = String(node.attrs.page)
  const exists = ctx.pages.has(page)
  return (
    <NodeViewWrapper
      as="span"
      className={`kb-wiki${exists ? '' : ' is-missing'}${node.attrs.embed ? ' is-embed' : ''}`}
      title={exists ? page : `Создать «${page}»`}
      onClick={() => ctx.onOpen(page)}
    >
      {node.attrs.embed && <BookOpen aria-hidden="true" />}
      {String(node.attrs.label || page)}
    </NodeViewWrapper>
  )
}

export const WikiLink = Node.create({
  name: 'wikiLink',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: () => ({ page: { default: '' }, label: { default: null }, embed: { default: false } }),
  parseHTML: () => [{ tag: 'span[data-wiki]' }],
  renderHTML: ({ node, HTMLAttributes }) => [
    'span',
    mergeAttributes(HTMLAttributes, { 'data-wiki': node.attrs.page }),
    String(node.attrs.label || node.attrs.page),
  ],
  renderText: ({ node }) => String(node.attrs.label || node.attrs.page),
  addNodeView: () => ReactNodeViewRenderer(WikiView, { as: 'span' }),
  addInputRules() {
    // дописали [[Название]] руками — сразу ссылка
    return [
      new InputRule({
        find: /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]$/,
        handler: ({ state, range, match }) => {
          state.tr.replaceWith(range.from, range.to, this.type.create({ page: match[1].trim(), label: match[2]?.trim() || null }))
        },
      }),
    ]
  },
})

/* ---------- картинка ---------- */

export const InlineImage = Node.create({
  name: 'image',
  group: 'inline',
  inline: true,
  atom: true,
  draggable: true,
  addAttributes: () => ({ src: { default: '' }, alt: { default: '' } }),
  parseHTML: () => [{ tag: 'img[src]' }],
  renderHTML: ({ HTMLAttributes }) => ['img', mergeAttributes(HTMLAttributes, { class: 'kb-img', loading: 'lazy' })],
})

/* ---------- карточки справочника и страниц ---------- */

function InlineEmbedView({ node }: NodeViewProps) {
  const ctx = useLive()
  return (
    <NodeViewWrapper as="span" className="kb-live-inline">
      <EmbedView kind={node.attrs.kind as EmbedKind} id={String(node.attrs.id)} pages={ctx.pages} onOpen={ctx.onOpen} />
    </NodeViewWrapper>
  )
}

export const InlineEmbed = Node.create({
  name: 'inlineEmbed',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes: () => ({ kind: { default: 'item' }, id: { default: '' } }),
  parseHTML: () => [{ tag: 'span[data-embed]' }],
  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { 'data-embed': '' })],
  addNodeView: () => ReactNodeViewRenderer(InlineEmbedView, { as: 'span' }),
})

/** Кнопка «убрать блок»: видна при наведении */
const Drop = ({ onClick }: { onClick: () => void }) => (
  <CloseButton size="sm" className="kb-live-x" contentEditable={false} onClick={onClick} label="Убрать блок" title="Убрать" />
)

function EmbedBlockView({ node, deleteNode, selected }: NodeViewProps) {
  const ctx = useLive()
  return (
    <NodeViewWrapper className={`kb-embed-block kb-live-block${selected ? ' is-selected' : ''}`} data-drag-handle>
      <EmbedView kind={node.attrs.kind as EmbedKind} id={String(node.attrs.id)} pages={ctx.pages} onOpen={ctx.onOpen} />
      <Drop onClick={deleteNode} />
    </NodeViewWrapper>
  )
}

export const EmbedBlock = Node.create({
  name: 'embedBlock',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes: () => ({ kind: { default: 'item' }, id: { default: '' } }),
  parseHTML: () => [{ tag: 'div[data-embed-block]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-embed-block': '' })],
  addNodeView: () => ReactNodeViewRenderer(EmbedBlockView),
})

/* ---------- доска и таблица случайностей ---------- */

function WidgetView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const ctx = useLive()
  const raw = String(node.attrs.raw ?? '')
  const set = (next: string) => updateAttributes({ raw: next })
  return (
    <NodeViewWrapper className={`kb-live-block${selected ? ' is-selected' : ''}`}>
      <div contentEditable={false}>
        {node.attrs.kind === 'board' ? (
          <BoardWidget raw={raw} editable onChange={set} onOpenPage={ctx.onOpen} pages={ctx.pages.titles} />
        ) : (
          <RandomWidget raw={raw} onChange={set} />
        )}
      </div>
      <Drop onClick={deleteNode} />
    </NodeViewWrapper>
  )
}

export const Widget = Node.create({
  name: 'widget',
  group: 'block',
  atom: true,
  addAttributes: () => ({ kind: { default: 'random' }, raw: { default: '' } }),
  parseHTML: () => [{ tag: 'div[data-widget]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-widget': '' })],
  addNodeView: () => ReactNodeViewRenderer(WidgetView),
})

/* ---------- таблица ---------- */

function TableView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const ctx = useLive()
  const md = String(node.attrs.md ?? '')
  const [edit, setEdit] = useState(false)
  return (
    <NodeViewWrapper className={`kb-live-block kb-live-table${selected ? ' is-selected' : ''}`}>
      <div contentEditable={false}>
        {edit ? (
          <TextArea
            className="kb-live-raw"
            value={md}
            rows={Math.max(3, md.split('\n').length)}
            autoFocus
            onChange={(e) => updateAttributes({ md: e.target.value })}
            onBlur={() => setEdit(false)}
            spellCheck={false}
          />
        ) : (
          <div className="kb-doc" onDoubleClick={() => setEdit(true)}>
            <MarkdownBody src={md} pages={ctx.pages} onOpen={ctx.onOpen} />
          </div>
        )}
        {!edit && (
          <IconButton className="kb-live-edit" label="Править таблицу" title="Править" onClick={() => setEdit(true)}>
            <Pencil aria-hidden="true" />
          </IconButton>
        )}
      </div>
      <Drop onClick={deleteNode} />
    </NodeViewWrapper>
  )
}

export const MdTable = Node.create({
  name: 'mdTable',
  group: 'block',
  atom: true,
  addAttributes: () => ({ md: { default: '' } }),
  parseHTML: () => [{ tag: 'div[data-md-table]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-md-table': '' })],
  addNodeView: () => ReactNodeViewRenderer(TableView),
})

/* ---------- тайна ---------- */

function SecretView({ node, updateAttributes }: NodeViewProps) {
  const ctx = useLive()
  const id = node.attrs.id as string | null
  const shown = id != null && ctx.revealed.includes(id)
  const toggle = () => {
    const sid = id ?? newSecretId()
    if (id == null) updateAttributes({ id: sid })
    ctx.onReveal(sid)
  }
  return (
    <NodeViewWrapper as="aside" className={`kb-secret${shown ? ' is-revealed' : ''}`}>
      <header className="kb-secret-head" contentEditable={false}>
        {shown ? <Eye aria-hidden="true" /> : <Lock aria-hidden="true" />}
        <input
          className="kb-live-title"
          value={String(node.attrs.title ?? '')}
          placeholder="Тайна"
          onChange={(e) => updateAttributes({ title: e.target.value })}
          aria-label="Название тайны"
        />
        <span className="kb-secret-state">{shown ? 'видят игроки' : 'только мастер'}</span>
        <Button variant="quiet" tone="arcane" icon={shown ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />} onClick={toggle}>
          {shown ? 'скрыть' : 'раскрыть игрокам'}
        </Button>
      </header>
      <NodeViewContent className="kb-secret-body" />
    </NodeViewWrapper>
  )
}

export const Secret = Node.create({
  name: 'secret',
  group: 'topblock',
  content: 'block+',
  defining: true,
  addAttributes: () => ({ id: { default: null }, title: { default: '' } }),
  parseHTML: () => [{ tag: 'aside[data-secret]' }],
  renderHTML: ({ HTMLAttributes }) => ['aside', mergeAttributes(HTMLAttributes, { 'data-secret': '' }), 0],
  addNodeView: () => ReactNodeViewRenderer(SecretView),
})

/* ---------- выноска ---------- */

function CalloutView({ node, updateAttributes }: NodeViewProps) {
  const kind = String(node.attrs.kind || 'note')
  const def = calloutDef(kind)
  const Icon = def.icon
  const next = CALLOUT_KINDS[(CALLOUT_KINDS.indexOf(kind) + 1) % CALLOUT_KINDS.length]
  return (
    <NodeViewWrapper as="aside" className={`kb-callout is-${kind}`}>
      <div className="kb-callout-head" contentEditable={false}>
        <IconButton className="kb-live-kind" label={`Вид: ${def.label}`} title={def.label} onClick={() => updateAttributes({ kind: next })}>
          <Icon aria-hidden="true" />
        </IconButton>
        <input
          className="kb-live-title"
          value={String(node.attrs.title ?? '')}
          placeholder={def.label}
          onChange={(e) => updateAttributes({ title: e.target.value })}
          aria-label="Заголовок выноски"
        />
      </div>
      <NodeViewContent className="kb-callout-body" />
    </NodeViewWrapper>
  )
}

export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes: () => ({ kind: { default: 'note' }, fold: { default: '' }, title: { default: '' } }),
  parseHTML: () => [{ tag: 'aside[data-callout]' }],
  renderHTML: ({ HTMLAttributes }) => ['aside', mergeAttributes(HTMLAttributes, { 'data-callout': '' }), 0],
  addNodeView: () => ReactNodeViewRenderer(CalloutView),
})
