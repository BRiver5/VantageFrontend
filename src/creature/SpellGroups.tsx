/**
 * Существо-заклинатель: заклинания компактной таблицей (как табличный вид каталога). Круги
 * («1 уровень (4 ячейки)», «2/день каждое») — строками-подписями, строка ведёт на страницу
 * заклинания, глаз в последней колонке открывает его карточку попапом.
 * Заклинания ищутся в каталоге редакции существа по названию.
 */
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Eye } from 'lucide-react'
import type { CreatureSpellcasting, Spell } from '../api'
import type { Edition } from '../editions/edition'
import { useCatalogList } from '../create/useCatalog'
import { SpellDetails } from '../create/steps/SpellsStep'
import { normSpellName } from '../spellIndex'
import { IconButton } from '../ui/kit'

/** Каталог заклинаний редакции: название -> запись; грузится, только если у существа есть заклинания */
export function useSpellsByName(enabled: boolean, edition: Edition | undefined) {
  const { items } = useCatalogList<Spell>('spells', enabled, edition)
  return useMemo(() => {
    const map = new Map<string, Spell>()
    for (const s of items) {
      const key = normSpellName(s.spell_name)
      if (key && !map.has(key)) map.set(key, s)
    }
    return map
  }, [items])
}

/** Строки описания без списков заклинаний: их заменяет таблица */
export function withoutSpellLists(lines: string[], sc: CreatureSpellcasting): string[] {
  const captions = sc.groups.map((g) => g.caption.toLocaleLowerCase('ru')).filter(Boolean)
  if (!captions.length) return lines
  return lines.filter((line) => {
    const low = line.toLocaleLowerCase('ru')
    return !captions.some((c) => low.startsWith(c))
  })
}

const COLS = 8
const short = (s: string | null | undefined, max: number) => (s && s.length > max ? `${s.slice(0, max - 1)}…` : s)
/** «120 футов» → «120 фт» */
const ft = (s: string | null | undefined) => s?.replace(/\s*(футов|фута|фут)(?![а-яё])/gi, ' фт')

export function SpellGroups({ sc, spells }: { sc: CreatureSpellcasting; spells: Map<string, Spell> }) {
  const [open, setOpen] = useState<Spell | null>(null)
  return (
    <div className="tbl-wrap trait-spell-table">
      <table className="tbl">
        <thead>
          <tr>
            <th className="tbl-num">Круг</th>
            <th>Название</th>
            <th>Школа</th>
            <th>Время</th>
            <th>Дистанция</th>
            <th>Длительность</th>
            <th className="tbl-flags-col">К · Р</th>
            <th className="trait-spell-eye" aria-label="Карточка" />
          </tr>
        </thead>
        <tbody>
          {sc.groups.map((g, gi) => [
            g.caption ? (
              <tr key={`g${gi}`} className="trait-spell-group-row">
                <td colSpan={COLS}>{g.caption}</td>
              </tr>
            ) : null,
            ...g.spells.map((sp, si) => {
              const s = spells.get(normSpellName(sp.name))
              const name = s?.spell_name ?? sp.name
              const cell = (content: ReactNode, first = false) =>
                s ? (
                  <Link to={`/spells/${s.id}`} tabIndex={first ? undefined : -1}>
                    {content ?? '—'}
                  </Link>
                ) : (
                  <span>{content ?? '—'}</span>
                )
              return (
                <tr key={`${gi}-${si}`}>
                  <td className="tbl-num">{cell(s ? (s.spell_level === 0 ? '◈' : s.spell_level) : null)}</td>
                  <td className="tbl-name">
                    {cell(
                      <>
                        {name}
                        {sp.note && <i className="trait-spell-note"> {sp.note}</i>}
                      </>,
                      true,
                    )}
                  </td>
                  <td className="tbl-dim">{cell(s?.school)}</td>
                  <td>{cell(s?.casting_time?.replace(/^(1 реакция),.*$/i, '$1'))}</td>
                  <td>{cell(ft(s?.range))}</td>
                  <td>{cell(short(s?.duration?.replace(/^\s*концентрация\s*,?\s*/i, '').replace(/^вплоть\s+/i, ''), 22))}</td>
                  <td className="tbl-flags-col">
                    {cell(
                      s && (s.concentration || s.ritual) ? (
                        <span className="tbl-flags">
                          {s.concentration && (
                            <i className="tbl-flag is-conc" title="Концентрация">
                              К
                            </i>
                          )}
                          {s.ritual && (
                            <i className="tbl-flag is-ritual" title="Ритуал">
                              Р
                            </i>
                          )}
                        </span>
                      ) : (
                        ''
                      ),
                    )}
                  </td>
                  <td className="trait-spell-eye">
                    {s && (
                      <IconButton onClick={() => setOpen(s)} label={`Карточка: ${name}`} title="Карточка заклинания">
                        <Eye aria-hidden="true" />
                      </IconButton>
                    )}
                  </td>
                </tr>
              )
            }),
          ])}
        </tbody>
      </table>
      {open && <SpellDetails spell={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
