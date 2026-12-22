/** Шаги мастера мира: по одному вопросу на экран. Каждый пишет прямо в данные мира — мир сохраняется сам. */
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BookPlus, Eye, Map as MapIcon, PenLine } from 'lucide-react'
import type { HomebrewSettingData, WorldPurpose } from '../../../api/homebrewTypes'
import { StepHeader } from '../../../create/steps/ui'
import { Img } from '../../../media'
import { plural } from '../../../lib/plural'
import { ImagePicker, type Setter } from '../../fields'
import { GenInput } from '../../../tools/generators/genField'
import { CATEGORIES, WORLD_NAMEGEN, categoryOf, worldMap, yearLabel } from '../worldModel'
import { WorldStarts } from '../WorldStarts'
import { ABOUT_PROMPTS, GENRE, GENRES, PURPOSES, genreLabel, hubOrder, type HubPath } from './wizardModel'
import { IconButton, TextArea, TextField } from '../../../ui/kit'

type StepProps = { d: HomebrewSettingData; set: Setter<HomebrewSettingData> }

/* ---------- 1. Название ---------- */

export function NameStep({ d, set, nameHint, onNext }: StepProps & { nameHint: string; onNext: () => void }) {
  return (
    <div className="ww-step">
      <StepHeader title="Как называется ваш мир?" />
      <GenInput
        gen={WORLD_NAMEGEN}
        hint={nameHint}
        what="название мира"
        className="ww-name"
        wrapClass="ww-name-row"
        value={d.name}
        maxLength={120}
        autoFocus
        aria-label="Название мира"
        onValue={(name) => set({ name })}
        onKeyDown={(e) => e.key === 'Enter' && d.name.trim() && onNext()}
      />
    </div>
  )
}

/* ---------- 2. Жанр ---------- */

export function GenreStep({ d, set }: StepProps) {
  const custom = d.genre && !GENRE[d.genre] ? d.genre : ''
  return (
    <div className="ww-step">
      <StepHeader title="Каким будет этот мир?" />
      <ul className="ww-tiles">
        {GENRES.map((g) => (
          <li key={g.id}>
            <button
              type="button"
              className={d.genre === g.id ? 'is-on' : undefined}
              aria-pressed={d.genre === g.id}
              title={g.hint}
              onClick={() => set({ genre: d.genre === g.id ? null : g.id })}
            >
              <g.icon aria-hidden="true" />
              <b>{g.label}</b>
            </button>
          </li>
        ))}
      </ul>
      <TextField
        look="plain"
        className="ww-custom"
        value={custom}
        maxLength={200}
        placeholder="Или своё: мистический вестерн, космоопера…"
        aria-label="Свой жанр"
        onChange={(e) => set({ genre: e.target.value || null })}
      />
    </div>
  )
}

/* ---------- 3. Для чего ---------- */

export function PurposeStep({ d, set }: StepProps) {
  const chosen = d.purpose ?? []
  const toggle = (id: WorldPurpose) => set({ purpose: chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id] })
  return (
    <div className="ww-step">
      <StepHeader title="Для чего этот мир?" lead="Можно несколько" />
      <ul className="ww-tiles is-four">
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
  // вопрос-подсказка вместо пачки кнопок: каждый клик дописывает следующий
  const [q, setQ] = useState(0)
  const ask = () => {
    set({ description: `${text.trimEnd()}${text.trim() ? '\n\n' : ''}${ABOUT_PROMPTS[q % ABOUT_PROMPTS.length]} ` })
    setQ(q + 1)
  }
  return (
    <div className="ww-step">
      <StepHeader title="Пара слов о мире" />
      <div className="ww-about">
        <div className="ww-about-main">
          <TextArea
            className="ww-about-text"
            value={text}
            maxLength={20000}
            onChange={(e) => set({ description: e.target.value })}
            placeholder="Каков этот мир, чем он отличается от других, где начинаются приключения…"
            aria-label="О мире"
          />
          <IconButton className="ww-ask" onClick={ask} label="Подсказать вопрос">
            <PenLine aria-hidden="true" />
          </IconButton>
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
      <StepHeader title="Какой сейчас год?" />
      <div className="ww-era">
        <TextField
          look="plain"
          className="ww-era-field"
          label="Год"
          type="number"
          value={d.current_year ?? ''}
          onChange={(e) => set({ current_year: e.target.value === '' ? null : Math.max(-1e6, Math.min(1e6, Math.trunc(Number(e.target.value) || 0))) })}
          placeholder="1492"
        />
        <TextField
          look="plain"
          className="ww-era-field"
          label="Летоисчисление"
          value={d.era ?? ''}
          maxLength={40}
          onChange={(e) => set({ era: e.target.value })}
          placeholder="ЛД, от Падения…"
        />
      </div>
      {d.current_year != null && <p className="ww-era-now">Сейчас идёт {yearLabel(d.current_year, d.era)}</p>}
    </div>
  )
}

/* ---------- 6. Развилка ---------- */

export function HubStep({ d, onPick }: { d: HomebrewSettingData; onPick: (p: HubPath) => void }) {
  return (
    <div className="ww-step">
      <StepHeader title="С чего начнём?" />
      <div className="ww-hub">
        <WorldStarts d={d} onPick={onPick} order={hubOrder(d.purpose)} marks />
      </div>
    </div>
  )
}

/* ---------- 7. Итог ---------- */

export function SummaryStep({ d, worldId, access }: { d: HomebrewSettingData; worldId: string | null; access?: ReactNode }) {
  const map = worldMap(d)
  const pages = d.pages ?? []
  const events = d.timeline?.length ?? 0
  const purposes = PURPOSES.filter((p) => d.purpose?.includes(p.id)).map((p) => p.label)
  const filled = CATEGORIES.map((c) => ({ c, n: pages.filter((p) => categoryOf(p) === c.id).length })).filter((x) => x.n > 0)
  const skipped = (v: string | null | undefined) => v || <i className="ww-skip">—</i>
  return (
    <div className="ww-step">
      <StepHeader title={d.name || 'Ваш мир'} />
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
        <div className="ww-summary-side">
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
          {worldId && (
            <div className="ww-next">
              <Link className="ww-link" to={`/homebrew/${worldId}`}>
                <Eye aria-hidden="true" /> Страница мира
              </Link>
              <Link className="ww-link" to={`/homebrew/new/book?setting=${worldId}&setting_name=${encodeURIComponent(d.name)}`}>
                <BookPlus aria-hidden="true" /> Книга в этом мире
              </Link>
            </div>
          )}
          {access}
        </div>
      </div>
    </div>
  )
}
