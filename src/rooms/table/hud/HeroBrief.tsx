/** Короткий лист напарника: портрет, характеристики, главное для боя */
import { CloseButton } from '../../../ui/kit'

export interface Brief {
  name: string
  line: string
  art: string | null
  hp: number
  max: number
  stats: [string, number][]
  rows: [string, string][]
}

const mod = (v: number) => {
  const m = Math.floor((v - 10) / 2)
  return m < 0 ? `−${-m}` : `+${m}`
}

export function HeroBrief({ hero, onClose }: { hero: Brief; onClose: () => void }) {
  return (
    <aside className="bh-brief" aria-label={hero.name}>
      <div className="bh-brief-art">{hero.art ? <img src={hero.art} alt="" draggable={false} /> : <b>{hero.name.charAt(0)}</b>}</div>
      <CloseButton size="sm" className="bh-brief-x" onClick={onClose} />
      <h2>{hero.name}</h2>
      <p>{hero.line}</p>
      <span className="bh-hp">
        <i style={{ width: `${(hero.hp / hero.max) * 100}%` }} />
        <b>
          {hero.hp}/{hero.max}
        </b>
      </span>
      <ul className="bh-brief-stats">
        {hero.stats.map(([k, v]) => (
          <li key={k}>
            <i>{k}</i>
            <b>{mod(v)}</b>
            <span>{v}</span>
          </li>
        ))}
      </ul>
      <dl>
        {hero.rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </aside>
  )
}
