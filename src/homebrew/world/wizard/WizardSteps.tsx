/** Шаги мастера мира: по одному вопросу на экран. Каждый пишет прямо в данные мира — мир сохраняется сам. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookPlus, Check, Dices, Eye, Loader2, Map as MapIcon, PenLine } from 'lucide-react'
import type { HomebrewSettingData, WorldPurpose } from '../../../api/homebrewTypes'
import { generateNames } from '../../../api/namegen'
import { StepHeader } from '../../../create/steps/ui'
import { Img } from '../../../media'
import { plural } from '../../../lib/plural'
import { ImagePicker, type Setter } from '../../fields'
import { GenInput } from '../../../tools/generators/genField'
import { CATEGORIES, WORLD_NAMEGEN, categoryOf, worldMap, yearLabel } from '../worldModel'
import { WorldStarts } from '../WorldStarts'
import { ABOUT_PROMPTS, GENRE, GENRES, PURPOSES, genreLabel, hubOrder, type HubPath } from './wizardModel'

type StepProps = { d: HomebrewSettingData; set: Setter<HomebrewSettingData> }

/* ---------- 1. Название ---------- */

export function NameStep({ d, set, nameHint, onNext }: StepProps & { nameHint: string; onNext: () => void }) {
  const [ideas, setIdeas] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const suggest = async () => {
    setBusy(true)
    setFailed(false)
    try {
      const r = await generateNames(WORLD_NAMEGEN, { count: 8, gender: 'any', family: false, exclude: ideas })
      setIdeas(r.items.map((x) => x.text))
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="ww-step">
      <StepHeader kicker="Шаг первый" title="Как называется ваш мир?" lead="Название можно поменять когда угодно. Как только оно есть, мир сохраняется сам." />
      <GenInput
        gen={WORLD_NAMEGEN}
        hint={nameHint}
        what="название мира"
        className="ww-name"
        value={d.name}
        maxLength={120}
        autoFocus
        aria-label="Название мира"
        onValue={(name) => set({ name })}
        onKeyDown={(e) => e.key === 'Enter' && d.name.trim() && onNext()}
      />
      <div className="ww-ideas">
        <button type="button" className="cs-btn cs-btn--ghost" onClick={() => void suggest()} disabled={busy}>
          {busy ? <Loader2 className="it-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} {ideas.length ? 'Ещё варианты' : 'Предложить название'}
        </button>
        {ideas.map((n) => (
          <button key={n} type="button" className={`ww-chip${d.name === n ? ' is-on' : ''}`} onClick={() => set({ name: n })}>
            {n}
          </button>
        ))}
        {failed && <small className="hb-note">Не удалось получить варианты — попробуйте ещё раз.</small>}
      </div>
    </div>
  )
}

/* ---------- 2. Жанр ---------- */

export function GenreStep({ d, set }: StepProps) {
  const custom = d.genre && !GENRE[d.genre] ? d.genre : ''
  return (
    <div className="ww-step">
      <StepHeader kicker="Жанр и тон" title="Каким будет этот мир?" lead="Жанр подскажет, с чего начать карту и историю. Можно выбрать своё или пропустить." />
      <ul className="ww-tiles">
        {GENRES.map((g) => (
          <li key={g.id}>
            <button
              type="button"
              className={d.genre === g.id ? 'is-on' : undefined}
              aria-pressed={d.genre === g.id}
              onClick={() => set({ genre: d.genre === g.id ? null : g.id })}
            >
              <g.icon aria-hidden="true" />
              <b>{g.label}</b>
              <small>{g.hint}</small>
            </button>
          </li>
        ))}
      </ul>
      <label className="wd-field is-short ww-custom">
        <span>Или своё</span>
        <input value={custom} maxLength={200} placeholder="Мистический вестерн, космоопера…" onChange={(e) => set({ genre: e.target.value || null })} />
      </label>
    </div>
  )
}

/* ---------- 3. Для чего ---------- */

export function PurposeStep({ d, set }: StepProps) {
  const chosen = d.purpose ?? []
  const toggle = (id: WorldPurpose) => set({ purpose: chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id] })
  return (
    <div className="ww-step">
      <StepHeader
        kicker="Назначение"
        title="Для чего этот мир?"
        lead="Можно выбрать несколько. Первое выбранное решит, что мастер предложит заполнить первым."
      />
      <ul className="ww-tiles is-wide">
        {PURPOSES.map((p) => (
          <li key={p.id}>
            <button type="button" className={chosen.includes(p.id) ? 'is-on' : undefined} aria-pressed={chosen.includes(p.id)} onClick={() => toggle(p.id)}>
              <p.icon aria-hidden="true" />
              <b>{p.label}</b>
              <small>{p.hint}</small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ---------- 4. О мире ---------- */

export function AboutStep({ d, set }: StepProps) {
  const text = d.description ?? ''
  const ask = (q: string) => set({ description: `${text.trimEnd()}${text.trim() ? '\n\n' : ''}${q} ` })
  return (
    <div className="ww-step">
      <StepHeader
        kicker="О мире"
        title="Пара абзацев о мире"
        lead="Их увидят на баннере в ленте и на странице мира. Не знаете, с чего начать, — ответьте на вопрос."
      />
      <div className="ww-about">
        <div>
          <textarea
            className="ww-about-text"
            rows={9}
            value={text}
            maxLength={20000}
            onChange={(e) => set({ description: e.target.value })}
            placeholder="Каков этот мир, чем он отличается от других, где начинаются приключения…"
            aria-label="О мире"
          />
          <div className="ww-ideas">
            {ABOUT_PROMPTS.map((q) => (
              <button key={q} type="button" className="ww-chip" onClick={() => ask(q)}>
                <PenLine aria-hidden="true" /> {q}
              </button>
            ))}
          </div>
        </div>
        <ImagePicker value={d.image} onChange={(image) => set({ image })} query={d.name} shape="banner" label="Баннер мира" />
      </div>
    </div>
  )
}

/* ---------- 5. Летоисчисление ---------- */

export function EraStep({ d, set }: StepProps) {
  return (
    <div className="ww-step">
      <StepHeader kicker="Время" title="Какой сейчас год?" lead="Подпись к годам и текущий год. По ним хронология покажет, что было давно, а что — «сейчас»." />
      <div className="ww-era">
        <label className="wd-field">
          <span>Летоисчисление — подпись к годам</span>
          <input value={d.era ?? ''} maxLength={40} onChange={(e) => set({ era: e.target.value })} placeholder="ЛД, год Долин, от Падения…" />
        </label>
        <label className="wd-field">
          <span>Текущий год</span>
          <input
            type="number"
            value={d.current_year ?? ''}
            onChange={(e) => set({ current_year: e.target.value === '' ? null : Math.max(-1e6, Math.min(1e6, Math.trunc(Number(e.target.value) || 0))) })}
            placeholder="1492"
          />
        </label>
      </div>
      {d.current_year != null && <p className="ww-era-now">Сейчас идёт {yearLabel(d.current_year, d.era)}</p>}
    </div>
  )
}

/* ---------- 6. Развилка ---------- */

export function HubStep({ d, onPick }: { d: HomebrewSettingData; onPick: (p: HubPath) => void }) {
  return (
    <div className="ww-step">
      <StepHeader
        kicker="Наполнение"
        title="С чего начнём?"
        lead="Любые пути, в любом порядке. Заполненные отмечены галочкой. Когда хватит — «К итогу»: остальное можно дописать потом."
      />
      <div className="ww-hub">
        <WorldStarts d={d} onPick={onPick} order={hubOrder(d.purpose)} marks />
      </div>
    </div>
  )
}

/* ---------- 7. Итог ---------- */

export function SummaryStep({ d, worldId, onFinish }: { d: HomebrewSettingData; worldId: string | null; onFinish: () => void }) {
  const map = worldMap(d)
  const pages = d.pages ?? []
  const events = d.timeline?.length ?? 0
  const purposes = PURPOSES.filter((p) => d.purpose?.includes(p.id)).map((p) => p.label)
  const filled = CATEGORIES.map((c) => ({ c, n: pages.filter((p) => categoryOf(p) === c.id).length })).filter((x) => x.n > 0)
  const skipped = (v: string | null | undefined) => v || <i className="ww-skip">пропущено — можно вернуться</i>
  return (
    <div className="ww-step">
      <StepHeader kicker="Итог" title={d.name || 'Ваш мир'} lead="Вот что уже есть. Всё можно менять дальше в редакторе мира." />
      <div className="ww-summary">
        <figure className="ww-summary-map">
          {map?.image ? (
            <Img src={map.image} alt="Карта мира" />
          ) : (
            <span>
              <MapIcon aria-hidden="true" /> Карты пока нет
            </span>
          )}
        </figure>
        <dl className="ww-facts">
          <dt>Жанр</dt>
          <dd>{skipped(genreLabel(d.genre))}</dd>
          <dt>Для чего</dt>
          <dd>{skipped(purposes.join(', '))}</dd>
          <dt>Сейчас</dt>
          <dd>{skipped(d.current_year != null ? yearLabel(d.current_year, d.era) : d.era)}</dd>
          <dt>Эпохи</dt>
          <dd>{d.eras?.length ? d.eras.map((e) => e.name || 'Эпоха').join(' → ') : skipped(null)}</dd>
          <dt>Хронология</dt>
          <dd>{events ? `${events} ${plural(events, ['событие', 'события', 'событий'])}` : skipped(null)}</dd>
          <dt>Статьи</dt>
          <dd>{filled.length ? filled.map(({ c, n }) => `${c.many} · ${n}`).join(', ') : skipped(null)}</dd>
          {!!map?.pins.length && (
            <>
              <dt>Метки</dt>
              <dd>{map.pins.length} на карте</dd>
            </>
          )}
        </dl>
      </div>
      <div className="ww-next">
        <button type="button" className="cs-btn" onClick={onFinish}>
          <Check aria-hidden="true" /> Открыть мир в редакторе
        </button>
        {worldId && (
          <>
            <Link className="cs-btn cs-btn--ghost" to={`/homebrew/${worldId}`}>
              <Eye aria-hidden="true" /> Страница мира
            </Link>
            <Link className="cs-btn cs-btn--ghost" to={`/homebrew/new/book?setting=${worldId}&setting_name=${encodeURIComponent(d.name)}`}>
              <BookPlus aria-hidden="true" /> Написать книгу в этом мире
            </Link>
          </>
        )}
      </div>
      <p className="hb-work-hint">Показать мир другим — переключатель доступа вверху страницы.</p>
    </div>
  )
}
