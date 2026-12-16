/**
 * Страница заметки ⇄ документ живого редактора. Хранится по-прежнему Markdown
 * (mdparse.ts): разбираем тем же парсером, что рисует чтение, и пишем обратно
 * в тот же синтаксис — старые страницы открываются без потерь, а у игроков и
 * в отдельном окне страница рисуется прежним MarkdownBody.
 */
import type { JSONContent } from '@tiptap/core'
import { parseBlocks, parseInline, type Block, type Inline, type ListItem } from '../mdparse'

type Mark = { type: string; attrs?: Record<string, unknown> }

/* ---------- Markdown → документ ---------- */

function inlineNodes(list: Inline[], marks: Mark[] = []): JSONContent[] {
  const out: JSONContent[] = []
  const text = (t: string, m: Mark[]) => t && out.push(m.length ? { type: 'text', text: t, marks: m } : { type: 'text', text: t })
  for (const n of list) {
    switch (n.t) {
      case 'text':
        text(n.v, marks)
        break
      case 'b':
        out.push(...inlineNodes(n.c, [...marks, { type: 'bold' }]))
        break
      case 'i':
        out.push(...inlineNodes(n.c, [...marks, { type: 'italic' }]))
        break
      case 's':
        out.push(...inlineNodes(n.c, [...marks, { type: 'strike' }]))
        break
      case 'code':
        text(n.v, [...marks, { type: 'code' }])
        break
      case 'link':
        out.push(...inlineNodes(n.c, [{ type: 'link', attrs: { href: n.href } }, ...marks]))
        break
      case 'tag':
        text(`#${n.v}`, marks)
        break
      case 'br':
        out.push({ type: 'hardBreak' })
        break
      case 'wiki':
        out.push({ type: 'wikiLink', attrs: { page: n.page, label: n.label === n.page ? null : n.label, embed: n.embed } })
        break
      case 'img':
        out.push({ type: 'image', attrs: { src: n.src, alt: n.alt } })
        break
      case 'embed':
        out.push({ type: 'inlineEmbed', attrs: { kind: n.kind, id: n.id } })
        break
    }
  }
  return out
}

/** Строки абзаца: перенос внутри абзаца — жёсткий перенос */
const textLines = (text: string): JSONContent[] => text.split('\n').flatMap((l, i) => [...(i ? [{ type: 'hardBreak' }] : []), ...inlineNodes(parseInline(l))])

const para = (text: string): JSONContent => {
  const content = textLines(text)
  return content.length ? { type: 'paragraph', content } : { type: 'paragraph' }
}

/** Плоские пункты с глубиной — во вложенные списки */
function listNode(items: ListItem[], ordered: boolean, tasks: boolean): JSONContent {
  const build = (from: number, depth: number): [JSONContent[], number] => {
    const nodes: JSONContent[] = []
    let i = from
    while (i < items.length && items[i].depth >= depth) {
      const it = items[i]
      const item: JSONContent = tasks
        ? { type: 'taskItem', attrs: { checked: !!it.checked }, content: [para(it.text)] }
        : { type: 'listItem', content: [para(it.text)] }
      i++
      if (i < items.length && items[i].depth > it.depth) {
        const [kids, next] = build(i, items[i].depth)
        item.content!.push({ type: tasks ? 'taskList' : ordered ? 'orderedList' : 'bulletList', content: kids })
        i = next
      }
      nodes.push(item)
    }
    return [nodes, i]
  }
  const [content] = build(0, items[0]?.depth ?? 0)
  return { type: tasks ? 'taskList' : ordered ? 'orderedList' : 'bulletList', content }
}

export function tableMd(head: string[], align: ('l' | 'c' | 'r')[], rows: string[][]): string {
  const row = (cells: string[]) => `| ${cells.join(' | ')} |`
  const sep = head.map((_, j) => (align[j] === 'c' ? ':---:' : align[j] === 'r' ? '---:' : '---'))
  return [row(head), row(sep), ...rows.map(row)].join('\n')
}

