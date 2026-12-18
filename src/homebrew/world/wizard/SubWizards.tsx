/**
 * Мини-мастера развилки «С чего начнём?»: хронология (эпохи → опорные события → шкала) и быстрый ввод
 * статей раздела с вопросами-подсказками. Шагами управляет подвал мастера мира (WorldWizard).
 */
import { useState } from 'react'
import { BookText, Check, Dices, Loader2, Plus, Trash2 } from 'lucide-react'
import type { HomebrewSettingData, HomebrewTimelineEvent, HomebrewWikiPage, WorldCategory } from '../../../api/homebrewTypes'
import { generateNames } from '../../../api/namegen'
import { StepHeader } from '../../../create/steps/ui'
import type { Setter } from '../../fields'
import { newPartId } from '../../model'
import { EraRows } from '../EraRows'
import { TimelineScale } from '../TimelineScale'
import { anchorsFor, eraOf } from '../timelineModel'
import { CATEGORY, categoryOf, yearLabel } from '../worldModel'
import { PAGE_PROMPTS, promptBody } from './wizardModel'

type Props = { d: HomebrewSettingData; set: Setter<HomebrewSettingData> }

/* ---------- хронология ---------- */

export function TimelineSub({ d, set, step }: Props & { step: number }) {
  if (step === 0) {
    return (
      <div className="ww-step">
        <StepHeader
          kicker="Хронология · эпохи"
          title="На какие эпохи делится история?"
          lead="Две-четыре эпохи хватит. Год конца можно оставить пустым — эпоха длится до сих пор."
        />
        <EraRows d={d} set={set} />
        <TimelineScale eras={d.eras} events={d.timeline} current={d.current_year} era={d.era} />
      </div>
    )
  }
  if (step === 1) return <EventsStep d={d} set={set} />
  const events = [...(d.timeline ?? [])].sort((a, b) => a.year - b.year)
  return (
    <div className="ww-step">
      <StepHeader
        kicker="Хронология · шкала"
        title="Вот история мира"
        lead="Эпохи — полосами, события — ромбами. Подробности событий и новые — в редакторе, вкладка «Хронология»."
      />
      <TimelineScale eras={d.eras} events={d.timeline} current={d.current_year} era={d.era} />
      {!d.eras?.length && !events.length && <p className="hb-note">Пока пусто: вернитесь на шаг назад и добавьте эпохи или события.</p>}
      <ol className="ww-chrono">
        {events.map((e) => (
          <li key={e.id}>
            <b>{yearLabel(e.year, d.era)}</b> {e.title || 'Без названия'}
            {eraOf(e.year, d.eras) && <small>{eraOf(e.year, d.eras)?.name}</small>}
          </li>
        ))}
      </ol>
    </div>
  )
}

