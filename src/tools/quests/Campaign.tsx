/**
 * Кампания: замысел и план злодея, акты с хронологией, сквозные люди, решения героев и эпилог.
 * Решения мастер отмечает по ходу игры, и поздние сцены показывают только то, что к ним относится.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, EyeOff, Link2, Printer } from 'lucide-react'
import type { CampaignAct, QuestCampaign } from '../../api/questCampaigns'
import { useCopy } from '../../hooks/useCopy'
import { readJson, writeJson } from '../../lib/storage'
import { Button, buttonClass, Segmented, Tabs } from '../../ui/kit'
import { choiceKey, cleanChosen, cluesOf, echoActs, fits } from './choices'
import { FightCard, PersonCard, PlaceCard, RewardCards } from './DossierParts'
import { NodeDetail, PrintScenes, type Chosen, type QuestGraph } from './NodeDetail'
import { PuzzleCard } from './Puzzle'
import { Timeline } from './Timeline'

const PLAN = 'plan'
const PEOPLE = 'people'
const CHOICES = 'choices'

/** Абзацы текста сервера разделены пустой строкой */
const Paragraphs = ({ text }: { text: string }) =>
  text.split('\n\n').map((p, i) => (
    <p key={i} className="qb-synopsis">
      {p}
    </p>
  ))

export function Campaign({ campaign: c, back, meta, onHide }: { campaign: QuestCampaign; back: string; meta: ReactNode; onHide: () => void }) {
  const [params, setParams] = useSearchParams()
  const { copied, copy } = useCopy()
  const [chosen, setChosen] = useState<Chosen>(() => cleanChosen(readJson(choiceKey(c.id)), c.decisions))
  const [person, setPerson] = useState<string | null>(null)
  const act = c.acts.find((a) => String(a.n) === params.get('a'))
  const tab = act ? String(act.n) : params.get('a') === PEOPLE || params.get('a') === CHOICES ? params.get('a')! : PLAN

  // на телефоне вкладки листаются вбок: активную держим на виду
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const bar = root.current?.querySelector('.qb-camp-tabs')
    const on = bar?.querySelector<HTMLElement>('.is-on')
    if (bar && on) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2
  }, [tab])

  const go = (a: string, scene?: string) => {
    const p = new URLSearchParams(params)
    p.set('a', a)
    if (scene) p.set('sc', scene)
    else p.delete('sc')
    setParams(p, { replace: true })
  }
  const choose = (next: Chosen) => {
    setChosen(next)
    writeJson(choiceKey(c.id), next)
  }
  const openPerson = (key: string) => {
    setPerson(key)
    go(PEOPLE)
  }
  const sceneTitle = useMemo(() => {
    const m = new Map(c.acts.flatMap((a) => a.timeline.scenes.map((s) => [s.id, `${a.n}. ${s.title}`] as const)))
    return (id: string) => m.get(id) ?? ''
  }, [c])

  return (
    <div className="qb-dossier" ref={root}>
      <nav className="qb-nav">
        <Link to={back} className={buttonClass({ variant: 'link' })}>
          <ArrowLeft aria-hidden="true" /> Кампании
        </Link>
        <span className="qb-bar-gap" />
        <Button variant="flat" onClick={onHide}>
          <EyeOff aria-hidden="true" /> Скрыть сюжет
        </Button>
        <Button variant="flat" onClick={() => copy(window.location.href, 'Ссылка на кампанию скопирована')}>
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
      <h1 className="qb-title">{c.title}</h1>
      <p className="qb-meta">{meta}</p>
      <p className="qb-synopsis">{c.pitch}</p>

      <div className="qb-camp-tabbar">
        <Tabs
          className="qb-camp-tabs"
          label="Разделы кампании"
          value={tab}
          onChange={(v) => {
            setPerson(null)
            go(v)
          }}
          options={[
            { value: PLAN, label: 'Замысел' },
            ...c.acts.map((a) => ({ value: String(a.n), label: `Акт ${a.n}` })),
            { value: PEOPLE, label: 'Люди' },
            { value: CHOICES, label: 'Решения' },
          ]}
        />
      </div>

      <div className="qb-camp-body">
        {tab === PLAN && <Plan c={c} onAct={go} />}
        {act && <Act key={act.n} c={c} act={act} chosen={chosen} scene={params.get('sc')} onScene={(id) => go(String(act.n), id)} onPerson={openPerson} />}
        {tab === PEOPLE && (
          <ul className="qb-cards">
            {[...c.people]
              .sort((a, b) => Number(b.key === person) - Number(a.key === person))
              .map((p) => (
                <PersonCard key={p.key} p={p} arcs={p.arcs} sceneTitle={sceneTitle} />
              ))}
          </ul>
        )}
        {tab === CHOICES && <Choices c={c} chosen={chosen} onChange={choose} />}
      </div>

      <PrintCampaign c={c} />
    </div>
  )
}