function blockNodes(list: Block[]): JSONContent[] {
  const out: JSONContent[] = []
  for (const b of list) {
    switch (b.t) {
      case 'h':
        out.push({ type: 'heading', attrs: { level: b.level }, content: inlineNodes(parseInline(b.text)) })
        break
      case 'p':
        out.push(para(b.text))
        break
      case 'list':
        if (b.items.length)
          out.push(
            listNode(
              b.items,
              b.ordered,
              b.items.some((x) => x.checked != null),
            ),
          )
        break
      case 'quote':
        out.push({ type: 'blockquote', content: filled(blockNodes(b.blocks)) })
        break
      case 'callout':
        out.push({ type: 'callout', attrs: { kind: b.kind, fold: b.fold, title: b.title }, content: filled(blockNodes(b.blocks)) })
        break
      case 'secret':
        out.push({ type: 'secret', attrs: { id: b.id, title: b.title }, content: filled(blockNodes(b.blocks)) })
        break
      case 'code':
        out.push({ type: 'codeBlock', attrs: { language: b.lang || null }, content: b.text ? [{ type: 'text', text: b.text }] : undefined })
        break
      case 'widget':
        out.push({ type: 'widget', attrs: { kind: b.kind, raw: b.raw } })
        break
      case 'hr':
        out.push({ type: 'horizontalRule' })
        break
      case 'table':
        out.push({ type: 'mdTable', attrs: { md: tableMd(b.head, b.align, b.rows) } })
        break
      case 'embed':
        out.push({ type: 'embedBlock', attrs: { kind: b.kind, id: b.id } })
        break
    }
  }
  return out
}

const filled = (nodes: JSONContent[]) => (nodes.length ? nodes : [{ type: 'paragraph' }])

/** Тело страницы (без шапки) → документ редактора */
export function mdToDoc(body: string): JSONContent {
  return { type: 'doc', content: filled(blockNodes(parseBlocks(body))) }
}

/* ---------- документ → Markdown ---------- */

const ORDER = ['link', 'bold', 'italic', 'strike', 'code']
const markKey = (m: Mark) => (m.type === 'link' ? `link:${String(m.attrs?.href ?? '')}` : m.type)

/** Экранировать то, что парсер принял бы за разметку */
function escapeText(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/([*`~[\]])/g, '\\$1')
    .replace(/(?<![\p{L}\d])_|_(?![\p{L}\d])/gu, '\\_')
}

/** Начало строки, которое парсер принял бы за блок */
function escapeLineStart(line: string): string {
  return line
    .replace(/^(\s*)(#{1,6}\s)/, '$1\\$2')
    .replace(/^(\s*)([-+]\s)/, '$1\\$2')
    .replace(/^(\s*)(\d+)([.)]\s)/, '$1$2\\$3')
    .replace(/^(\s*)([>|])/, '$1\\$2')
    .replace(/^(\s*)(:::)/, '$1\\$2')
    .replace(/^(\s*)(-{3,}\s*)$/, '$1\\$2')
}

function inlineMd(nodes: JSONContent[] = [], flat = false): string {
  // подряд идущие куски с одинаковыми отметками — один отрезок
  const runs: { marks: Mark[]; parts: JSONContent[] }[] = []
  for (const n of nodes) {
    const marks = n.type === 'text' ? ((n.marks ?? []) as Mark[]).slice().sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type)) : []
    const last = runs[runs.length - 1]
    if (last && n.type === 'text' && last.parts[0]?.type === 'text' && last.marks.map(markKey).join() === marks.map(markKey).join()) last.parts.push(n)
    else runs.push({ marks, parts: [n] })
  }
  let out = ''
  runs.forEach((r, i) => {
    const n = r.parts[0]
    if (n.type !== 'text') {
      out += atomMd(n, flat)
      return
    }
    const raw = r.parts.map((p) => p.text ?? '').join('')
    const has = (t: string) => r.marks.some((m) => m.type === t)
    if (has('code')) {
      out += wrapLink(r.marks, `\`${raw.replace(/`/g, '')}\``)
      return
    }
    if (!r.marks.length) {
      out += escapeText(raw)
      return
    }
    // пробелы по краям — за пределами отметок, иначе парсер их не узнает
    const lead = /^\s*/.exec(raw)![0]
    const trail = /\s*$/.exec(raw.slice(lead.length))![0]
    const core = raw.slice(lead.length, raw.length - trail.length)
    if (!core) {
      out += raw
      return
    }
    let s = escapeText(core)
    if (has('strike')) s = `~~${s}~~`
    if (has('italic')) {
      const next = runs[i + 1]?.parts[0]
      const nextChar = trail ? ' ' : next?.type === 'text' ? (next.text ?? '')[0] : ''
      s = /[\p{L}\d]/u.test(nextChar ?? '') ? `*${s}*` : `_${s}_`
    }
    if (has('bold')) s = `**${s}**`
    out += lead + wrapLink(r.marks, s) + trail
  })
  return out
}

