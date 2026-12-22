/** Звёзды оценки (показ и выбор) и компактная отметка для карточек каталога */
import { useState } from 'react'
import { Star } from 'lucide-react'
import { countLabel } from '../lib/plural'

/** Звёзды: только показ или выбор (наведение подсвечивает) */
export function Stars({
  value,
  onPick,
  size = 'md',
  label,
}: {
  value: number | null
  onPick?: (v: number) => void
  size?: 'sm' | 'md' | 'lg'
  label?: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const shown = hover ?? value ?? 0
  return (
    <span
      className={`rv-stars is-${size}${onPick ? ' is-pick' : ''}`}
      role={onPick ? 'radiogroup' : 'img'}
      aria-label={label ?? (value ? `${value} из 5` : 'без оценки')}
      onPointerLeave={() => setHover(null)}
    >
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, shown - (i - 1)))
        const star = (
          <span className="rv-star" style={{ '--fill': `${fill * 100}%` } as React.CSSProperties}>
            <Star aria-hidden="true" className="rv-star-bg" />
            <Star aria-hidden="true" className="rv-star-fg" />
          </span>
        )
        return onPick ? (
          <button
            key={i}
            type="button"
            className="rv-star-btn"
            role="radio"
            aria-checked={value === i}
            aria-label={`${i} из 5`}
            onPointerEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            onClick={() => onPick(i)}
          >
            {star}
          </button>
        ) : (
          <span key={i}>{star}</span>
        )
      })}
    </span>
  )
}

/** Компактная отметка для карточек каталога: ★ 4.3 · 12 */
export function RatingMark({ rating }: { rating?: { average: number | null; count: number } | null }) {
  if (!rating?.count || rating.average == null) return null
  return (
    <span className="rv-mark" title={`Средняя оценка ${rating.average.toFixed(1)} из 5 · ${countLabel(rating.count, ['оценка', 'оценки', 'оценок'])}`}>
      <Star aria-hidden="true" />
      {rating.average.toFixed(1)}
      <i>{rating.count}</i>
    </span>
  )
}
