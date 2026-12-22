/**
 * Читалка PDF: оглавление книги с подсветкой текущего раздела.
 */
import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'

export type OutlineNode = { title: string; dest: unknown; items: OutlineNode[] }
type Resolved = { node: OutlineNode; page: number | null; depth: number; key: string }

async function pageOf(doc: PDFDocumentProxy, dest: unknown): Promise<number | null> {
  try {
    const explicit = typeof dest === 'string' ? await doc.getDestination(dest) : (dest as unknown[] | null)
    const ref = explicit?.[0]
    if (ref == null) return null
    if (typeof ref === 'number') return ref + 1
    return (await doc.getPageIndex(ref as Parameters<PDFDocumentProxy['getPageIndex']>[0])) + 1
  } catch {
    return null
  }
}

function flatten(items: OutlineNode[], depth = 0, prefix = ''): Omit<Resolved, 'page'>[] {
  return items.flatMap((node, i) => {
    const key = `${prefix}${i}`
    return [{ node, depth, key }, ...flatten(node.items ?? [], depth + 1, `${key}.`)]
  })
}

/** Оглавление книги; раздел, в котором вы сейчас, подсвечен. */
export function Outline({
  doc,
  items,
  current,
  onPick,
}: {
  doc: PDFDocumentProxy
  items: OutlineNode[]
  current: number
  onPick: (dest: unknown) => void
}) {
  const [rows, setRows] = useState<Resolved[]>(() => flatten(items).map((r) => ({ ...r, page: null })))

  useEffect(() => {
    let alive = true
    const flat = flatten(items)
    Promise.all(flat.map(async (r) => ({ ...r, page: await pageOf(doc, r.node.dest) }))).then((res) => alive && setRows(res))
    return () => {
      alive = false
    }
  }, [doc, items])

  // текущий раздел — начавшийся ближе всего перед текущей страницей (разделы в PDF не всегда по порядку)
  let active: string | null = null
  let best = 0
  for (const r of rows) {
    if (r.page != null && r.page <= current && r.page >= best) {
      best = r.page
      active = r.key
    }
  }

  const listRef = useRef<HTMLUListElement>(null)
  useEffect(() => {
    listRef.current?.querySelector('.is-current')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  return (
    <ul ref={listRef} className="reader-toc">
      {rows.map((r) => (
        <li key={r.key} style={{ paddingLeft: r.depth * 14 }}>
          <button
            type="button"
            className={`reader-toc-row${r.depth === 0 ? ' is-top' : ''}${r.key === active ? ' is-current' : ''}`}
            onClick={() => onPick(r.node.dest)}
          >
            <span>{r.node.title}</span>
            {r.page != null && <span className="reader-toc-page">{r.page}</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}