const wrapLink = (marks: Mark[], s: string) => {
  const link = marks.find((m) => m.type === 'link')
  return link ? `[${s}](${String(link.attrs?.href ?? '')})` : s
}

function atomMd(n: JSONContent, flat: boolean): string {
  const a = n.attrs ?? {}
  switch (n.type) {
    case 'hardBreak':
      return flat ? ' ' : '\n'
    case 'wikiLink': {
      const page = String(a.page ?? '')
      const label = a.label && a.label !== page ? `|${String(a.label)}` : ''
      return `${a.embed ? '!' : ''}[[${page}${label}]]`
    }
    case 'image':
      return `![${String(a.alt ?? '').replace(/[[\]]/g, '')}](${String(a.src ?? '')})`
    case 'inlineEmbed':
      return `@Embed[${String(a.kind)}:${String(a.id)}]`
    default:
      return ''
  }
}

const paraMd = (n: JSONContent) => inlineMd(n.content).split('\n').map(escapeLineStart).join('\n')

function listMd(n: JSONContent, depth: number): string[] {
  const lines: string[] = []
  ;(n.content ?? []).forEach((item, i) => {
    const pad = '  '.repeat(depth)
    const bullet = n.type === 'orderedList' ? `${i + 1}.` : '-'
    const task = item.type === 'taskItem' ? (item.attrs?.checked ? '[x] ' : '[ ] ') : ''
    const kids = item.content ?? []
    const text = kids
      .filter((k) => k.type === 'paragraph' || k.type === 'heading')
      .map((k) => inlineMd(k.content, true))
      .filter(Boolean)
      .join(' ')
    lines.push(`${pad}${bullet} ${task}${text}`.trimEnd())
    for (const k of kids) if (/List$/.test(k.type ?? '')) lines.push(...listMd(k, depth + 1))
  })
  return lines
}

const quoted = (s: string) =>
  s
    .split('\n')
    .map((l) => (l ? `> ${l}` : '>'))
    .join('\n')

function blockMd(n: JSONContent): string {
  const a = n.attrs ?? {}
  switch (n.type) {
    case 'paragraph':
      return paraMd(n)
    case 'heading':
      return `${'#'.repeat(Math.max(1, Math.min(4, Number(a.level) || 2)))} ${inlineMd(n.content, true)}`
    case 'bulletList':
    case 'orderedList':
    case 'taskList':
      return listMd(n, 0).join('\n')
    case 'blockquote':
      return quoted(blocksMd(n.content))
    case 'callout': {
      const head = `[!${String(a.kind || 'note')}]${String(a.fold ?? '')}${a.title ? ` ${String(a.title)}` : ''}`
      const body = blocksMd(n.content)
      return quoted(body ? `${head}\n${body}` : head)
    }
    case 'secret': {
      const head = `:::secret${a.id ? ` id=${String(a.id)}` : ''}${a.title ? ` ${String(a.title)}` : ''}`
      return `${head}\n${blocksMd(n.content)}\n:::`
    }
    case 'codeBlock':
      return `\`\`\`${String(a.language ?? '')}\n${(n.content ?? []).map((t) => t.text ?? '').join('')}\n\`\`\``
    case 'widget':
      return `\`\`\`${String(a.kind)}\n${String(a.raw ?? '')}\n\`\`\``
    case 'horizontalRule':
      return '---'
    case 'mdTable':
      return String(a.md ?? '')
    case 'embedBlock':
      return `@Embed[${String(a.kind)}:${String(a.id)}]`
    default:
      return inlineMd(n.content)
  }
}

function blocksMd(nodes: JSONContent[] = []): string {
  const parts = nodes.map(blockMd)
  // пустые абзацы в конце не храним
  while (parts.length && !parts[parts.length - 1].trim()) parts.pop()
  return parts.join('\n\n')
}

/** Документ редактора → тело страницы (без шапки) */
export function docToMd(doc: JSONContent): string {
  const s = blocksMd(doc.content)
  return s ? `${s}\n` : ''
}
