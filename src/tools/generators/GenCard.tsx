/** Генераторы: карточка генератора в каталоге. */
import { useMemo } from 'react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronRight, Copy, Dices, Loader2, Star } from 'lucide-react'

import { useCopy } from '../../hooks/useCopy'
import type { Fav } from './state'
import { HUB } from './tree'
import { SAMPLE_COUNT, splitDescription, useSamples } from './samples'

/** Карточка генератора: название, подсказка в строку и примеры — их можно перебросить и скопировать прямо здесь */
export function GenCard({
  id,
  title,
  description,
  kicker,
  variants,
  fav,
  rollTick = 0,
  samples = true,
}: {
  id: string
  title: string
  description: string
  kicker?: string
  variants?: number
  fav: Fav
  rollTick?: number
  samples?: boolean
}) {
  const on = fav.isFav(id)
  const { examples } = useMemo(() => splitDescription(description), [description])
  const s = useSamples(id, examples, rollTick, samples)
  const { copied, copy } = useCopy()
  const to = `${HUB}/${id}`
  return (
    <article ref={s.ref} className={`gen-tile${s.busy ? ' is-busy' : ''}`}>
      <header className="gen-tile-head">
        <Link to={to} className="gen-tile-link">
          {kicker && <small className="gen-tile-kicker">{kicker}</small>}
          <b>
            {title}
            {!!variants && <small title="Вариантов">{variants}</small>}
          </b>
        </Link>
        <button
          type="button"
          className={`gen-tile-fav${on ? ' is-on' : ''}`}
          aria-pressed={on}
          onClick={() => fav.toggle(id, title)}
          title={on ? 'Убрать из избранного' : 'В избранное'}
          aria-label={on ? `Убрать «${title}» из избранного` : `«${title}» в избранное`}
        >
          <Star aria-hidden="true" />
        </button>
      </header>
      {!samples && <p className="gen-tile-hint is-full">{description}</p>}
      {samples && (
        <ul className="gen-samples" aria-label={`Примеры: ${title}`} aria-live="polite" key={s.batch}>
          {s.list ? (
            s.list.map((n, i) => (
              <li key={n} style={{ '--i': i } as CSSProperties}>
                <button type="button" className={`gen-sample${copied === n ? ' is-copied' : ''}`} onClick={() => copy(n, n)} title="Скопировать">
                  <span>{n}</span>
                  {copied === n ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                </button>
              </li>
            ))
          ) : s.failed ? (
            <li className="gen-sample-none">Примеры не загрузились</li>
          ) : (
            Array.from({ length: SAMPLE_COUNT }, (_, i) => <li key={i} className="gen-sample-ghost" aria-hidden="true" />)
          )}
        </ul>
      )}
      <footer className="gen-tile-foot">
        {samples ? (
          <button type="button" className="gen-tile-roll" onClick={s.roll} disabled={s.busy} title="Другие примеры">
            {s.busy ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />}
            {s.live ? 'Ещё' : 'Бросить'}
          </button>
        ) : (
          <span />
        )}
        <Link to={to} className="gen-tile-open" tabIndex={-1}>
          Открыть <ChevronRight aria-hidden="true" />
        </Link>
      </footer>
    </article>
  )
}
