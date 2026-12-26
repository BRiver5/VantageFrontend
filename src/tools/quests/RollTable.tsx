/** Таблица бросков: диапазон и результат строками, кнопка бросает кость и подсвечивает выпавшее */
import { useState } from 'react'
import { Dices } from 'lucide-react'
import { Button, Select } from '../../ui/kit'
import { dieOf, parseRolls, rangeOf, splitRolls, type RollRow, type RollTable as Table } from './rolls'

/** короткие строки идут в несколько колонок, длинные читаются одной */
const isShort = (rows: RollRow[]) => rows.length > 12 && rows.every((r) => r.text.length <= 34)

export function RollTable({ rows, label, context = '' }: { rows: RollRow[]; label: string; context?: string }) {
  const [hit, setHit] = useState<number | null>(null)
  const sides = dieOf(rows)
  // шаги «1, 2, 3, 4» — не таблица: у неё есть диапазоны или кость названа рядом
  const die = sides && (rows.some((r) => r.to > r.from) || new RegExp(`к${sides}(?!\\d)`).test(context)) ? sides : null
  const wide = rows[rows.length - 1].to > 20
  const row = rows.find((r) => hit != null && hit >= r.from && hit <= r.to)
  return (
    <div className="qb-roll">
      {die && (
        <p className="qb-roll-bar">
          <Button size="sm" onClick={() => setHit(1 + Math.floor(Math.random() * die))}>
            <Dices aria-hidden="true" /> Бросить к{die}
          </Button>
          <span role="status">{row && `${hit}: ${row.text}`}</span>
        </p>
      )}
      <ul className={`qb-roll-rows${isShort(rows) ? ' is-short' : ''}`} aria-label={label}>
        {rows.map((r) => (
          <li key={r.from} className={r === row ? 'is-hit' : undefined}>
            <b>{rangeOf(r, wide)}</b>
            <span>{r.text}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Абзацы, в которых списки «1–4: …, 5–8: …» показаны таблицами */
export function RollParas({ text, label }: { text: string; label: string }) {
  return text.split('\n\n').map((p, i) => {
    const t = parseRolls(p)
    return t ? (
      <div key={i}>
        {t.intro && <p>{t.intro}</p>}
        <RollTable rows={t.rows} label={label} context={text} />
      </div>
    ) : (
      <p key={i}>{p}</p>
    )
  })
}

const isTable = (x: string | Table): x is Table => typeof x !== 'string'
const isTables = (b: string[] | Table[]): b is Table[] => typeof b[0] !== 'string'
/** «Пляж:» перед таблицей — это её название, а не пояснение */
const nameOf = (t: Table) => (t.intro.length <= 40 && t.intro.endsWith(':') ? t.intro.slice(0, -1) : null)

/** «Горгульи: 2к4…» — название встречи выделяем */
function Notes({ list }: { list: string[] }) {
  if (list.length === 1) return <p className="qb-synopsis">{list[0]}</p>
  return (
    <ul className="qb-act-rows qb-roll-notes">
      {list.map((x) => {
        const m = /^([^.:;]{2,40}): (.+)$/s.exec(x)
        return m ? (
          <li key={x}>
            <b>{m[1]}</b>
            <span>{m[2]}</span>
          </li>
        ) : (
          <li key={x} className="is-wide">
            {x}
          </li>
        )
      })}
    </ul>
  )
}

/** Таблицы по местности: на экране та, где сейчас отряд */
function ByPlace({ tables }: { tables: Table[] }) {
  const [place, setPlace] = useState(0)
  const name = nameOf(tables[place])!
  return (
    <>
      <Select
        className="qb-roll-place"
        label="Местность"
        value={String(place)}
        options={tables.map((t, i) => ({ value: String(i), label: nameOf(t)! }))}
        searchable={false}
        onChange={(v) => setPlace(Number(v))}
      />
      <RollTable key={place} rows={tables[place].rows} label={name} />
    </>
  )
}

/** Случайные встречи акта: соседние таблицы разных местностей — одним переключателем, соседние строки — одним списком */
export function ActEvents({ list }: { list: string[] }) {
  const parts = splitRolls(list)
  const blocks: (string[] | Table[])[] = []
  for (const x of parts) {
    const last = blocks[blocks.length - 1]
    if (isTable(x)) {
      if (last && isTables(last) && nameOf(x) && nameOf(last[0])) last.push(x)
      else blocks.push([x])
    } else if (last && !isTables(last)) last.push(x)
    else blocks.push([x])
  }
  return blocks.map((b, i) => {
    if (!isTables(b)) return <Notes key={i} list={b} />
    if (b.length > 1) return <ByPlace key={i} tables={b} />
    return (
      <div key={i}>
        {b[0].intro && <p className="qb-synopsis">{b[0].intro}</p>}
        <RollTable rows={b[0].rows} label={b[0].intro || 'Случайные встречи'} context={list.join(' ')} />
      </div>
    )
  })
}
