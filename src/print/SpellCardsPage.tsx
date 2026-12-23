/**
 * /characters/:id/spell-cards — карточки заклинаний героя для печати: 63 × 88 мм,
 * по 9 на A4, с линиями реза. `?only=prepared` — только готовые к сотворению
 * (заговоры, подготовленные и дарованные), `?auto=1` — сразу окно печати.
 * Шрифт подбирается заранее по оценке длины (spellCards.ts), а уже на странице
 * карточка, текст которой всё-таки не влез, уменьшает кегль ещё немного.
 */
import { useLayoutEffect, useMemo, useRef } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ChevronLeft, Loader2, Printer, ScrollText } from 'lucide-react'
import { cleanDescription } from '../api'
import { Button, buttonClass } from '../ui/kit'
import { grantedNote, layoutSpellCards, pagesOf, componentsText, type SpellCard } from './spellCards'
import { usePrintData, usePrintDocument, type PrintData } from './usePrintData'
import './print-sheet.css'

export default function SpellCardsPage() {
  const { id } = useParams<{ id: string }>()
  const [params, setParams] = useSearchParams()
  const onlyPrepared = params.get('only') === 'prepared'
  const state = usePrintData(id)
  const ready = state.status === 'ready'
  usePrintDocument(ready, params.get('auto') === '1', ready ? `${state.data.view.basic_info.name || 'Герой'} — карточки заклинаний` : null)

  const setOnly = (prepared: boolean) => {
    const next = new URLSearchParams(params)
    next.delete('auto')
    if (prepared) next.set('only', 'prepared')
    else next.delete('only')
    setParams(next, { replace: true })
  }

  return (
    <div className="ps-root">
      <nav className="ps-toolbar">
        <Link to={`/characters/${id}`} className="back-link back-link--btn">
          <ChevronLeft aria-hidden="true" /> к листу
        </Link>
        <span className="ps-toolbar-seg" role="group" aria-label="Какие заклинания">
          <button type="button" className={!onlyPrepared ? 'is-on' : ''} aria-pressed={!onlyPrepared} onClick={() => setOnly(false)}>
            все
          </button>
          <button type="button" className={onlyPrepared ? 'is-on' : ''} aria-pressed={onlyPrepared} onClick={() => setOnly(true)}>
            подготовленные
          </button>
        </span>
        <span className="ps-toolbar-hint">9 карточек 63 × 88 мм на лист A4. Масштаб печати — 100 %, без «подогнать по размеру».</span>
        <Link to={`/characters/${id}/print`} className={buttonClass({ variant: 'quiet' })}>
          <ScrollText aria-hidden="true" /> лист героя
        </Link>
        <Button variant="primary" onClick={() => window.print()} disabled={!ready}>
          <Printer aria-hidden="true" /> Печать
        </Button>
      </nav>
      {state.status === 'loading' && (
        <p className="muted ps-status">
          <Loader2 className="cw-spin" aria-hidden="true" /> Готовим карточки…
        </p>
      )}
      {state.status === 'error' && <p className="auth-error ps-status">{state.message}</p>}
      {ready && <CardSheets data={state.data} onlyPrepared={onlyPrepared} />}
    </div>
  )
}

/** Все карточки героя по кругам и алфавиту */
function heroCards(data: PrintData, onlyPrepared: boolean): SpellCard[] {
  const list = data.view.spellcasting.spells_known
    .map((sp) => {
      const s = data.lookup(sp)
      return { sp, s, level: sp.level >= 0 ? sp.level : (s?.spell_level ?? 0), note: grantedNote(sp) }
    })
    .filter((x) => !onlyPrepared || x.level === 0 || x.sp.prepared || x.note)
    .sort((a, b) => a.level - b.level || a.sp.name.localeCompare(b.sp.name, 'ru'))
  return list.flatMap(({ sp, s, level, note }, i) =>
    layoutSpellCards(
      {
        name: s?.spell_name ?? sp.name,
        level,
        school: s?.school,
        castingTime: s?.casting_time,
        range: s?.range,
        components: s ? componentsText(s.components) : null,
        material: s?.components?.material ? s.material_components : null,
        duration: s?.duration,
        concentration: s?.concentration,
        ritual: s?.ritual,
        text: s ? cleanDescription(s.description) : 'Описание не найдено в справочнике.',
        higherLevels: s ? cleanDescription(s.higher_levels) : null,
        note,
        prepared: sp.prepared,
      },
      `${i}:${sp.name}`,
    ),
  )
}

function CardSheets({ data, onlyPrepared }: { data: PrintData; onlyPrepared: boolean }) {
  const cards = useMemo(() => heroCards(data, onlyPrepared), [data, onlyPrepared])
  if (!cards.length) {
    return <p className="muted ps-status">{onlyPrepared ? 'Подготовленных заклинаний нет.' : 'У героя нет заклинаний.'}</p>
  }
  return (
    <div className="psc-sheets">
      {pagesOf(cards).map((page, i) => (
        <section key={i} className="psc-page">
          {page.map((c) => (
            <CardView key={c.key} card={c} />
          ))}
        </section>
      ))}
    </div>
  )
}

/** Мельче этого текст на карточке не делаем: дальше уже не прочесть */
const MIN_PT = 5

function CardView({ card }: { card: SpellCard }) {
  const textRef = useRef<HTMLDivElement>(null)
  // оценка ширины букв приблизительна: если текст всё же вылез — ужимаем по четверти пункта
  useLayoutEffect(() => {
    const el = textRef.current
    if (!el) return
    let pt = card.fontPt
    el.style.fontSize = `${pt}pt`
    while (el.scrollHeight > el.clientHeight + 1 && pt > MIN_PT) {
      pt -= 0.25
      el.style.fontSize = `${pt}pt`
    }
  }, [card])

  return (
    <article className="psc-card">
      <header className="psc-head">
        <h3 className="psc-title">
          {card.title}
          {card.parts > 1 && card.part > 1 && <span className="psc-part"> · продолжение</span>}
        </h3>
        <p className="psc-kicker">
          {card.kicker}
          {card.note && <> · {card.note}</>}
        </p>
      </header>
      {card.facts && (
        <dl className="psc-facts">
          {card.facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <div ref={textRef} className="psc-text" style={{ fontSize: `${card.fontPt}pt` }}>
        {card.paragraphs.map((p, i) => (
          <p key={i}>
            {p.lead && <b>{p.lead} </b>}
            {p.text}
          </p>
        ))}
      </div>
      <footer className="psc-foot">
        {card.parts > 1 ? (
          <span>
            {card.part < card.parts ? 'продолжение на следующей карточке →' : 'окончание'} · {card.part}/{card.parts}
          </span>
        ) : (
          <span />
        )}
      </footer>
    </article>
  )
}
