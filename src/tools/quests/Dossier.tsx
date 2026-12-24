/**
 * Досье задания: хронология сцен, карточка выбранного шага, люди, места, награды и печатная версия.
 * Показывается на доске квестов и в Мастерской (сохранённая запись).
 */
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, BookmarkPlus, Check, EyeOff, Link2, Loader2, Printer } from 'lucide-react'
import type { Quest } from '../../api/quests'
import { useAuth } from '../../auth/AuthContext'
import { createHomebrew } from '../../api/userContent'
import { Timeline } from './Timeline'
import { FightCard, PersonCard, PlaceCard, RewardCards } from './DossierParts'
import { NodeDetail, PrintScenes } from './NodeDetail'
import { PuzzleCard } from './Puzzle'
import { InvestigationSection } from './Investigation'
import { useCopy } from '../../hooks/useCopy'
import { Notice } from './Notice'
import { TagLine } from './QuestTeaser'
import { noticeOf } from './wish'
import { Button, buttonClass } from '../../ui/kit'

const THING_LABEL: Record<string, string> = { cargo: 'Груз', relic: 'Вещь' }

/**
 * Досье задания. saved — показ сохранённой записи в Мастерской: без кнопки «Сохранить» и своего заголовка;
 * link — чистый адрес задания для «Ссылки»; onHide — вернуть вид для игроков.
 */
export function Dossier({
  quest,
  back,
  backLabel = 'Доска',
  saved = false,
  link,
  onHide,
}: {
  quest: Quest
  back: string
  backLabel?: string
  saved?: boolean
  link?: string
  onHide?: () => void
}) {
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
        <Link to={back} viewTransition className={buttonClass({ variant: 'link' })}>
          <ArrowLeft aria-hidden="true" /> {backLabel}
        </Link>
        <span className="qb-bar-gap" />
        {onHide && (
          <Button variant="flat" onClick={onHide}>
            <EyeOff aria-hidden="true" /> Скрыть сюжет
          </Button>
        )}
        {!saved && (
          <Button variant="flat" onClick={() => void save()} disabled={saving} title={user ? 'Сохранить задание в Мастерскую' : 'Войдите, чтобы сохранить'}>
            {saving ? <Loader2 className="it-spin" aria-hidden="true" /> : <BookmarkPlus aria-hidden="true" />} Сохранить
          </Button>
        )}
        <Button variant="flat" onClick={() => copy(link ?? window.location.href, 'Ссылка на задание скопирована')}>
          {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />} Ссылка
        </Button>
        <Button variant="flat" onClick={() => window.print()}>
          <Printer aria-hidden="true" /> Печать
        </Button>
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
        <Notice n={noticeOf(quest)} />
        <div className="qb-gm">
          {!saved && <h1 className="qb-title">{quest.notice.title}</h1>}
          <p className="qb-meta">{meta.join(' · ')}</p>
          <TagLine quest={quest} />
          {quest.pitch && <p className="qb-synopsis">{quest.pitch}</p>}
          <p className="qb-synopsis">{quest.synopsis}</p>
          {quest.twist && (
            <div className="qb-twist">
              <h2>
                {quest.hard ? 'Правда' : 'Подвох'}: {quest.twist.label}
              </h2>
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

      {quest.rule && (
        <section className="qb-section">
          <h2 className="qb-h">{quest.rule.title}</h2>
          <p className="qb-rule-text">{quest.rule.text}</p>
          <dl className="qb-color">
            {quest.rule.rows.map((r) => (
              <div key={r.label}>
                <dt>{r.label}</dt>
                <dd>{r.text}</dd>
              </div>
            ))}
            {(quest.events ?? []).map((e) => (
              <div key={e.id}>
                <dt>Осложнение</dt>
                <dd>
                  <Button variant="link" onClick={() => showScene(e.scene)}>
                    {e.label}
                  </Button>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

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