function EventsStep({ d, set }: Props) {
  const events = d.timeline ?? []
  const pages = d.pages ?? []
  const now = d.current_year ?? 0
  const sorted = (list: HomebrewTimelineEvent[]) => [...list].sort((a, b) => a.year - b.year)
  const patch = (id: string, p: Partial<HomebrewTimelineEvent>) => set({ timeline: events.map((e) => (e.id === id ? { ...e, ...p } : e)) })
  const toggle = (title: string, ago: number) => {
    const have = events.find((e) => e.title === title)
    set({ timeline: have ? events.filter((e) => e !== have) : sorted([...events, { id: newPartId(), year: now - ago, title, body: '', page_id: null }]) })
  }
  const article = (e: HomebrewTimelineEvent) => {
    const page: HomebrewWikiPage = { id: newPartId(), title: e.title || 'Событие', body: '', tags: [], category: 'lore', parent_id: null }
    set({ pages: [...pages, page], timeline: events.map((x) => (x.id === e.id ? { ...x, page_id: page.id } : x)) })
  }
  return (
    <div className="ww-step">
      <StepHeader
        kicker="Хронология · события"
        title="Что важного случилось?"
        lead="Отметьте подходящие события — годы подставятся примерно, поправьте их. Своё событие — кнопкой ниже."
      />
      <div className="ww-ideas">
        {anchorsFor(d.genre).map((a) => {
          const on = events.some((e) => e.title === a.title)
          return (
            <button key={a.id} type="button" className={`ww-chip${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => toggle(a.title, a.ago)}>
              {on && <Check aria-hidden="true" />} {a.title}
            </button>
          )
        })}
      </div>
      <ul className="ww-events">
        {sorted(events).map((e) => {
          const linked = e.page_id && pages.some((p) => p.id === e.page_id)
          return (
            <li key={e.id}>
              <input
                type="number"
                value={e.year}
                aria-label="Год"
                onChange={(ev) => patch(e.id, { year: Math.max(-1e6, Math.min(1e6, Math.trunc(Number(ev.target.value) || 0))) })}
                onBlur={() => set({ timeline: sorted(events) })}
              />
              <input
                value={e.title}
                maxLength={200}
                placeholder="Что произошло"
                aria-label="Событие"
                onChange={(ev) => patch(e.id, { title: ev.target.value })}
              />
              {linked ? (
                <span className="ww-linked" title="У события есть статья">
                  <BookText aria-hidden="true" /> статья
                </span>
              ) : (
                <button type="button" className="ww-chip" onClick={() => article(e)} title="Создать статью раздела «История и лор» и связать с событием">
                  <Plus aria-hidden="true" /> статья
                </button>
              )}
              <button
                type="button"
                className="wd-del"
                onClick={() => set({ timeline: events.filter((x) => x.id !== e.id) })}
                title="Удалить событие"
                aria-label="Удалить событие"
              >
                <Trash2 aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        className="cs-btn cs-btn--ghost"
        onClick={() => set({ timeline: sorted([...events, { id: newPartId(), year: now, title: '', body: '', page_id: null }]) })}
      >
        <Plus aria-hidden="true" /> Своё событие
      </button>
      <TimelineScale eras={d.eras} events={d.timeline} current={d.current_year} era={d.era} />
    </div>
  )
}

/* ---------- быстрый ввод статей раздела ---------- */

/** Генератор названия по разделу (серверный /namegen) */
const NAMEGEN: Partial<Record<WorldCategory, string>> = {
  place: 'settlements-city',
  people: 'groups-tribe',
  faction: 'groups-knightly-order',
  character: 'characters-fantasy-name',
  deity: 'religion-god-full',
}

export function PagesSub({ d, set, category }: Props & { category: WorldCategory }) {
  const pages = d.pages ?? []
  const cat = CATEGORY[category]
  const prompts = PAGE_PROMPTS[category]
  const [title, setTitle] = useState('')
  const [parent, setParent] = useState('')
  const [busy, setBusy] = useState(false)
  // ответы на вопросы и текст, который мы из них собрали: чужой (правленый в редакторе) текст не трогаем
  const [answers, setAnswers] = useState<Record<string, string[]>>({})
  const [made, setMade] = useState<Record<string, string>>({})
  const mine = pages.filter((p) => categoryOf(p) === category)
  const parents = pages.filter((p) => categoryOf(p) === 'place')

  const add = () => {
    const t = title.trim()
    if (!t) return
    const page: HomebrewWikiPage = { id: newPartId(), title: t, body: '', tags: [], category, parent_id: parent || null }
    set({ pages: [...pages, page] })
    setTitle('')
  }
  const answer = (p: HomebrewWikiPage, i: number, v: string) => {
    const next = [...(answers[p.id] ?? prompts.map(() => ''))]
    next[i] = v
    const body = promptBody(prompts, next)
    setAnswers((a) => ({ ...a, [p.id]: next }))
    setMade((m) => ({ ...m, [p.id]: body }))
    set({ pages: pages.map((x) => (x.id === p.id ? { ...x, body } : x)) })
  }
  const suggest = async () => {
    const gen = NAMEGEN[category]
    if (!gen) return
    setBusy(true)
    try {
      const r = await generateNames(gen, { count: 1, gender: 'any', family: false })
      if (r.items[0]) setTitle(r.items[0].text)
    } catch {
      /* без подсказки — название можно ввести самому */
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ww-step">
      <StepHeader
        kicker={cat.many}
        title={`${cat.many}: кто и что есть в мире?`}
        lead="Название и Enter — статья готова. Ответы на вопросы под ней станут началом её текста; остальное допишете в редакторе."
      />
      <div className="ww-quick">
        <input
          value={title}
          maxLength={200}
          autoFocus
          placeholder={cat.hint}
          aria-label={`${cat.one}: название`}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        {NAMEGEN[category] && (
          <button type="button" className="wd-del" onClick={() => void suggest()} disabled={busy} title="Предложить название" aria-label="Предложить название">
            {busy ? <Loader2 className="it-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />}
          </button>
        )}
        {category === 'place' && parents.length > 0 && (
          <select value={parent} onChange={(e) => setParent(e.target.value)} aria-label="Входит в">
            <option value="">— ни во что —</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                входит в: {p.title || 'Без названия'}
              </option>
            ))}
          </select>
        )}
        <button type="button" className="cs-btn" onClick={add} disabled={!title.trim()}>
          <Plus aria-hidden="true" /> Добавить
        </button>
      </div>
      {!mine.length && <p className="hb-note ww-quick-empty">Пока ни одной статьи в разделе «{cat.many}».</p>}
      <ul className="ww-cards">
        {mine.map((p) => {
          const editable = !p.body.trim() || made[p.id] === p.body
          const parentTitle = p.parent_id ? pages.find((x) => x.id === p.parent_id)?.title : null
          return (
            <li key={p.id}>
              <header>
                <cat.icon aria-hidden="true" />
                <input
                  className="ww-card-title"
                  value={p.title}
                  maxLength={200}
                  aria-label="Название"
                  onChange={(e) => set({ pages: pages.map((x) => (x.id === p.id ? { ...x, title: e.target.value } : x)) })}
                />
                {parentTitle && <small>в: {parentTitle}</small>}
                <button
                  type="button"
                  className="wd-del"
                  onClick={() => {
                    if (p.body.trim() && !window.confirm(`Удалить статью «${p.title || 'без названия'}»?`)) return
                    set({ pages: pages.filter((x) => x.id !== p.id).map((x) => (x.parent_id === p.id ? { ...x, parent_id: p.parent_id ?? null } : x)) })
                  }}
                  title="Удалить статью"
                  aria-label="Удалить статью"
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </header>
              {editable ? (
                <div className="ww-prompts">
                  {prompts.map((q, i) => (
                    <label key={q}>
                      <span>{q}</span>
                      <input value={answers[p.id]?.[i] ?? ''} maxLength={2000} onChange={(e) => answer(p, i, e.target.value)} />
                    </label>
                  ))}
                </div>
              ) : (
                <p className="ww-card-note">Текст уже написан — правьте его в редакторе.</p>
              )}
            </li>
          )
        })}
      </ul>
      <p className="hb-work-hint">[[Название статьи]] в ответе — ссылка на другую статью мира.</p>
    </div>
  )
}
