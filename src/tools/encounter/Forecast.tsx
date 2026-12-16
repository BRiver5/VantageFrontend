/** Сложность боя: блок прогноза боя. */
import { Link } from 'react-router-dom'
import { Dices } from 'lucide-react'

import { Corners } from '../../ornaments'
import type { SimResult, Spend } from '../combatSim'
import { chance, one, percent, riskLabel, type ForecastData } from './forecastData'

export function Forecast({ f, spend, setSpend }: { f: ForecastData; spend: Spend; setSpend: (s: Spend) => void }) {
  const r = f.result
  return (
    <section className={`en-forecast vt-panel en-tone-${f.verdict.tone}`} aria-label="Прогноз боя">
      <Corners size={18} gold />
      <header className="en-fc-head">
        <h2 className="en-side-title">
          <Dices aria-hidden="true" /> Прогноз боя
        </h2>
        <span className="it-seg" role="radiogroup" aria-label="Ресурсы героев">
          <button
            type="button"
            role="radio"
            aria-checked={spend === 'half'}
            className={spend === 'half' ? 'is-on' : ''}
            onClick={() => setSpend('half')}
            title="Половина ячеек, кары и ци — бой не последний за день"
          >
            Экономно
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={spend === 'all'}
            className={spend === 'all' ? 'is-on' : ''}
            onClick={() => setSpend('all')}
            title="Все ячейки, кара и ци — на этот бой"
          >
            Всё на бой
          </button>
        </span>
        <span className="en-verdict-label" aria-live="polite">
          {f.verdict.label}
        </span>
      </header>

      <FcOdds r={r} />

      <dl className="en-stats">
        <div>
          <dt>Урон партии</dt>
          <dd>
            {one(r.partyDpr)} <small>за раунд по КД {one(f.enemyAc)}</small>
          </dd>
        </div>
        <div>
          <dt>Урон противников</dt>
          <dd>
            {one(r.enemyDpr)} <small>за раунд</small>
          </dd>
        </div>
        <div>
          <dt>Длится</dt>
          <dd>
            ~{one(r.rounds)} <small>раунда</small>
          </dd>
        </div>
        <div>
          <dt>Падает героев</dt>
          <dd>
            {one(r.downs)} <small>в среднем</small>
          </dd>
        </div>
      </dl>

      <ul className="en-fc-heroes">
        {f.heroes.map((h) => {
          const risk = riskLabel(h.down)
          return (
            <li key={h.key} className={`en-fc-hero en-tone-${risk.tone}`}>
              <span className="en-fc-who">
                <b>
                  {h.name}
                  {!h.fromSheet && <i className="it-own">без листа</i>}
                </b>
                <small>{h.sub}</small>
                {h.features.length > 0 && (
                  <span className="en-fc-feats">
                    {h.features.map((x) => (
                      <i key={x}>{x}</i>
                    ))}
                  </span>
                )}
              </span>
              <span className="en-fc-num" title="Средний урон за ход в разыгранных боях: оружие, способности и заклинания">
                <small>урон/раунд</small>
                <b>{one(h.dpr)}</b>
              </span>
              <span className="en-fc-num" title="Сколько раундов нужно в одиночку на среднего противника">
                <small>на врага</small>
                <b>{h.toKill ? `${h.toKill} р.` : '—'}</b>
              </span>
              <span className="en-fc-risk" title={`${risk.label[0].toUpperCase()}${risk.label.slice(1)}: падает до 0 хитов в ${percent(h.down)} боёв`}>
                <small>шанс упасть</small>
                <span className="en-fc-meter" role="img" aria-label={`Шанс упасть ${chance(h.down)}`}>
                  <i style={{ width: percent(h.down) }} />
                </span>
                <b>{chance(h.down)}</b>
                <em>
                  {risk.label} · в среднем остаётся {percent(h.hpLeft)} хитов
                </em>
              </span>
            </li>
          )
        })}
      </ul>

      <p className="it-note">
        Разыграно боёв: {r.runs.toLocaleString('ru-RU')}. Броски к20 против КД, криты, герои добивают раненых, противники бьют случайного героя. У героев из
        листа — основные способности классов и урон заклинаниями из ячеек (по площади задевают до трёх врагов). Не учтены лечение, контроль, особые способности
        монстров, тактика и местность — это ориентир, а не приговор.{' '}
        <Link to="/tools/encounter/how" className="en-help-link">
          Подробнее, как это считается
        </Link>
        {f.estimated > 0 && ` Атаки ${f.estimated} из ${f.monsters} противников не прочитались из статблока — взяты средние для их ПО.`}
      </p>
    </section>
  )
}

/** Исходы одной шкалой: победа без потерь, победа с упавшими, затяжной бой, гибель партии */
export function FcOdds({ r }: { r: SimResult }) {
  const parts = [
    { key: 'clean', label: 'Без потерь', value: r.clean },
    { key: 'win', label: 'С упавшими', value: r.win - r.clean },
    { key: 'stall', label: 'Затяжной', value: Math.max(0, 1 - r.win - r.wipe) },
    { key: 'wipe', label: 'Гибель партии', value: r.wipe },
  ]
  return (
    <div className="en-fc-odds">
      <div className="en-fc-win">
        Победа <b>{chance(r.win)}</b>
      </div>
      <span className="en-fc-bar" role="img" aria-label={parts.map((p) => `${p.label} ${chance(p.value)}`).join(', ')}>
        {parts.map((p) =>
          p.value > 0 ? <i key={p.key} className={`is-${p.key}`} style={{ flexGrow: p.value }} title={`${p.label}: ${chance(p.value)}`} /> : null,
        )}
      </span>
      <ul className="en-fc-legend">
        {parts
          .filter((p) => p.key !== 'stall' || p.value >= 0.005)
          .map((p) => (
            <li key={p.key} className={`is-${p.key}`}>
              <i aria-hidden="true" />
              {p.label} <b>{chance(p.value)}</b>
            </li>
          ))}
      </ul>
    </div>
  )
}
