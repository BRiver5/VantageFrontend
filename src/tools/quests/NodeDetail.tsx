/**
 * Шаг хронологии словами: карточка выбранной сцены или финала и все сцены подряд для печати.
 * Одинаково работает для квеста и для акта кампании.
 */
import { MapPin } from 'lucide-react'
import type { Quest, QuestFight, SceneCheck, SceneIf, TimelineEdge } from '../../api/quests'
import { KIND_LABEL } from './Timeline'
import { DifficultyBar, ratingOf, threatOf } from './DossierParts'
import { PuzzleCard, Handout } from './Puzzle'
import { ClueList } from './Investigation'

/** Всё, что нужно графу: у квеста это он сам, у кампании — акт с общими людьми и местами */
export type QuestGraph = Pick<Quest, 'timeline' | 'people' | 'places' | 'fights' | 'edition'>

/** Решения героев: развилка → ответ */
export type Chosen = Record<string, string>

export const needsText = (e: TimelineEdge) => (e.needs?.length ? `раньше решили: ${e.needs.map((n) => n.label).join(', ')}` : 'раньше выбрали нужный путь')

export const checkText = (c: SceneCheck) => (c.dc ? `${c.skill}, Сл ${c.dc}` : c.skill)
const foesText = (f: QuestFight) => f.creatures.map((c) => (c.count > 1 ? `${c.name} ×${c.count}` : c.name)).join(', ')

