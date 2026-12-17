/** Детали бумажного листа: подписанное поле, кружок владения, число в рамке, блок с заголовком, кружки для отметок. */
import type { ReactNode } from 'react'
import { E } from './Editable'

/** Подписанное поле: значение над линией, подпись под ней — как на бумажном листе */
export function Field({ k, label, value, wide }: { k: string; label: string; value: string; wide?: boolean }) {
  return (
    <div className={`ps-field${wide ? ' is-wide' : ''}`}>
      <E k={k} text={value} className="ps-field-value" />
      <span className="ps-field-label">{label}</span>
    </div>
  )
}

/** Кружок владения: пустой, закрашенный, двойной (компетентность) */
export function Dot({ level }: { level: 0 | 1 | 2 }) {
  return <span className={`ps-dot is-${level}`} aria-label={level === 2 ? 'компетентность' : level === 1 ? 'владение' : undefined} />
}

/** Число в рамке с подписью: КД, инициатива, скорость */
export function Stat({ k, label, value }: { k: string; label: string; value: string }) {
  return (
    <div className="ps-stat">
      <b>
        <E k={k} text={value} />
      </b>
      <span>{label}</span>
    </div>
  )
}

export function Box({ title, children, className = '', lined }: { title: string; children: ReactNode; className?: string; lined?: boolean }) {
  return (
    <section className={`ps-box ${className}`}>
      <h3 className="ps-box-title">{title}</h3>
      {children}
      {/* свободное место внизу растянутого блока — линии для записи от руки */}
      {lined && <div className="ps-fill" aria-hidden="true" />}
    </section>
  )
}

/** Пустые кружки для отметок: ячейки, спасброски от смерти */
export const Circles = ({ n, filled = 0 }: { n: number; filled?: number }) => (
  <span className="ps-circles" aria-label={`${n}`}>
    {Array.from({ length: n }, (_, i) => (
      <span key={i} className={`ps-circle${i < filled ? ' is-on' : ''}`} />
    ))}
  </span>
)
