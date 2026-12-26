/**
 * Акт кампании — рабочий экран мастера: слева ход акта, посередине все сцены подряд, как глава,
 * справа — откуда пришли, куда история может пойти, кто в сцене и что делает противник.
 * Пройденные сцены мастер отмечает, отметки живут в браузере.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Check, ChevronDown, Flag, Link2, MapPin, Swords } from 'lucide-react'
import { formatCR } from '../../api'
import type { CampaignAct, CampaignPerson, QuestCampaign } from '../../api/questCampaigns'
import type { QuestFight, SceneCheck, SceneIf, SceneRoom, SceneTalk, TimelineEnding, TimelineScene } from '../../api/quests'
import { useCopy } from '../../hooks/useCopy'
import { readJson, writeJson } from '../../lib/storage'
import { Button, buttonClass } from '../../ui/kit'
import { Encounters } from './ActEvents'
import { ActMap } from './ActMap'
import { BookFigure, WithPictures } from './BookFigure'
import { FightCard, ratingOf, threatOf } from './DossierParts'
import { ClueList } from './Investigation'
import { checkText, needsText, type Chosen } from './NodeDetail'
import { PuzzleCard } from './Puzzle'
import { RollParas } from './RollTable'
import type { RollTable as Table } from './rolls'
import { KIND_ICON, KIND_LABEL, Timeline } from './Timeline'

const doneKey = (id: string) => `vantage.quests.done.${id}`
const anchor = (id: string) => `qb-sc-${id}`
const firstSentence = (t: string) => /^.+?[.!?…»](?=\s|$)/.exec(t.replace(/\n+/g, ' '))?.[0] ?? t

const Paras = ({ text, className }: { text: string; className?: string }) =>
  text.split('\n\n').map((p, i) => (
    <p key={i} className={className}>
      {p}
    </p>
  ))

const Read = ({ text }: { text?: string }) =>
  text ? (
    <blockquote className="qb-read">
      <Paras text={text} />
    </blockquote>
  ) : null

/** Книга на нужной странице — в новой вкладке, чтобы не потерять место в кампании */
function BookLink({ book, page, short = false }: { book?: string; page?: number; short?: boolean }) {
  if (!book || !page) return null
  const to = `/books/${book}/read?page=${page}`
  return short ? (
    <Link className="qb-act-page" to={to} target="_blank" title={`Книга, страница ${page}`}>
      <BookOpen aria-hidden="true" /> {page}
    </Link>
  ) : (
    <Link className={buttonClass({ variant: 'flat', size: 'sm' })} to={to} target="_blank">
      <BookOpen aria-hidden="true" /> Книга, с. {page}
    </Link>
  )
}

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="qb-act-block">
    <h4>{title}</h4>
    {children}
  </div>
)

const Checks = ({ list }: { list?: SceneCheck[] }) =>
  list && list.length > 0 ? (
    <ul className="qb-act-rows">
      {list.map((c, i) => (
        <li key={i}>
          <b>{checkText(c)}</b>
          <span>{c.text}</span>
        </li>
      ))}
    </ul>
  ) : null

const Ifs = ({ list }: { list?: SceneIf[] }) =>
  list && list.length > 0 ? (
    <ul className="qb-act-rows is-ifs">
      {list.map((x) => (
        <li key={x.when}>
          <b>Если {x.when}</b>
          <span>{x.then}</span>
        </li>
      ))}
    </ul>
  ) : null

function Talk({ t, person }: { t: SceneTalk; person?: CampaignPerson }) {
  return (
    <div className="qb-act-talk">
      <p>
        <b>{person?.name ?? t.who}</b> {t.how}
      </p>
      {t.lines?.map((l) => (
        <p key={l} className="qb-act-line">
          {l}
        </p>
      ))}
      <ul className="qb-list">
        {t.knows.map((k) => (
          <li key={k}>{k}</li>
        ))}
      </ul>
    </div>
  )
}

