/** Раздел статьи о сложности боя: якорь, номер и заголовок */
import type { ReactNode } from 'react'

export function Section({ id, n, title, children }: { id: string; n: number; title: string; children: ReactNode }) {
  return (
    <section id={id} className="gd-section">
      <h2>
        <span className="gd-num" aria-hidden="true">
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  )
}

/* ---------- 1. два расчёта ---------- */
