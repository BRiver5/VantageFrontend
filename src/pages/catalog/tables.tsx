/**
 * Табличный вид каталога: для длинных списков (заклинания, бестиарий) строка
 * читается быстрее карточки — название, круг/ПО и ключевые параметры в столбцах.
 */
import { Link } from 'react-router-dom'
import { LayoutGrid, Rows3 } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatCR, sizeRu } from '../../api'
import type { BookMap, Creature, Spell } from '../../api'
import { creatureBaseType, dangerTier } from './creatures'

export interface TableColumn<T> {
  head: string
  className?: string
  cell: (item: T, bookMap: BookMap) => ReactNode
}

export type CatalogView = 'cards' | 'table'

export function CatalogTable<T extends { id: string }>({
  items,
  columns,
  href,
  bookMap,
}: {
  items: T[]
  columns: TableColumn<T>[]
  href: (item: T) => string
  bookMap: BookMap
}) {
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.head} className={c.className}>{c.head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const to = href(item)
            return (
              <tr key={item.id}>
                {columns.map((c) => (
                  <td key={c.head} className={c.className}>
                    {/* ссылка в каждой ячейке: вся строка кликабельна, а таблица остаётся таблицей */}
                    <Link to={to} tabIndex={c === columns[0] ? undefined : -1}>{c.cell(item, bookMap) ?? '—'}</Link>
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function ViewToggle({ value, onChange }: { value: CatalogView; onChange: (v: CatalogView) => void }) {
  return (
    <div className="view-toggle" role="group" aria-label="Вид списка">
      <button type="button" className={value === 'cards' ? 'is-on' : ''} aria-pressed={value === 'cards'} onClick={() => onChange('cards')} title="Карточки">
        <LayoutGrid aria-hidden="true" />
      </button>
      <button type="button" className={value === 'table' ? 'is-on' : ''} aria-pressed={value === 'table'} onClick={() => onChange('table')} title="Таблица">
        <Rows3 aria-hidden="true" />
      </button>
    </div>
  )
}

const short = (s: string | null | undefined, max = 24) => (s && s.length > max ? `${s.slice(0, max - 1)}…` : s)

export const spellColumns: TableColumn<Spell>[] = [
  { head: 'Круг', className: 'tbl-num', cell: (s) => (s.spell_level === 0 ? '◈' : s.spell_level) },
  { head: 'Название', className: 'tbl-name', cell: (s) => s.spell_name },
  { head: 'Школа', className: 'tbl-dim', cell: (s) => s.school },
  { head: 'Время', cell: (s) => short(s.casting_time, 20) },
  { head: 'Дистанция', cell: (s) => s.range },
  {
    head: 'Длительность',
    cell: (s) => short(s.duration?.replace(/^\s*концентрация\s*,?\s*/i, ''), 22),
  },
  {
    head: 'К · Р',
    className: 'tbl-flags-col',
    cell: (s) => (
      <span className="tbl-flags">
        {s.concentration && <i className="tbl-flag is-conc" title="Концентрация">К</i>}
        {s.ritual && <i className="tbl-flag is-ritual" title="Ритуал">Р</i>}
      </span>
    ),
  },
  { head: 'Источник', className: 'tbl-dim', cell: (s, books) => (s.spell_source ? books[s.spell_source]?.book_code : null) },
]

export const creatureColumns: TableColumn<Creature>[] = [
  {
    head: 'ПО',
    className: 'tbl-num',
    cell: (c) => {
      const tier = dangerTier(c.challenge_rating)
      return <span style={tier ? { color: tier.color } : undefined}>{formatCR(c.challenge_rating)}</span>
    },
  },
  { head: 'Название', className: 'tbl-name', cell: (c) => c.name },
  { head: 'Тип', className: 'tbl-dim', cell: (c) => creatureBaseType(c) },
  { head: 'Размер', cell: (c) => sizeRu(c.size) },
  { head: 'КД', className: 'tbl-num', cell: (c) => c.ac },
  { head: 'Хиты', className: 'tbl-num', cell: (c) => c.hp },
  { head: 'Скорость', cell: (c) => (c.speed != null ? `${c.speed} фт.` : null) },
  { head: 'Источник', className: 'tbl-dim', cell: (c, books) => (c.book_source_id ? books[c.book_source_id]?.book_code : null) },
]
