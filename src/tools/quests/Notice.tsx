/** Листок объявления на доске квестов: булавка, наклон и бумага — от зерна задания. */
import type { CSSProperties } from 'react'
import type { QuestNotice } from '../../api/quests'

const PINS = ['pin', 'nail', 'two', 'pin', 'tack'] as const

/** Наклон листка — от зерна: на той же доске листки висят так же */
const tilt = (seed: number) => (((seed % 7) - 3) * 0.6).toFixed(2)

const vtName = (id: string) => `qb-note-${id.replace(/[^a-z0-9-]/gi, '')}`

/** Листок объявления: что видят игроки */
export function Notice({ n }: { n: Pick<QuestNotice, 'id' | 'seed' | 'title' | 'body' | 'goal' | 'reward' | 'deadline' | 'client' | 'paper'> }) {
  const paper = n.paper ?? 'parchment'
  // крепление и пятна — от зерна: тот же листок висит так же
  const pin = PINS[n.seed % PINS.length]
  const style = {
    '--tilt': `${tilt(n.seed)}deg`,
    '--stain-x': `${15 + (n.seed % 61)}%`,
    '--stain-y': `${20 + ((n.seed >> 3) % 55)}%`,
    viewTransitionName: vtName(n.id),
  } as CSSProperties
  return (
    <div className="qb-note-shadow">
      <article className={`qb-note is-${paper} pin-${pin}`} style={style}>
        <span className="qb-pin" aria-hidden="true" />
        {(pin === 'two' || paper === 'decree') && <span className="qb-pin is-second" aria-hidden="true" />}
        {paper === 'wanted' && <p className="qb-note-kicker">Награда</p>}
        <h2 className="qb-note-title">{n.title}</h2>
        <p className="qb-note-body">{n.body}</p>
        <dl className="qb-note-terms">
          <div>
            <dt>Задача</dt>
            <dd>{n.goal}</dd>
          </div>
          <div>
            <dt>Награда</dt>
            <dd>{n.reward.text}</dd>
          </div>
          <div>
            <dt>Срок</dt>
            <dd>{n.deadline}</dd>
          </div>
        </dl>
        {n.client && (
          <p className="qb-note-sign">
            {n.client.name}, {n.client.title}
          </p>
        )}
        {(paper === 'letter' || paper === 'decree') && n.client && (
          <span className={paper === 'letter' ? 'qb-seal' : 'qb-stamp'} aria-hidden="true">
            {n.client.name.slice(0, 1)}
          </span>
        )}
      </article>
    </div>
  )
}

/* ---------- квест ---------- */
