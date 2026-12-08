/** «Недавно открытое» на главной: ненавязчивая строка чипов с последними записями */
import { Link } from 'react-router-dom'
import { History } from 'lucide-react'
import { recentMeta } from './meta'
import { clearRecent, useRecent } from './store'

export function RecentStrip() {
  const recent = useRecent().filter((r) => recentMeta(r).href)
  if (!recent.length) return null
  return (
    <section className="recent-strip" aria-label="Недавно открытое">
      <h2 className="recent-strip-title">
        <History aria-hidden="true" /> Недавно открытое
      </h2>
      <ul className="recent-strip-list">
        {recent.map((r) => {
          const { href, icon: Icon, label } = recentMeta(r)
          return (
            <li key={`${r.kind}:${r.ref_id}`}>
              <Link to={href!} className="recent-chip" title={[label, r.subtitle].filter(Boolean).join(' · ')}>
                <Icon aria-hidden="true" />
                <span>{r.title}</span>
              </Link>
            </li>
          )
        })}
      </ul>
      <button type="button" className="recent-clear" onClick={clearRecent}>
        Очистить
      </button>
    </section>
  )
}
