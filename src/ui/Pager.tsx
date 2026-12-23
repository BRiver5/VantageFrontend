/** Листалка: стрелки, номера страниц и, когда их много, поле «лист N из M». Страницы с нуля. */
import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

import { clampInt } from '../lib/math'
import { pageList } from '../lib/pageList'
import { Button, IconButton, TextField } from './kit'

export function Pager({
  page,
  pages,
  onPage,
  nameOf,
  className,
}: {
  page: number
  pages: number
  onPage: (page: number) => void
  /** своё имя страницы вместо номера («Перевод») */
  nameOf?: (page: number) => string | undefined
  className?: string
}) {
  const [text, setText] = useState(String(page + 1))
  useEffect(() => setText(String(page + 1)), [page])

  const jump = () => {
    const n = clampInt(Number(text) || page + 1, 1, pages)
    setText(String(n))
    if (n - 1 !== page) onPage(n - 1)
  }

  return (
    <nav className={`pager${className ? ` ${className}` : ''}`} aria-label="Страницы">
      <div className="pager-row">
        <IconButton shape="hex" disabled={page === 0} onClick={() => onPage(page - 1)} label="Назад">
          <ChevronLeft aria-hidden="true" />
        </IconButton>
        <div className="pager-nums">
          {pageList(page, pages).map((p, i) =>
            p === null ? (
              <span key={`gap-${i}`} className="pager-gap" aria-hidden="true">
                …
              </span>
            ) : (
              <Button
                key={p}
                variant="flat"
                className={`pager-num${p === page ? ' is-on' : ''}`}
                aria-current={p === page ? 'page' : undefined}
                aria-label={nameOf?.(p) ?? `Лист ${p + 1}`}
                onClick={() => p !== page && onPage(p)}
              >
                {nameOf?.(p) ?? p + 1}
              </Button>
            ),
          )}
        </div>
        <IconButton shape="hex" disabled={page >= pages - 1} onClick={() => onPage(page + 1)} label="Вперёд">
          <ChevronRight aria-hidden="true" />
        </IconButton>
      </div>
      {pages > 7 && (
        <form
          className="pager-label"
          onSubmit={(e) => {
            e.preventDefault()
            jump()
          }}
        >
          лист
          <TextField
            size="sm"
            look="plain"
            className="pager-field"
            value={text}
            onChange={(e) => setText(e.target.value.replace(/\D/g, ''))}
            onFocus={(e) => e.target.select()}
            onBlur={jump}
            inputMode="numeric"
            enterKeyHint="go"
            aria-label={`Номер листа, всего ${pages}`}
          />
          из {pages}
        </form>
      )}
    </nav>
  )
}
