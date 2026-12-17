/**
 * Досье задания: хронология сцен, карточка выбранного шага, люди, места, награды и печатная версия.
 * Показывается на доске квестов и в Мастерской (сохранённая запись).
 */
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, BookmarkPlus, Check, Link2, Loader2, MapPin, Printer } from 'lucide-react'
import type { Quest, QuestNotice } from '../../api/quests'
import { useAuth } from '../../auth/AuthContext'
import { createHomebrew } from '../../api/userContent'
import { KIND_LABEL, Timeline } from './Timeline'
import { DifficultyBar, FightCard, PersonCard, PlaceCard, RewardCards, ratingOf } from './DossierParts'
import { PuzzleCard, Handout } from './Puzzle'
import { ClueList, InvestigationSection } from './Investigation'
import { useCopy } from '../../hooks/useCopy'
import { Notice } from './Notice'

const THING_LABEL: Record<string, string> = { cargo: 'Груз', relic: 'Вещь' }

/** Досье задания. saved — показ сохранённой записи в Мастерской: без кнопки «Сохранить» и своего заголовка */
export function Dossier({ quest, back, backLabel = 'Доска', saved = false }: { quest: Quest; back: string; backLabel?: string; saved?: boolean }) {
  const [selected, setSelected] = useState(quest.timeline.start)
  const { copied, copy } = useCopy()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const save = async () => {
    if (!user) return navigate('/login')
    setSaving(true)
    setSaveError(null)
    try {
      const h = await createHomebrew('quest', {
        name: quest.notice.title,
        description: '',
        image: null,
        seed: quest.seed,
        trope: quest.trope,
        trope_label: quest.trope_label,
        level: quest.level,
        size: quest.size,
        theme: quest.theme ?? '',
        edition: quest.edition,
        quest,
      })
      navigate(`/homebrew/${h.id}`)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Не удалось сохранить')
      setSaving(false)
    }
  }
  const notice: QuestNotice = { ...quest, ...quest.notice, paper: quest.paper }
  const puzzles = quest.timeline.scenes.filter((s) => s.puzzle)
  // улика или головоломка ведёт к сцене: выбрать её в хронологии и прокрутить к ней
  const showScene = (id: string) => {
    setSelected(id)
    document.getElementById('qb-timeline')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const sceneOf = useMemo(() => new Map(quest.timeline.scenes.map((s) => [s.id, s])), [quest])
  const meta = [
    quest.trope_label,
    quest.terrain_label,
    `уровень ${quest.level}`,
    `героев: ${quest.size}`,
    quest.theme ? quest.theme_label : null,
    `правила ${quest.edition}`,
  ].filter(Boolean)

  return (
    <div className="qb-dossier">
      <nav className="qb-nav">
        <Link to={back} viewTransition className="it-btn">
          <ArrowLeft aria-hidden="true" /> {backLabel}
        </Link>
        <span className="qb-bar-gap" />
        {!saved && (
          <button
            type="button"
            className="it-btn"
            onClick={() => void save()}
            disabled={saving}
            title={user ? 'Сохранить задание в Мастерскую' : 'Войдите, чтобы сохранить'}
          >
            {saving ? <Loader2 className="it-spin" aria-hidden="true" /> : <BookmarkPlus aria-hidden="true" />} Сохранить
          </button>
        )}
        <button type="button" className="it-btn" onClick={() => copy(window.location.href, 'Ссылка на задание скопирована')}>
          {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />} Ссылка
        </button>
        <button type="button" className="it-btn" onClick={() => window.print()}>
          <Printer aria-hidden="true" /> Печать
        </button>
      </nav>
      {copied && (
        <p className="it-added" role="status">
          {copied}
        </p>
      )}
      {saveError && (
        <p className="fav-note is-error" role="alert">
          {saveError}
        </p>
      )}

      <div className="qb-top">
        <Notice n={notice} />
        <div className="qb-gm">
          {!saved && <h1 className="qb-title">{quest.notice.title}</h1>}
          <p className="qb-meta">{meta.join(' · ')}</p>
          <p className="qb-synopsis">{quest.synopsis}</p>
          {quest.twist && (
            <div className="qb-twist">
              <h2>Подвох: {quest.twist.label}</h2>
              <p>{quest.twist.reveal}</p>
            </div>
          )}
          {(quest.things ?? []).map((t) => (
            <p key={t.key} className="qb-faction">
              {THING_LABEL[t.key] ?? 'Вещь'}: {t.name}
              {t.note ? ` — ${t.note}` : ''}
            </p>
          ))}
          <p className="qb-faction">
            Противники: {quest.faction.label}
            {quest.faction.name ? ` — «${quest.faction.name}»` : ''}
          </p>
        </div>
      </div>

      {(quest.opening || quest.color) && (
        <section className="qb-section qb-section-open">
          {quest.opening && (
            <div>
              <h2 className="qb-h">Холодное начало</h2>
              <blockquote className="qb-read">{quest.opening}</blockquote>
            </div>
          )}
          {quest.color && (
            <div>
              <h2 className="qb-h">{quest.color.title}</h2>
              <dl className="qb-color">
                {quest.color.items.map((x) => (
                  <div key={x.kind}>
                    <dt>{x.label}</dt>
                    <dd>{x.text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </section>
      )}

      <section className="qb-section qb-section-tl" id="qb-timeline">
        <h2 className="qb-h">Хронология</h2>
        <div className="qb-tl-grid">
          <Timeline quest={quest} selected={selected} onSelect={setSelected} />
          <NodeDetail quest={quest} id={selected} onSelect={setSelected} />
        </div>
      </section>

      {quest.investigation && <InvestigationSection quest={quest} inv={quest.investigation} onScene={showScene} />}

      {puzzles.length > 0 && (
        <section className="qb-section">
          <h2 className="qb-h">Головоломки</h2>
          <ul className="qb-cards is-wide">
            {puzzles.map((s) => (
              <li key={s.id}>
                <PuzzleCard p={s.puzzle!} where={s.title} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="qb-section">
        <h2 className="qb-h">Люди</h2>
        <ul className="qb-cards">
          {quest.people.map((p) => (
            <PersonCard key={p.key} p={p} sceneTitle={(id) => sceneOf.get(id)?.title ?? ''} />
          ))}
        </ul>
      </section>

      <section className="qb-section">
        <h2 className="qb-h">Места</h2>
        <ul className="qb-cards">
          {quest.places.map((p) => (
            <PlaceCard key={p.key} p={p} sceneTitle={(id) => sceneOf.get(id)?.title ?? ''} />
          ))}
        </ul>
      </section>

      <section className="qb-section">
        <h2 className="qb-h">Бои</h2>
        <ul className="qb-cards is-wide">
          {quest.fights.map((f) => (
            <FightCard key={f.scene} f={f} place={quest.places.find((p) => p.key === f.at)?.name ?? ''} edition={quest.edition} />
          ))}
        </ul>
      </section>

      <section className="qb-section">
        <h2 className="qb-h">Награда</h2>
        <RewardCards r={quest.notice.reward} deadline={quest.notice.deadline} />
      </section>

      <PrintScenes quest={quest} />
    </div>
  )
}

/** Карточка шага справа от хронологии: что происходит, кто участвует, бой и куда можно пойти дальше */
function NodeDetail({ quest, id, onSelect }: { quest: Quest; id: string; onSelect: (id: string) => void }) {
  const scene = quest.timeline.scenes.find((s) => s.id === id)
  const ending = quest.timeline.endings.find((e) => e.id === id)
  const title = (to: string) => quest.timeline.scenes.find((s) => s.id === to)?.title ?? quest.timeline.endings.find((e) => e.id === to)?.title ?? to
  const outs = quest.timeline.edges.filter((e) => e.from === id)
  const ins = quest.timeline.edges.filter((e) => e.to === id)
  const fight = quest.fights.find((f) => f.scene === id)
  const place = scene ? quest.places.find((p) => p.key === scene.at) : null
  const people = scene ? quest.people.filter((p) => scene.people.includes(p.key)) : []
  if (!scene && !ending) return null
  const jump = (key: string) => document.getElementById(`qb-person-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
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
      {scene?.checks && scene.checks.length > 0 && (
        <div className="qb-node-block">
          <h4>Проверки</h4>
          <ul className="qb-checks">
            {scene.checks.map((c, i) => (
              <li key={i}>
                <b>
                  {c.skill}, Сл {c.dc}
                </b>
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
      {fight && (
        <div className="qb-node-block">
          <h4>Бой · {ratingOf(fight.rating).toLowerCase()}</h4>
          <DifficultyBar f={fight} edition={quest.edition} compact />
          <p className="qb-node-foes">{fight.creatures.map((c) => (c.count > 1 ? `${c.name} ×${c.count}` : c.name)).join(', ')}</p>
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
                {e.requires.length > 0 && <em>только если раньше выбрали нужный путь</em>}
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
function PrintScenes({ quest }: { quest: Quest }) {
  const title = (to: string) => quest.timeline.scenes.find((s) => s.id === to)?.title ?? quest.timeline.endings.find((e) => e.id === to)?.title ?? to
  return (
    <section className="qb-print-only">
      <h2 className="qb-h">Сцены</h2>
      <ol>
        {quest.timeline.scenes.map((s) => (
          <li key={s.id}>
            <b>{s.title}</b> — {s.text}
            {s.read && <blockquote className="qb-read">{s.read}</blockquote>}
            {s.checks && s.checks.length > 0 && <p>{s.checks.map((c) => `${c.skill}, Сл ${c.dc}${c.text ? ` — ${c.text}` : ''}`).join('; ')}</p>}
            {s.clues && s.clues.length > 0 && <ClueList clues={s.clues} />}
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
