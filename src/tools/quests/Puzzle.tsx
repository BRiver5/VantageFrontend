/**
 * Шифры и головоломки: раздатка для игроков (лист бумаги) и карточка мастера с подсказками и решением.
 * Одни и те же компоненты — в досье задания и на странице /tools/puzzles.
 */
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { Eye, EyeOff, Lightbulb } from 'lucide-react'
import type { Puzzle, PuzzleHandout } from '../../api/quests'
import { FONTS, cssFamily, useFontReady, type FontId } from '../../languages/fonts'
import { Button } from '../../ui/kit'

/** Знаки чужого письма: латиница и цифры, нарисованные шрифтом письменности */
function Runes({ font, text, className }: { font: string; text: string; className?: string }) {
  const id = (font in FONTS ? font : 'thorass') as FontId
  const ready = useFontReady(id)
  return (
    <span
      className={`pz-runes${ready ? '' : ' is-loading'}${className ? ` ${className}` : ''}`}
      style={{ fontFamily: `'${cssFamily(FONTS[id])}', serif` } as CSSProperties}
    >
      {text}
    </span>
  )
}

/** Лист для игроков: печатается отдельно от решения */
export function Handout({ h, title }: { h: PuzzleHandout; title?: string }) {
  return (
    <figure className={`pz-paper is-${h.type}`}>
      {title && <figcaption className="pz-paper-title">{title}</figcaption>}
      {h.type === 'text' && <p className="pz-cipher">{h.text}</p>}
      {(h.type === 'lines' || h.type === 'poem') && (
        <ol className={h.type === 'poem' ? 'pz-poem' : 'pz-lines'}>
          {h.lines.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ol>
      )}
      {h.type === 'runes' && (
        <>
          <p className="pz-cipher is-runes">
            <Runes font={h.font} text={h.text} />
          </p>
          {h.known.length > 0 && (
            <table className="pz-key">
              <tbody>
                <tr>
                  {h.known.map(([letter, glyph]) => (
                    <td key={letter}>
                      <Runes font={h.font} text={glyph} />
                    </td>
                  ))}
                </tr>
                <tr>
                  {h.known.map(([letter]) => (
                    <td key={letter}>{letter}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          )}
        </>
      )}
      {h.type === 'lock' && (
        <>
          <ul className="pz-discs">
            {h.items.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <ul className="pz-inscription">
            {h.lines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </>
      )}
      {h.type === 'logic' && (
        <>
          <ul className="pz-testimony">
            {h.lines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
          <LogicGrid people={h.people} rooms={h.rooms} items={h.items} />
        </>
      )}
      {h.type === 'riddle' && <blockquote className="pz-riddle">{h.text}</blockquote>}
      {h.type === 'ledger' && (
        <ul className="pz-ledger">
          {h.lines.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
      )}
      {h.type === 'scraps' && (
        <ul className="pz-scraps">
          {h.pieces.map((x, i) => (
            <li key={i} style={{ rotate: `${((i * 37) % 7) - 3}deg` }}>
              {x}
            </li>
          ))}
        </ul>
      )}
      {h.type === 'compare' && (
        <>
          <ul className="pz-reference">
            {h.reference.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
          <ol className="pz-compare">
            {h.items.map((it) => (
              <li key={it.label}>
                <b>{it.label}</b>
                <ul>
                  {it.lines.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </>
      )}
      {h.note && <p className="pz-note">{h.note}</p>}
    </figure>
  )
}

/** Пустая сетка «кто — где — с чем»: игроки вычёркивают по показаниям */
function LogicGrid({ people, rooms, items }: { people: string[]; rooms: string[]; items: string[] }) {
  return (
    <table className="pz-grid">
      <thead>
        <tr>
          <th />
          {rooms.map((r) => (
            <th key={r} scope="col">
              <span>{r}</span>
            </th>
          ))}
          {items.map((r, i) => (
            <th key={r} scope="col" className={i === 0 ? 'is-split' : ''}>
              <span>{r}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {people.map((p) => (
          <tr key={p}>
            <th scope="row">{p}</th>
            {rooms.map((r) => (
              <td key={r} />
            ))}
            {items.map((r, i) => (
              <td key={r} className={i === 0 ? 'is-split' : ''} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Карточка мастера: раздатка, где найти, подсказки по одной и решение под спойлером */
export function PuzzleCard({ p, where, compact = false }: { p: Puzzle; where?: string; compact?: boolean }) {
  const [hints, setHints] = useState(0)
  const [open, setOpen] = useState(false)
  return (
    <article className={`pz-card${compact ? ' is-compact' : ''}`}>
      <header className="pz-head">
        <small>
          {p.kind_label} · {p.difficulty_label} · Сл {p.dc}
          {where ? ` · ${where}` : ''}
        </small>
        {!compact && <h3>{p.title}</h3>}
      </header>
      {p.found && <p className="pz-found">{p.found}</p>}
      <Handout h={p.handout} title={compact ? undefined : p.title} />
      <div className="pz-actions">
        <Button variant="quiet" onClick={() => setHints((n) => Math.min(p.hints.length, n + 1))} disabled={hints >= p.hints.length}>
          <Lightbulb aria-hidden="true" /> {hints === 0 ? 'Подсказка' : `Ещё подсказка (${hints}/${p.hints.length})`}
        </Button>
        <Button variant="quiet" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />} {open ? 'Скрыть решение' : 'Решение'}
        </Button>
      </div>
      {hints > 0 && (
        <ol className="pz-hints">
          {p.hints.slice(0, hints).map((h, i) => (
            <li key={i}>{h}</li>
          ))}
        </ol>
      )}
      <div className={`pz-solution${open ? ' is-open' : ''}`}>
        <dl className="pz-rows">
          <div>
            <dt>Ответ</dt>
            <dd className="pz-answer">{p.solution}</dd>
          </div>
          <div>
            <dt>Ключ</dt>
            <dd>{p.key}</dd>
          </div>
          <div>
            <dt>Как решать</dt>
            <dd>{p.steps}</dd>
          </div>
          {p.check && (
            <div>
              <dt>Если застряли</dt>
              <dd>{p.check}</dd>
            </div>
          )}
          {p.fail && (
            <div>
              <dt>Ошибка</dt>
              <dd>{p.fail}</dd>
            </div>
          )}
        </dl>
        {p.table && p.handout.type !== 'runes' && <KeyTable pairs={p.table} />}
        {p.table && p.handout.type === 'runes' && <KeyTable pairs={p.table} font={p.handout.font} />}
        {p.grid && (
          <table className="pz-key is-grid">
            <tbody>
              {p.grid.map((row, i) => (
                <tr key={i}>
                  {row.map((c, j) => (
                    <td key={j}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {p.source && (
          <figure className="pz-source">
            <figcaption>{p.source.title}</figcaption>
            <ol>
              {p.source.lines.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ol>
          </figure>
        )}
        {p.answer && (
          <table className="pz-key is-answer">
            <tbody>
              {p.answer.map((a) => (
                <tr key={a.who} className={a.who === p.culprit ? 'is-culprit' : ''}>
                  <th scope="row">{a.who}</th>
                  <td>{a.room}</td>
                  <td>{a.item}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </article>
  )
}

function KeyTable({ pairs, font }: { pairs: [string, string][]; font?: string }) {
  return (
    <table className="pz-key">
      <tbody>
        <tr>
          {pairs.map(([a]) => (
            <td key={a}>{a}</td>
          ))}
        </tr>
        <tr>
          {pairs.map(([a, b]) => (
            <td key={a}>{font ? <Runes font={font} text={b} /> : b}</td>
          ))}
        </tr>
      </tbody>
    </table>
  )
}