/** Бой строкой; полная карточка со статблоками и трекером — по щелчку */
function Fight({ f, place, edition }: { f: QuestFight; place: string; edition: QuestCampaign['edition'] }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="qb-act-fight">
      <button type="button" className="qb-act-fight-row" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="qb-act-foes">
          {f.creatures.map((c) => (
            <span key={c.id}>
              {c.name}
              {c.count > 1 && ` ×${c.count}`} <small>ПО {formatCR(c.cr)}</small>
            </span>
          ))}
        </span>
        <small>
          {threatOf(f)}
          {f.calm ? `. В бою ${ratingOf(f.rating).toLowerCase()}` : ''}, {f.xp} опыта
        </small>
        <ChevronDown aria-hidden="true" />
      </button>
      {f.tactics && <Paras text={f.tactics} />}
      {open && (
        <ul className="qb-cards is-wide">
          <FightCard f={f} place={place} edition={edition} />
        </ul>
      )}
    </div>
  )
}

const Loot = ({ list }: { list?: string[] }) =>
  list && list.length > 0 ? (
    <ul className="qb-list qb-act-loot">
      {list.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  ) : null

export function Room({ r, fights, place, c, act }: { r: SceneRoom; fights: QuestFight[]; place: string; c: QuestCampaign; act?: CampaignAct }) {
  /** у таблицы без противников остаётся простой бросок */
  const meets = act && r.meets
  const isMeet = (t: Table) => !!meets && t.rows.some((x) => Object.keys(meets).some((k) => x.text.startsWith(k)))
  return (
    <li className="qb-act-room">
      <h5>
        {r.n != null && <b>{r.n}</b>}
        <span>{r.name}</span>
        <BookLink book={c.book} page={r.page} short />
        {r.to && <small>→ {r.to.join(', ')}</small>}
      </h5>
      <WithPictures book={c.book} art={r.art}>
        <Read text={r.read} />
        <RollParas text={r.text} label={r.name} show={(t) => act && isMeet(t) && <Encounters table={t} label={r.name} c={c} act={act} meets={meets} />} />
      </WithPictures>
      {fights.map((f, i) => (
        <Fight key={i} f={f} place={place} edition={c.edition} />
      ))}
      <Checks list={r.checks} />
      <Ifs list={r.ifs} />
      {r.loot && (
        <div className="qb-act-loot-row">
          <b>Добыча</b>
          <Loot list={r.loot} />
        </div>
      )}
    </li>
  )
}

function Scene({
  c,
  act,
  s,
  n,
  chosen,
  done,
  onDone,
  onGo,
  onCopy,
}: {
  c: QuestCampaign
  act: CampaignAct
  s: TimelineScene
  n: number
  chosen: Chosen
  done: boolean
  onDone: () => void
  onGo: (id: string) => void
  onCopy: (id: string) => void
}) {
  const place = c.places.find((p) => p.key === s.at)
  const all = act.fights.filter((f) => f.scene === s.id)
  const loose = all.filter((f) => f.room == null)
  const plan = s.rooms?.filter((r) => r.n != null) ?? []
  const notes = s.rooms?.filter((r) => r.n == null) ?? []
  const echoes = (s.echoes ?? []).filter((e) => !chosen[e.decision] || chosen[e.decision] === e.option)
  const outs = act.timeline.edges.filter((e) => e.from === s.id)
  return (
    <article className={`qb-act-scene is-${s.kind}${done ? ' is-done' : ''}`} id={anchor(s.id)} data-scene={s.id}>
      <header>
        <div>
          <small className="qb-kicker">
            Сцена {n} · {KIND_LABEL[s.kind]}
          </small>
          <h3>{s.title}</h3>
          {place && (
            <p className="qb-node-place">
              <MapPin aria-hidden="true" /> {place.name}
              {place.kind === 'place' && place.what ? `, ${place.what}` : ''}
            </p>
          )}
        </div>
        <div className="qb-act-tools">
          {s.battle && <BattleLink c={c} s={s} />}
          <BookLink book={c.book} page={s.page} />
          <Button variant="flat" size="sm" onClick={() => onCopy(s.id)}>
            <Link2 aria-hidden="true" /> Ссылка
          </Button>
          <Button variant="flat" size="sm" on={done} aria-pressed={done} onClick={onDone}>
            <Check aria-hidden="true" /> Пройдена
          </Button>
        </div>
      </header>

      <WithPictures book={c.book} art={s.art} className="qb-act-text">
        <Read text={s.read} />
        <RollParas text={s.text} label={s.title} />
      </WithPictures>
      {s.gm && <p className="qb-gm-tip">{s.gm}</p>}

      {echoes.length > 0 && (
        <Block title="Последствия прошлых решений">
          <ul className="qb-act-rows">
            {echoes.map((e) => (
              <li key={`${e.decision}:${e.option}`} className={chosen[e.decision] ? 'is-on' : ''}>
                <b>{e.label}</b>
                <span>{e.text}</span>
              </li>
            ))}
          </ul>
        </Block>
      )}
      {loose.length > 0 && (
        <Block title={loose.length > 1 ? 'Бои' : 'Бой'}>
          {loose.map((f, i) => (
            <div key={i}>
              {loose.length > 1 && <p className="qb-act-fight-h">{f.title}</p>}
              <Fight f={f} place={place?.name ?? ''} edition={c.edition} />
            </div>
          ))}
        </Block>
      )}
      {s.checks && s.checks.length > 0 && (
        <Block title="Проверки">
          <Checks list={s.checks} />
        </Block>
      )}
      {notes.length > 0 && (
        <Block title="Подробности">
          <ul className="qb-act-notes">
            {notes.map((r) => (
              <Room key={r.name} r={r} fights={[]} place="" c={c} act={act} />
            ))}
          </ul>
        </Block>
      )}
      {s.clues && s.clues.length > 0 && (
        <Block title="Улики">
          <ClueList clues={s.clues} />
        </Block>
      )}
      {s.puzzle && (
        <Block title="Головоломка">
          <PuzzleCard p={s.puzzle} compact />
        </Block>
      )}
      {plan.length > 0 && (
        <Block title="По комнатам">
          <ul className="qb-act-notes">
            {plan.map((r) => (
              <Room key={String(r.n)} r={r} fights={all.filter((f) => f.room === r.n)} place={place?.name ?? ''} c={c} act={act} />
            ))}
          </ul>
        </Block>
      )}
      {s.talks && s.talks.length > 0 && (
        <Block title="Разговоры">
          {s.talks.map((t) => (
            <Talk key={t.who} t={t} person={c.people.find((p) => p.key === t.who)} />
          ))}
        </Block>
      )}
      {s.ifs && s.ifs.length > 0 && (
        <Block title="Что могут сделать герои">
          <Ifs list={s.ifs} />
        </Block>
      )}
      {s.loot && (
        <Block title="Добыча">
          <Loot list={s.loot} />
        </Block>
      )}
      {outs.length > 0 && (
        <Block title="Дальше">
          <Ways act={act} edges={outs} onGo={onGo} />
        </Block>
      )}
    </article>
  )
}

const nodeOf = (act: CampaignAct, id: string): { scene?: TimelineScene; end?: TimelineEnding } => ({
  scene: act.timeline.scenes.find((s) => s.id === id),
  end: act.timeline.endings.find((e) => e.id === id),
})
const titleOf = (act: CampaignAct, id: string) => {
  const { scene, end } = nodeOf(act, id)
  return scene?.title ?? end?.title ?? id
}

/** Куда можно пойти: выбор, чем это обернётся и что стоит за следующим шагом */
function Ways({ act, edges, onGo }: { act: CampaignAct; edges: CampaignAct['timeline']['edges']; onGo: (id: string) => void }) {
  return (
    <ul className="qb-act-ways">
      {edges.map((e, i) => {
        const { scene, end } = nodeOf(act, e.to)
        const Icon = scene ? KIND_ICON[scene.kind] : Flag
        const after = [...new Set(act.timeline.edges.filter((x) => x.from === e.to).map((x) => titleOf(act, x.to)))]
        return (
          <li key={i}>
            {e.choice && <em>{e.choice}</em>}
            <Button variant="link" onClick={() => onGo(e.to)}>
              <Icon aria-hidden="true" /> {titleOf(act, e.to)}
            </Button>
            <span>{scene ? firstSentence(scene.text) : end?.text}</span>
            {after.length > 0 && <small>Потом: {after.join(', ')}</small>}
            {e.requires.length > 0 && <small>Только если {needsText(e)}</small>}
          </li>
        )
      })}
    </ul>
  )
}

/** боевая карта сцены: готовая расстановка на движке стола */
function BattleLink({ c, s }: { c: QuestCampaign; s: TimelineScene }) {
  const { id, floor, seasons = [['', id]] } = s.battle!
  const query = new URLSearchParams({ sc: s.id, ...(floor && { floor }) })
  return seasons.map(([label, map]) => (
    <Link key={map} className={buttonClass({ variant: 'secondary', size: 'sm' })} to={`/tools/quests/campaigns/${c.id}/map/${map}?${query}`}>
      <Swords aria-hidden="true" /> Карта боя{label && `: ${label}`}
    </Link>
  ))
}

export function ActView({
  c,
  act,
  chosen,
  scene,
  onScene,
  onPerson,
  children,
}: {
  c: QuestCampaign
  act: CampaignAct
  chosen: Chosen
  scene: string | null
  onScene: (id: string) => void
  onPerson: (key: string) => void
  children?: ReactNode
}) {
  const { scenes, endings, edges, start } = act.timeline
  const [now, setNow] = useState(() => ([...scenes, ...endings].some((x) => x.id === scene) ? scene! : start))
  const [done, setDone] = useState<string[]>(() => {
    const raw = readJson(doneKey(c.id))
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []
  })
  const { copied, copy } = useCopy()
  const flow = useRef<HTMLDivElement>(null)
  /** выбрали щелчком: держим выбор, пока мастер сам не начнёт листать */
  const picked = useRef(false)

  const jump = useCallback((id: string, smooth = true) => {
    document.getElementById(anchor(id))?.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'start' })
  }, [])
  const go = (id: string) => {
    picked.current = true
    setNow(id)
    onScene(id)
    jump(id)
  }
  // открыли ссылку на сцену — сразу к ней
  useEffect(() => {
    if (!scene || scene === start) return
    jump(scene, false)
    // шрифты подгрузились — текст выше сдвинулся
    void document.fonts.ready.then(() => jump(scene, false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // какая сцена перед глазами: та, что пересекает верхнюю треть экрана
  useEffect(() => {
    const seen = new IntersectionObserver(
      (list) => {
        const hit = list.find((x) => x.isIntersecting)
        if (hit && !picked.current) setNow((hit.target as HTMLElement).dataset.scene!)
      },
      { rootMargin: '-25% 0px -74% 0px' },
    )
    flow.current?.querySelectorAll('[data-scene]').forEach((e) => seen.observe(e))
    const own = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const
    const release = () => {
      picked.current = false
    }
    own.forEach((e) => window.addEventListener(e, release, { passive: true }))
    return () => {
      seen.disconnect()
      own.forEach((e) => window.removeEventListener(e, release))
    }
  }, [act])

  const toggle = (id: string) => {
    const next = done.includes(id) ? done.filter((x) => x !== id) : [...done, id]
    setDone(next)
    writeJson(doneKey(c.id), next)
  }
  const share = (id: string) => {
    const url = new URL(window.location.href)
    url.searchParams.set('a', String(act.n))
    url.searchParams.set('sc', id)
    void copy(url.toString(), 'Ссылка на сцену скопирована')
  }

  const graph = useMemo(() => ({ timeline: act.timeline, places: c.places }), [act, c])
  const here = scenes.find((s) => s.id === now)
  const from = [...new Set(edges.filter((e) => e.to === now).map((e) => e.from))]
  const outs = edges.filter((e) => e.from === now)
  const people = here ? c.people.filter((p) => here.people.includes(p.key)) : []
  // карта одна на место: у следующих сцен в той же пещере она остаётся под рукой
  const map = [here, ...scenes.filter((s) => s.at === here?.at)].flatMap((s) => s?.art ?? []).find((a) => a.map)
  const passed = scenes.filter((s) => done.includes(s.id)).length

  return (
    <div className="qb-act">
      <nav className="qb-act-steps" aria-label="Ход акта">
        <h2>
          Ход акта{' '}
          <small>
            {passed} из {scenes.length}
          </small>
        </h2>
        <ActMap timeline={act.timeline} now={now} done={done} onGo={go} />
      </nav>

      <div className="qb-act-flow" ref={flow}>
        {copied && (
          <p className="it-added" role="status">
            {copied}
          </p>
        )}
        <section className="qb-act-intro">
          <Read text={act.opening} />
          <div className="qb-act-text">
            <Paras text={act.synopsis} />
          </div>
          <Block title="Знаки">
            <ul className="qb-list">
              {act.signs.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Block>
          <Block title="Схема акта">
            <Timeline quest={graph} selected={now} onSelect={go} />
          </Block>
        </section>

        {scenes.map((s, i) => (
          <Scene key={s.id} c={c} act={act} s={s} n={i + 1} chosen={chosen} done={done.includes(s.id)} onDone={() => toggle(s.id)} onGo={go} onCopy={share} />
        ))}

        <section className="qb-act-ends">
          <h3>Чем кончится акт</h3>
          <ul>
            {endings.map((e) => (
              <li key={e.id} id={anchor(e.id)} data-scene={e.id} className={`is-${e.reward}`}>
                <small className="qb-kicker">{e.reward_label}</small>
                <b>{e.title}</b>
                <p>{e.text}</p>
                <p>{e.then}</p>
              </li>
            ))}
          </ul>
        </section>
        {children}
      </div>

      <aside className="qb-act-now" aria-label="Куда идёт история">
        {map && <BookFigure key={map.title} book={c.book} art={map} />}
        {here?.battle && (
          <section>
            <BattleLink c={c} s={here} />
          </section>
        )}
        {from.length > 0 && (
          <section>
            <h2>Откуда пришли</h2>
            <ul className="qb-act-from">
              {from.map((id) => (
                <li key={id}>
                  <Button variant="link" onClick={() => go(id)}>
                    {titleOf(act, id)}
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {outs.length > 0 && (
          <section>
            <h2>Куда дальше</h2>
            <Ways act={act} edges={outs} onGo={go} />
          </section>
        )}
        {people.length > 0 && (
          <section>
            <h2>В сцене</h2>
            <ul className="qb-act-cast">
              {people.map((p) => (
                <li key={p.key}>
                  <Button variant="link" onClick={() => onPerson(p.key)}>
                    {p.name}
                  </Button>
                  <span>{p.title}</span>
                  {p.want && (
                    <p>
                      <em>Хочет.</em> {p.want}
                    </p>
                  )}
                  {p.secret && (
                    <p>
                      <em>Тайна.</em> {p.secret}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h2>Тем временем противник</h2>
          <p>{act.move}</p>
          <p>
            <em>Если медлить.</em> {act.delay}
          </p>
        </section>
      </aside>
    </div>
  )
}
