/** Авторы библиотеки сотами: клик — поиск по автору, наведение — подпись под ульем */
import { useState, type CSSProperties } from 'react'
import { countLabel } from '../lib/plural'

export type HiveAuthor = { name: string; n: number; photo?: { photo: string; pos?: string; zoom?: number } }

/** Авторы сотами: ряды по 3 и 2 портрета внахлёст, имя — в подписи под ульем. */
export function AuthorHive({ authors, active, onPick }: { authors: HiveAuthor[]; active: string; onPick: (name: string) => void }) {
  const [hover, setHover] = useState<HiveAuthor | null>(null)
  const rows: HiveAuthor[][] = []
  for (let i = 0, wide = true; i < authors.length; wide = !wide) {
    rows.push(authors.slice(i, i + (wide ? 3 : 2)))
    i += wide ? 3 : 2
  }
  const shown = hover ?? authors.find((a) => a.name === active) ?? null
  return (
    <div className="lh-hive" onMouseLeave={() => setHover(null)}>
      {rows.map((row, ri) => (
        <div className="lh-hive-row" key={ri}>
          {row.map((a) => (
            <button
              key={a.name}
              type="button"
              className={`lh-hex${a.name === active ? ' is-on' : ''}`}
              onClick={() => onPick(a.name === active ? '' : a.name)}
              onMouseEnter={() => setHover(a)}
              onFocus={() => setHover(a)}
              onBlur={() => setHover(null)}
              aria-label={`${a.name}: ${countLabel(a.n, ['книга', 'книги', 'книг'])}`}
            >
              <span className="lh-hex-in">
                {a.photo ? (
                  <img
                    src={a.photo.photo}
                    alt=""
                    loading="lazy"
                    style={{ objectPosition: a.photo.pos ?? '50% 30%', transformOrigin: a.photo.pos ?? '50% 30%', '--z': a.photo.zoom ?? 1 } as CSSProperties}
                  />
                ) : (
                  <span className="lh-hex-initials">{initials(a.name)}</span>
                )}
              </span>
            </button>
          ))}
        </div>
      ))}
      <p className="lh-hive-caption" aria-hidden="true">
        {shown && (
          <>
            <span>{shown.name}</span>
            <small>{countLabel(shown.n, ['книга', 'книги', 'книг'])}</small>
          </>
        )}
      </p>
    </div>
  )
}

const initials = (name: string) => {
  const words = name.split(/\s+/).filter(Boolean)
  return words.length > 1 ? words[0][0] + words[words.length - 1][0] : name.slice(0, 2)
}
