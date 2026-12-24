/**
 * Детектив в досье: подозреваемые (примета, что говорят и где были на самом деле), три вывода —
 * кто, как и почему — с уликами по сценам, ложные следы с разгадкой и ночь преступления по часам.
 */
import type { Clue, Investigation as Inv, Quest } from '../../api/quests'

const KIND_CLASS: Record<string, string> = {
  physical: 'is-physical',
  document: 'is-document',
  testimony: 'is-testimony',
  puzzle: 'is-puzzle',
  herring: 'is-herring',
}

/** Выводы детектива пишутся со строчной, имена — как есть */
const CONCLUSION = new Set(['Кто', 'Как', 'Почему'])

export function ClueList({ clues, onScene, sceneTitle }: { clues: Clue[]; onScene?: (id: string) => void; sceneTitle?: (id: string) => string }) {
  return (
    <ul className="qb-clues">
      {clues.map((c, i) => (
        <li key={i} className={KIND_CLASS[c.kind] ?? ''}>
          <small>
            {c.kind_label}
            {c.points && c.kind !== 'herring' ? ` → ${CONCLUSION.has(c.points) ? c.points.toLowerCase() : c.points}` : ''}
            {c.kind === 'herring' && c.points ? ` на ${c.points}` : ''}
            {c.check ? ` · ${c.check}` : ''}
          </small>
          <span>{c.text}</span>
          {onScene && c.scene && sceneTitle && (
            <button type="button" onClick={() => onScene(c.scene!)}>
              {sceneTitle(c.scene)}
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}

export function InvestigationSection({ quest, inv, onScene }: { quest: Quest; inv: Inv; onScene: (id: string) => void }) {
  const sceneTitle = (id: string) => quest.timeline.scenes.find((s) => s.id === id)?.title ?? id
  return (
    <section className="qb-section qb-inv">
      <h2 className="qb-h">Расследование</h2>
      <dl className="qb-inv-answer">
        <div>
          <dt>Виновный</dt>
          <dd>{inv.culprit_name}</dd>
        </div>
        <div>
          <dt>Как</dt>
          <dd>
            {inv.method.label}, {inv.room_in}
          </dd>
        </div>
        <div>
          <dt>Почему</dt>
          <dd>{inv.motive.text}</dd>
        </div>
      </dl>

      <div className="qb-table-wrap">
        <table className="qb-table qb-suspects">
          <thead>
            <tr>
              <th scope="col">Подозреваемый</th>
              <th scope="col">Примета</th>
              <th scope="col">Говорит</th>
              <th scope="col">На самом деле</th>
              <th scope="col">Почему лжёт</th>
            </tr>
          </thead>
          <tbody>
            {inv.suspects.map((s) => (
              <tr key={s.key} className={s.culprit ? 'is-culprit' : ''}>
                <th scope="row">
                  <b>{s.name}</b>
                  <span>{s.title}</span>
                </th>
                <td>{s.mark}</td>
                <td>{s.claim}</td>
                <td className={s.lies ? 'is-lie' : ''}>{s.true_room}</td>
                <td>{s.culprit ? 'Убийца' : s.secret ? `${s.secret}. ${s.truth}` : 'Не лжёт'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="qb-inv-cols">
        {inv.conclusions.map((c) => (
          <div key={c.label} className="qb-inv-col">
            <h3>
              {c.label}? <b>{c.answer}</b>
            </h3>
            <ClueList clues={c.clues} onScene={onScene} sceneTitle={sceneTitle} />
          </div>
        ))}
      </div>

      {inv.herrings.length > 0 && (
        <div className="qb-inv-block">
          <h3>Ложные следы</h3>
          <ul className="qb-herrings">
            {inv.herrings.map((h, i) => (
              <li key={i}>
                <span>
                  <b>{h.name}.</b> {h.text}
                </span>
                <span className="qb-herring-truth">{h.truth}</span>
                {h.scene && (
                  <button type="button" onClick={() => onScene(h.scene!)}>
                    {sceneTitle(h.scene)}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="qb-inv-block">
        <h3>Ночь преступления</h3>
        <ol className="qb-night">
          {inv.night.map((n, i) => (
            <li key={i}>
              <b>{n.time}</b>
              <span>{n.text}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