/* ---------- замысел ---------- */

function Plan({ c, onAct }: { c: QuestCampaign; onAct: (a: string, scene?: string) => void }) {
  const clues = cluesOf(c)
  return (
    <>
      <section className="qb-section qb-section-open">
        <div>
          <h2 className="qb-h">Что знают все</h2>
          <Paragraphs text={c.premise} />
        </div>
        <div>
          <h2 className="qb-h">Как было на самом деле</h2>
          <Paragraphs text={c.truth} />
        </div>
        {c.axes.map((x) => (
          <div key={x.id}>
            <h2 className="qb-h">{x.label}</h2>
            <p className="qb-camp-answer">{x.answer}</p>
            <Paragraphs text={x.reveal} />
            {x.win && (
              <p className="qb-synopsis">
                <b>Как остановить.</b> {x.win}
              </p>
            )}
          </div>
        ))}
      </section>

      <section className="qb-section">
        <h2 className="qb-h">План злодея</h2>
        <div className="qb-table-wrap">
          <table className="qb-table qb-camp-table">
            <thead>
              <tr>
                <th>Акт</th>
                <th>Уровень</th>
                <th>Что он делает</th>
                <th>Если герои медлят</th>
              </tr>
            </thead>
            <tbody>
              {c.acts.map((a) => (
                <tr key={a.n}>
                  <td>
                    <Button variant="link" onClick={() => onAct(String(a.n))}>
                      {a.n}. {a.title}
                    </Button>
                  </td>
                  <td data-label="Уровень">{a.levels ?? a.level}</td>
                  <td data-label="Что он делает">{a.move}</td>
                  <td data-label="Если герои медлят">{a.delay}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {clues.length > 0 && (
        <section className="qb-section">
          <h2 className="qb-h">Улики</h2>
          <div className="qb-table-wrap">
            <table className="qb-table qb-camp-table">
              <thead>
                <tr>
                  <th>Сцена</th>
                  <th>На кого указывает</th>
                  <th>Что видно</th>
                </tr>
              </thead>
              <tbody>
                {clues.map((x, i) => (
                  <tr key={i}>
                    <td>
                      <Button variant="link" onClick={() => onAct(String(x.act), x.scene)}>
                        {x.act}. {x.title}
                      </Button>
                    </td>
                    <td data-label="На кого указывает">
                      {x.clue.points}
                      {x.clue.kind === 'herring' ? ', ложный след' : ''}
                    </td>
                    <td data-label="Что видно">{x.clue.text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  )
}

/* ---------- акт ---------- */

function Act({
  c,
  act,
  chosen,
  scene,
  onScene,
  onPerson,
}: {
  c: QuestCampaign
  act: CampaignAct
  chosen: Chosen
  scene: string | null
  onScene: (id: string) => void
  onPerson: (key: string) => void
}) {
  const graph: QuestGraph = { timeline: act.timeline, fights: act.fights, people: c.people, places: c.places, edition: c.edition }
  const { scenes, endings, start } = act.timeline
  const selected = [...scenes, ...endings].some((x) => x.id === scene) ? scene! : start
  const here = c.places.filter((p) => scenes.some((s) => s.at === p.key))
  const puzzles = scenes.filter((s) => s.puzzle)
  const title = (id: string) => scenes.find((s) => s.id === id)?.title ?? ''
  const n = act.side?.notice
  return (
    <>
      <section className="qb-section">
        <h2 className="qb-h">
          {act.title}, {act.levels ? `уровни ${act.levels}` : `${act.level} уровень`}
        </h2>
        <p className="qb-synopsis">
          <b>Цель.</b> {act.goal}
        </p>
        <p className="qb-synopsis">{act.synopsis}</p>
      </section>
      <section className="qb-section qb-section-open">
        <div>
          <h2 className="qb-h">Первая сцена вечера</h2>
          <blockquote className="qb-read">{act.opening}</blockquote>
        </div>
        <div>
          <h2 className="qb-h">Знаки</h2>
          <ul className="qb-list">
            {act.signs.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="qb-section qb-section-tl">
        <h2 className="qb-h">Хронология</h2>
        <div className="qb-tl-grid">
          <Timeline quest={graph} selected={selected} onSelect={onScene} />
          <NodeDetail quest={graph} id={selected} onSelect={onScene} onPerson={onPerson} chosen={chosen} />
        </div>
      </section>

      {act.jobs && (
        <section className="qb-section">
          <h2 className="qb-h">Поручения</h2>
          <div className="qb-table-wrap">
            <table className="qb-table qb-camp-table">
              <thead>
                <tr>
                  <th>Кто просит</th>
                  <th>Что сделать</th>
                  <th>Награда</th>
                </tr>
              </thead>
              <tbody>
                {act.jobs.map((j) => (
                  <tr key={j.task}>
                    <td>{j.who}</td>
                    <td data-label="Что сделать">{j.task}</td>
                    <td data-label="Награда">{j.pay}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {act.events && (
        <section className="qb-section">
          <h2 className="qb-h">Случайные встречи</h2>
          <ul className="qb-list">
            {act.events.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>
      )}

      {n && (
        <section className="qb-section">
          <h2 className="qb-h">Побочное дело</h2>
          <p className="qb-synopsis">
            <Link
              className={buttonClass({ variant: 'link' })}
              to={`/tools/quests/${n.id}?${new URLSearchParams({ l: String(n.level), n: String(n.size), t: n.theme ?? 'none', ed: n.edition })}`}
            >
              {n.title}
            </Link>{' '}
            {n.goal}
          </p>
          <p className="qb-synopsis">{act.side!.hook}</p>
        </section>
      )}

      {act.fights.length > 0 && (
        <section className="qb-section">
          <h2 className="qb-h">Бои</h2>
          <ul className="qb-cards is-wide">
            {act.fights.map((f, i) => (
              <FightCard key={`${f.scene}-${i}`} f={f} place={c.places.find((p) => p.key === f.at)?.name ?? ''} edition={c.edition} />
            ))}
          </ul>
        </section>
      )}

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
        <h2 className="qb-h">Места</h2>
        <ul className="qb-cards">
          {here.map((p) => (
            <PlaceCard key={p.key} p={{ ...p, scenes: p.scenes.filter((id) => title(id)) }} sceneTitle={title} />
          ))}
        </ul>
      </section>

      {act.reward && (
        <section className="qb-section">
          <h2 className="qb-h">Награда за акт</h2>
          <RewardCards r={act.reward} />
        </section>
      )}
    </>
  )
}

/* ---------- решения ---------- */

function Choices({ c, chosen, onChange }: { c: QuestCampaign; chosen: Chosen; onChange: (next: Chosen) => void }) {
  return (
    <>
      <section className="qb-section">
        <div className="qb-table-wrap">
          <table className="qb-table qb-camp-table">
            <thead>
              <tr>
                <th>Акт</th>
                <th>Вопрос</th>
                <th>Ответ героев</th>
                <th>Отзовётся</th>
              </tr>
            </thead>
            <tbody>
              {c.decisions.map((d) => {
                const later = echoActs(c, d.id)
                return (
                  <tr key={d.id}>
                    <td data-label="Акт">{d.act}</td>
                    <td data-label="Вопрос">{d.question}</td>
                    <td>
                      <Segmented
                        className="qb-camp-pick"
                        label={d.question}
                        value={chosen[d.id] ?? ''}
                        options={d.options.map((o) => ({ value: o.id, label: o.label }))}
                        onChange={(v) => onChange({ ...chosen, [d.id]: v })}
                      />
                    </td>
                    <td data-label="Отзовётся">{later.length > 0 ? `${later.length > 1 ? 'акты' : 'акт'} ${later.join(', ')}` : 'эпилог'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {Object.keys(chosen).length > 0 && (
          <Button variant="quiet" onClick={() => onChange({})}>
            Очистить ответы
          </Button>
        )}
      </section>
      <section className="qb-section">
        <h2 className="qb-h">Эпилог</h2>
        <ul className="qb-echoes">
          {c.epilogue
            .filter((e) => fits(e.needs, chosen))
            .map((e, i) => (
              <li key={i} className={e.needs && chosen[e.needs.decision] ? 'is-on' : ''}>
                {e.needs && <b>{e.needs.label}</b>}
                <span>{e.text}</span>
              </li>
            ))}
        </ul>
      </section>
    </>
  )
}

/** На бумаге вкладок нет: замысел, решения и все акты подряд */
function PrintCampaign({ c }: { c: QuestCampaign }) {
  return (
    <div className="qb-print-only">
      <Paragraphs text={c.premise} />
      <Paragraphs text={c.truth} />
      {c.axes.map((x) => (
        <p key={x.id}>
          <b>
            {x.label}: {x.answer}.
          </b>{' '}
          {x.reveal} {x.win}
        </p>
      ))}
      {c.acts.map((a) => (
        <div key={a.n}>
          <h2 className="qb-h">
            Акт {a.n}. {a.title}
          </h2>
          <p>{a.goal}</p>
          <p>{a.synopsis}</p>
          <blockquote className="qb-read">{a.opening}</blockquote>
          <p>{a.move}</p>
          <p>{a.delay}</p>
          <PrintScenes quest={{ timeline: a.timeline, fights: a.fights, people: c.people, places: c.places, edition: c.edition }} />
        </div>
      ))}
    </div>
  )
}