/** Карточка шага справа от хронологии: что происходит, кто участвует, бой и куда можно пойти дальше */
export function NodeDetail({
  quest,
  id,
  onSelect,
  onPerson,
  chosen,
}: {
  quest: QuestGraph
  id: string
  onSelect: (id: string) => void
  /** показать карточку человека; без него — прокрутить к карточке на этой же странице */
  onPerson?: (key: string) => void
  chosen?: Chosen
}) {
  const scene = quest.timeline.scenes.find((s) => s.id === id)
  const ending = quest.timeline.endings.find((e) => e.id === id)
  const title = (to: string) => quest.timeline.scenes.find((s) => s.id === to)?.title ?? quest.timeline.endings.find((e) => e.id === to)?.title ?? to
  const outs = quest.timeline.edges.filter((e) => e.from === id)
  const ins = quest.timeline.edges.filter((e) => e.to === id)
  const all = quest.fights.filter((f) => f.scene === id)
  const fights = all.filter((f) => f.room == null)
  const place = scene ? quest.places.find((p) => p.key === scene.at) : null
  const people = scene ? quest.people.filter((p) => scene.people.includes(p.key)) : []
  if (!scene && !ending) return null
  const echoes = (scene?.echoes ?? []).filter((e) => !chosen?.[e.decision] || chosen[e.decision] === e.option)
  const jump = onPerson ?? ((key: string) => document.getElementById(`qb-person-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  return (
    <aside
      className={`qb-node-detail${ending ? ` is-ending is-${ending.reward}` : ` is-${scene?.kind}`}${(scene ?? ending)?.twist ? ' is-twist' : ''}`}
      aria-live="polite"
    >
      <small className="qb-kicker">{scene ? KIND_LABEL[scene.kind] : `Финал · ${ending?.reward_label}`}</small>
      <h3>{scene ? scene.title : ending?.title}</h3>
      {place && (
        <p className="qb-node-place">
          <MapPin aria-hidden="true" /> {place.name}
          {place.kind === 'place' && place.what ? <span> — {place.what}</span> : null}
        </p>
      )}
      {scene?.read && <blockquote className="qb-read">{scene.read}</blockquote>}
      <p className="qb-node-text">{scene ? scene.text : ending?.text}</p>
      {scene?.gm && <p className="qb-gm-tip">{scene.gm}</p>}
      {echoes.length > 0 && (
        <div className="qb-node-block">
          <h4>Последствия</h4>
          <ul className="qb-echoes">
            {echoes.map((e) => (
              <li key={`${e.decision}:${e.option}`} className={chosen?.[e.decision] ? 'is-on' : ''}>
                <b>{e.label}</b>
                <span>{e.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {ending?.then && (
        <p className="qb-then">
          <b>Что дальше.</b> {ending.then}
        </p>
      )}
      {people.length > 0 && (
        <div className="qb-node-block">
          <h4>Участвуют</h4>
          <ul className="qb-chips">
            {people.map((p) => (
              <li key={p.key}>
                <button type="button" onClick={() => jump(p.key)} title="К карточке">
                  <b>{p.name}</b> <span>{p.label.toLowerCase()}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {scene?.rooms && (
        <div className="qb-node-block">
          <h4>Что внутри</h4>
          <ul className="qb-checks qb-rooms">
            {scene.rooms.map((r) => (
              <li key={r.name}>
                <b>{r.n ? `${r.n}. ${r.name}` : r.name}</b>
                <span>{r.text}</span>
                {all
                  .filter((f) => r.n != null && f.room === r.n)
                  .map((f) => (
                    <span key={f.title} className="qb-room-foes">
                      Бой, {f.calm ? 'не нападают' : `угроза ${ratingOf(f.rating).toLowerCase()}`}: {foesText(f)}
                    </span>
                  ))}
                {r.checks?.map((c, i) => (
                  <span key={i}>
                    <em>{checkText(c)}.</em> {c.text}
                  </span>
                ))}
                {r.loot && (
                  <span>
                    <em>Добыча:</em> {r.loot.join('; ')}
                  </span>
                )}
                {r.to && <span className="qb-room-to">Проходы: {r.to.join(', ')}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {scene?.checks && scene.checks.length > 0 && (
        <div className="qb-node-block">
          <h4>Проверки</h4>
          <ul className="qb-checks">
            {scene.checks.map((c, i) => (
              <li key={i}>
                <b>{checkText(c)}</b>
                {c.text && <span>{c.text}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {scene?.clues && scene.clues.length > 0 && (
        <div className="qb-node-block">
          <h4>Улики здесь</h4>
          <ClueList clues={scene.clues} />
        </div>
      )}
      {scene?.puzzle && (
        <div className="qb-node-block">
          <h4>Головоломка</h4>
          <PuzzleCard key={scene.id} p={scene.puzzle} compact />
        </div>
      )}
      {fights.map((fight, i) => (
        <div key={i} className="qb-node-block">
          <h4>
            {fights.length > 1 ? fight.title : 'Бой'} · {threatOf(fight).toLowerCase()}
          </h4>
          <DifficultyBar f={fight} edition={quest.edition} compact />
          <p className="qb-node-foes">{foesText(fight)}</p>
        </div>
      ))}
      {scene?.loot && (
        <div className="qb-node-block">
          <h4>Добыча</h4>
          <ul className="qb-checks">
            {scene.loot.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      )}
      {outs.length > 0 && (
        <div className="qb-node-block">
          <h4>{outs.length > 1 ? 'Выбор' : 'Дальше'}</h4>
          <ul className="qb-outs">
            {outs.map((e, i) => (
              <li key={i}>
                <button type="button" onClick={() => onSelect(e.to)} className={e.twist ? 'is-twist' : ''}>
                  <span>{e.choice || 'Дальше'}</span>
                  <small>→ {title(e.to)}</small>
                </button>
                {e.requires.length > 0 && <em>только если {needsText(e)}</em>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {ins.length > 0 && (
        <p className="qb-node-from">
          Сюда ведут:{' '}
          {[...new Set(ins.map((e) => e.from))].map((from, i) => (
            <span key={from}>
              {i > 0 && ', '}
              <button type="button" onClick={() => onSelect(from)}>
                {title(from)}
              </button>
            </span>
          ))}
        </p>
      )}
    </aside>
  )
}

/** Для печати: все сцены по порядку с выборами — граф на бумаге не читается */
const ifsText = (list?: SceneIf[]) => list?.map((x) => `Если ${x.when}: ${x.then}`).join(' ')

export function PrintScenes({ quest }: { quest: QuestGraph }) {
  const title = (to: string) => quest.timeline.scenes.find((s) => s.id === to)?.title ?? quest.timeline.endings.find((e) => e.id === to)?.title ?? to
  return (
    <section className="qb-print-only">
      <h2 className="qb-h">Сцены</h2>
      <ol>
        {quest.timeline.scenes.map((s) => (
          <li key={s.id}>
            <b>{s.title}</b> — {s.text}
            {s.read && <blockquote className="qb-read">{s.read}</blockquote>}
            {s.gm && <p>{s.gm}</p>}
            {s.checks && s.checks.length > 0 && <p>{s.checks.map((c) => `${checkText(c)}${c.text ? ` — ${c.text}` : ''}`).join('; ')}</p>}
            {s.rooms?.map((r) => (
              <p key={r.name}>
                <b>{r.n ? `${r.n}. ${r.name}` : r.name}.</b> {r.read && <i>{r.read}</i>} {r.text} {r.checks?.map((c) => `${checkText(c)}: ${c.text}`).join(' ')}{' '}
                {r.loot && `Добыча: ${r.loot.join('; ')}.`} {r.to && `Проходы: ${r.to.join(', ')}.`} {ifsText(r.ifs)}
              </p>
            ))}
            {quest.fights
              .filter((f) => f.scene === s.id)
              .map((f, i) => (
                <p key={i}>
                  {f.room ? `${f.room}. ${f.title}` : f.title}: {foesText(f)}. {f.tactics}
                </p>
              ))}
            {s.talks?.map((t) => (
              <p key={t.who}>
                <b>{quest.people.find((p) => p.key === t.who)?.name ?? t.who}.</b> {t.how} {t.lines?.join(' ')} {t.knows.join(' ')}
              </p>
            ))}
            {s.ifs && s.ifs.length > 0 && <p>{ifsText(s.ifs)}</p>}
            {s.loot && <p>Добыча: {s.loot.join('; ')}</p>}
            {s.clues && s.clues.length > 0 && <ClueList clues={s.clues} />}
            {s.echoes && s.echoes.length > 0 && <p>{s.echoes.map((e) => `${e.label}: ${e.text}`).join(' ')}</p>}
            <ul>
              {quest.timeline.edges
                .filter((e) => e.from === s.id)
                .map((e, i) => (
                  <li key={i}>
                    {e.choice || 'Дальше'} → {title(e.to)}
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ol>
      {quest.timeline.scenes.some((s) => s.puzzle) && (
        <div className="qb-print-handouts">
          {quest.timeline.scenes
            .filter((s) => s.puzzle)
            .map((s) => (
              <Handout key={s.id} h={s.puzzle!.handout} title={`${s.puzzle!.title} · раздатка`} />
            ))}
        </div>
      )}
      <h2 className="qb-h">Финалы</h2>
      <ul>
        {quest.timeline.endings.map((e) => (
          <li key={e.id}>
            <b>{e.title}</b> ({e.reward_label.toLowerCase()}) — {e.text} {e.then}
          </li>
        ))}
      </ul>
    </section>
  )
}
