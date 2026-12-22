/**
 * Окно ссылки в живом редакторе: «Статья» — найти страницу или создать новую (вставит [[ссылку]]),
 * «Адрес» — внешняя ссылка с текстом. Открывается кнопкой на панели, Ctrl+K и правой кнопкой.
 */
import { useMemo, useRef, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { FileText, Globe, Link2Off, Plus } from 'lucide-react'
import { normalizeLink } from '../../../homebrew/postBody'
import { useDismiss } from '../../../input/useDismiss'
import { norm } from '../context'
import { Pop } from './LivePop'
import { Button, Tabs, TextField } from '../../../ui/kit'

const LINK_TABS = [
  { value: 'page' as const, label: 'Статья', icon: <FileText aria-hidden="true" /> },
  { value: 'url' as const, label: 'Адрес', icon: <Globe aria-hidden="true" /> },
]

export interface LinkTarget {
  from: number
  to: number
  x: number
  y: number
}

/** Где открыть окно: под выделением (или курсором) */
export function linkTarget(editor: Editor): LinkTarget {
  const { from, to } = editor.state.selection
  const c = editor.view.coordsAtPos(from)
  return { from, to, x: c.left, y: c.bottom }
}

export function LinkPop({
  editor,
  at,
  pages,
  onCreate,
  onClose,
}: {
  editor: Editor
  at: LinkTarget
  pages: { id: string; title: string }[]
  /** создать статью с таким названием (без перехода); нет — ссылка просто «ждёт» статью */
  onCreate?: (title: string) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const selected = editor.state.doc.textBetween(at.from, at.to, ' ').trim()
  const href = (editor.getAttributes('link').href as string | undefined) ?? ''
  const [tab, setTab] = useState<'page' | 'url'>(href ? 'url' : 'page')
  const [q, setQ] = useState(href ? '' : selected)
  const [url, setUrl] = useState(href)
  const [text, setText] = useState(selected)
  const [active, setActive] = useState(0)
  useDismiss(ref, onClose)

  const found = useMemo(() => {
    const n = norm(q.trim())
    return pages.filter((p) => p.title && (!n || norm(p.title).includes(n))).slice(0, 8)
  }, [pages, q])
  const fresh = q.trim() && !pages.some((p) => norm(p.title) === norm(q.trim())) ? q.trim() : null
  const options: { title: string; fresh: boolean }[] = [...found.map((p) => ({ title: p.title, fresh: false })), ...(fresh ? [{ title: fresh, fresh: true }] : [])]

  const range = { from: at.from, to: at.to }
  const linkPage = (title: string, isNew: boolean) => {
    if (isNew) onCreate?.(title)
    const label = selected && norm(selected) !== norm(title) ? selected : null
    editor
      .chain()
      .focus()
      .insertContentAt(range, [{ type: 'wikiLink', attrs: { page: title, label } }, ...(at.from === at.to ? [{ type: 'text', text: ' ' }] : [])])
      .run()
    onClose()
  }
  const linkUrl = () => {
    const raw = url.trim()
    if (!raw) return
    const full = raw.startsWith('/') || /^[a-z]+:/i.test(raw) ? normalizeLink(raw) : `https://${raw}`
    const label = text.trim() || selected || full
    editor
      .chain()
      .focus()
      .insertContentAt(range, { type: 'text', text: label, marks: [{ type: 'link', attrs: { href: full } }] })
      .run()
    onClose()
  }
  const unlink = () => {
    editor.chain().focus().setTextSelection(range).extendMarkRange('link').unsetLink().run()
    onClose()
  }

  return (
    <Pop x={at.x} y={at.y} wide>
      <div ref={ref} className="kb-linkpop">
        <Tabs className="kb-linkpop-tabs" label="Куда ссылка" value={tab} options={LINK_TABS} onChange={setTab} />

        {tab === 'page' ? (
          <>
            <TextField
              size="sm"
              className="kb-linkpop-input"
              value={q}
              autoFocus
              placeholder="Найти или создать статью"
              onChange={(e) => (setQ(e.target.value), setActive(0))}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, options.length - 1))
                else if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0))
                else if (e.key === 'Enter' && options[active]) linkPage(options[active].title, options[active].fresh)
                else if (e.key === 'Escape') onClose()
                else return
                e.preventDefault()
              }}
            />
            <ul role="listbox">
              {options.map((o, i) => (
                <li key={`${o.title}-${o.fresh}`}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    className={`kb-live-item${i === active ? ' is-on' : ''}`}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => linkPage(o.title, o.fresh)}
                  >
                    {o.fresh ? <Plus aria-hidden="true" /> : <FileText aria-hidden="true" />}
                    {o.fresh ? `Создать «${o.title}»` : o.title}
                  </button>
                </li>
              ))}
              {!options.length && <li className="kb-linkpop-none">Статей пока нет — введите название</li>}
            </ul>
          </>
        ) : (
          <form
            className="kb-linkpop-url"
            onSubmit={(e) => {
              e.preventDefault()
              linkUrl()
            }}
          >
            <TextField
              size="sm"
              className="kb-linkpop-input"
              value={url}
              autoFocus
              placeholder="https://…"
              aria-label="Адрес"
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && onClose()}
            />
            {!selected && (
              <TextField
                size="sm"
                className="kb-linkpop-input"
                value={text}
                placeholder="Текст ссылки"
                aria-label="Текст ссылки"
                onChange={(e) => setText(e.target.value)}
              />
            )}
            <div className="kb-linkpop-acts">
              {href && (
                <Button variant="quiet" icon={<Link2Off aria-hidden="true" />} onClick={unlink}>
                  Убрать
                </Button>
              )}
              <Button type="submit" variant="primary" size="sm" disabled={!url.trim()}>
                Вставить
              </Button>
            </div>
          </form>
        )}
      </div>
    </Pop>
  )
}
