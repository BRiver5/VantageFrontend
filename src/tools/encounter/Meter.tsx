/** Сложность боя: шкала сложности. */
import type { CSSProperties } from 'react'

import { Corners } from '../../ornaments'
import { formatXp } from '../../rooms/gm/encounter'
import type { EncounterMeter } from '../encounterRules'
import { pct } from './model'

/* ---------- шкала сложности ---------- */

export function Meter({ meter: m }: { meter: EncounterMeter }) {
  const max = m.scaleMax
  const pctShare = m.dayShare != null ? Math.round(m.dayShare * 100) : null
  return (
    <section className={`en-meter vt-panel en-tone-${m.tone}`} aria-label="Сложность боя">
      <Corners size={18} gold />
      <div className="en-verdict">
        <span className="en-verdict-label" aria-live="polite">
          {m.partySize ? m.label : 'Нет героев'}
        </span>
        <span className="en-verdict-xp">
          <b>{formatXp(m.xp)}</b> опыта{m.edition === '2014' && m.multiplier ? ' с множителем' : ''}
        </span>
      </div>

      <div className="en-scale" role="img" aria-label={`${formatXp(m.xp)} опыта; пороги: ${m.ticks.map((t) => `${t.label} ${formatXp(t.xp)}`).join(', ')}`}>
        <span className="en-track">
          {m.segments.map((s, i) =>
            m.partySize > 0 && (s.to ?? max) > s.from ? (
              <span
                key={i}
                className={`en-seg en-tone-${s.tone}`}
                style={{ left: pct(s.from, max), width: pct((s.to ?? max) - s.from, max) }}
                title={s.label}
              />
            ) : null,
          )}
        </span>
        {m.partySize > 0 && m.ticks.map((t) => <span key={t.key} className="en-tick" style={{ left: pct(t.xp, max) }} />)}
        <span className="en-marker" style={{ '--x': pct(m.xp, max) } as CSSProperties} />
      </div>

      <ul className="en-legend">
        {m.ticks.map((t, i) => (
          <li key={t.key} className={`en-tone-${i + 1}${m.partySize && i < m.reached ? ' is-reached' : ''}`}>
            <i aria-hidden="true" />
            {t.label}{' '}
            <b>
              {m.edition === '2014' ? '≥' : '≤'} {formatXp(t.xp)}
            </b>
          </li>
        ))}
      </ul>

      <dl className="en-stats">
        <div>
          <dt>Опыт героям</dt>
          <dd>
            {formatXp(m.baseXp)}
            {m.partySize > 0 && m.baseXp > 0 && <small> · по {formatXp(Math.floor(m.baseXp / m.partySize))} на героя</small>}
          </dd>
        </div>
        {m.edition === '2014' && (
          <>
            <div>
              <dt>Множитель</dt>
              <dd>
                ×{(m.multiplier ?? 0).toLocaleString('ru-RU')}
                <small>
                  {' '}
                  · противников {m.monsters}, героев {m.partySize}
                </small>
              </dd>
            </div>
            <div>
              <dt>С множителем</dt>
              <dd>{formatXp(m.xp)}</dd>
            </div>
            {m.dayBudget ? (
              <div>
                <dt>Дневной бюджет</dt>
                <dd>
                  {pctShare}% <small>из {formatXp(m.dayBudget)}</small>
                </dd>
              </div>
            ) : null}
          </>
        )}
      </dl>
    </section>
  )
}
