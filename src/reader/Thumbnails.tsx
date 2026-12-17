/**
 * Читалка PDF: миниатюры всех страниц, картинки рисуются только для видимых.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { useAsync } from '../hooks/useAsync'

const THUMB_W = 132
const CONCURRENCY = 2

/**
 * Все страницы книги списком. Заглушки нужного размера рисуются сразу, картинки страниц —
 * только для видимых миниатюр (по 2 за раз), готовые хранятся до закрытия книги.
 */
export function Thumbnails({
  doc,
  current,
  spread,
  onPick,
}: {
  doc: PDFDocumentProxy
  current: number
  spread: boolean
  onPick: (page: number) => void
}) {
  const listRef = useRef<HTMLDivElement>(null)
  const [ratio, setRatio] = useState(1.414)
  const [images, setImages] = useState<Map<number, string>>(new Map())
  const queue = useRef<number[]>([])
  const busy = useRef(0)
  const done = useRef(new Set<number>())

  useAsync(
    [doc],
    () => doc.getPage(1),
    (p) => {
      const v = p.getViewport({ scale: 1 })
      setRatio(v.height / v.width)
    },
  )

  // ряды: в развороте обложка одна, дальше пары 2–3, 4–5…
  const rows = useMemo(() => {
    const n = doc.numPages
    if (!spread) return Array.from({ length: n }, (_, i) => [i + 1])
    const out: number[][] = [[1]]
    for (let p = 2; p <= n; p += 2) out.push(p + 1 <= n ? [p, p + 1] : [p])
    return out
  }, [doc, spread])

  useEffect(() => {
    let alive = true
    const pump = () => {
      while (alive && busy.current < CONCURRENCY && queue.current.length) {
        const n = queue.current.shift()!
        if (done.current.has(n)) continue
        done.current.add(n)
        busy.current++
        void (async () => {
          try {
            const page = await doc.getPage(n)
            const base = page.getViewport({ scale: 1 })
            const viewport = page.getViewport({ scale: (THUMB_W * 2) / base.width })
            const canvas = document.createElement('canvas')
            canvas.width = Math.round(viewport.width)
            canvas.height = Math.round(viewport.height)
            await page.render({ canvas, viewport }).promise
            const url = canvas.toDataURL('image/jpeg', 0.75)
            if (alive) setImages((m) => new Map(m).set(n, url))
          } catch {
            done.current.delete(n)
          } finally {
            busy.current--
            pump()
          }
        })()
      }
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const n = Number((e.target as HTMLElement).dataset.page)
          if (!done.current.has(n) && !queue.current.includes(n)) queue.current.unshift(n)
        }
        pump()
      },
      { root: listRef.current, rootMargin: '400px 0px' },
    )
    listRef.current?.querySelectorAll<HTMLElement>('[data-page]').forEach((el) => io.observe(el))
    return () => {
      alive = false
      io.disconnect()
      queue.current = []
    }
  }, [doc, rows])

  // текущая страница всегда видна в списке
  useEffect(() => {
    listRef.current?.querySelector(`[data-page="${current}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [current])

  return (
    <div ref={listRef} className={`reader-thumbs${spread ? ' is-spread' : ''}`}>
      {rows.map((row) => (
        <div key={row[0]} className="reader-thumb-row">
          {row.map((n) => {
            const src = images.get(n)
            return (
              <button
                key={n}
                type="button"
                data-page={n}
                className={`reader-thumb${n === current ? ' is-current' : ''}`}
                onClick={() => onPick(n)}
                aria-label={`Страница ${n}`}
                aria-current={n === current ? 'page' : undefined}
              >
                <span className="reader-thumb-img" style={{ aspectRatio: `1 / ${ratio}` }}>
                  {src && <img src={src} alt="" draggable={false} />}
                </span>
                <span className="reader-thumb-num">{n}</span>
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
