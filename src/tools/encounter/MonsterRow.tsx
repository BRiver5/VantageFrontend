/** Сложность боя: строка противника. */
import { Link } from 'react-router-dom'
import { ExternalLink, Minus, Plus, Skull, X } from 'lucide-react'

import { formatCR, imageVariant, realImage, splitTitle } from '../../api'
import { Img } from '../../media'
import { formatXp, xpForCr } from '../../rooms/gm/encounter'
import { statblockHref } from '../trackerBridge'
import { MAX_COUNT, type MonsterEntry } from './model'

/* ---------- противник ---------- */

export function MonsterRow({ entry, setCount }: { entry: MonsterEntry; setCount: (n: number) => void }) {
  const c = entry.creature
  const { ru, en } = splitTitle(c.name)
  const img = realImage(c.image_gallery) ?? realImage(c.image_url)
  const xp = xpForCr(c.challenge_rating)
  const own = c.id.startsWith('hb:')
  return (
    <li className="en-row en-mon">
      <span className="it-avatar" aria-hidden="true">
        {img ? <Img src={imageVariant(img, 'low')} alt="" loading="lazy" /> : <Skull />}
      </span>
      <div className="en-row-who">
        <b title={en || undefined}>{ru}</b>
        <span className="it-meta">
          <span>ПО {formatCR(c.challenge_rating)}</span>
          <span>{formatXp(xp)} опыта</span>
          {own && <i className="it-own">своё</i>}
          <Link to={statblockHref(c.id)} target="_blank" rel="noopener" className="it-link" title="Статблок в новой вкладке" aria-label="Статблок">
            <ExternalLink aria-hidden="true" />
          </Link>
        </span>
      </div>
      <span className="it-stepper" role="group" aria-label={`Количество: ${ru}`}>
        <button type="button" onClick={() => setCount(entry.count - 1)} aria-label="Меньше">
          <Minus aria-hidden="true" />
        </button>
        <b>×{entry.count}</b>
        <button type="button" onClick={() => setCount(entry.count + 1)} disabled={entry.count >= MAX_COUNT} aria-label="Больше">
          <Plus aria-hidden="true" />
        </button>
      </span>
      <span className="en-mon-xp">{formatXp(xp * entry.count)}</span>
      <button type="button" className="en-row-x" onClick={() => setCount(0)} title="Убрать" aria-label={`Убрать ${ru}`}>
        <X aria-hidden="true" />
      </button>
    </li>
  )
}
