/**
 * Книга заклинаний: окно «Добавить заклинания» — волшебник вписывает в книгу, остальные готовят
 * из списка класса.
 */
import { useMemo, useState } from 'react'
import { BookPlus, Coins, Search } from 'lucide-react'
import type { Spell } from '../../api'
import { normSpellName } from '../../spellIndex'
import { SheetModal } from '../SheetModal'
import { SpellIcon } from '../../spellIcon'
import { ROMAN, circleName, type SpellPrep } from './spellModel'
import { Button, Checkbox, TextField } from '../../ui/kit'
import { focusSearch } from '../../input/touch'

/**
 * Добавить заклинания: волшебник вписывает в книгу из списка волшебника
 * (50 зм за круг — можно не списывать, если свиток нашли или мастер разрешил),
 * остальные берут из списка класса — сразу подготовленными, пока есть место.
 */
export function AddSpellsModal({
  prep,
  catalog,
  known,
  roomLeft,
  onClose,
}: {
  prep: SpellPrep
  catalog: Spell[]
  known: Set<string>
  roomLeft: number
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Map<string, Spell>>(new Map())
  const [pay, setPay] = useState(prep.canPay)
  const book = prep.mode === 'book'
  const cls = prep.className.toLocaleLowerCase('ru').trim()
  const q = query.toLocaleLowerCase('ru').trim()
  const pool = useMemo(
    () =>
      catalog
        .filter(
          (s) =>
            s.spell_level >= 1 &&
            s.spell_level <= prep.maxCircle &&
            !known.has(normSpellName(s.spell_name)) &&
            !!s.available_classes?.some((c) => c.toLocaleLowerCase('ru').trim() === cls),
        )
        .sort((a, b) => a.spell_level - b.spell_level || a.spell_name.localeCompare(b.spell_name, 'ru')),
    [catalog, prep.maxCircle, known, cls],
  )
  const shown = q ? pool.filter((s) => s.spell_name.toLocaleLowerCase('ru').includes(q)) : pool
  const circles = [...new Set(shown.map((s) => s.spell_level))]
  const cost = book ? [...picked.values()].reduce((sum, s) => sum + 50 * s.spell_level, 0) : 0
  const hours = book ? [...picked.values()].reduce((sum, s) => sum + 2 * s.spell_level, 0) : 0
  const poor = book && pay && cost > prep.gold

  const toggle = (s: Spell) =>
    setPicked((prev) => {
      const next = new Map(prev)
      if (next.has(s.id)) next.delete(s.id)
      else next.set(s.id, s)
      return next
    })

  const submit = () => {
    prep.onAdd(
      [...picked.values()].map((s) => ({ name: s.spell_name, level: s.spell_level, spell_id: s.id, spell_source: s.spell_source ?? null })),
      book && pay ? cost : 0,
    )
    onClose()
  }

  return (
    <SheetModal
      title={book ? 'Вписать в книгу' : 'Список класса'}
      kicker={book ? `заклинания волшебника до ${prep.maxCircle} круга` : `${prep.className} · до ${prep.maxCircle} круга`}
      tone="magic"
      visual={<BookPlus className="cw-smodal-glyph" aria-hidden="true" />}
      onClose={onClose}
      actions={
        <>
          {book && prep.canPay && (
            <Checkbox className="cw-prep-pay" checked={pay} onChange={setPay}>
              <Coins aria-hidden="true" /> списать {cost} зм{hours > 0 && <i> · {hours} ч работы</i>}
            </Checkbox>
          )}
          {!book && picked.size > 0 && (
            <span className="cw-field-note">
              {roomLeft >= picked.size ? 'Добавятся подготовленными.' : `Подготовленными — ${Math.max(0, roomLeft)}, остальные отложены.`}
            </span>
          )}
          <span className="cw-smodal-spacer" />
          <Button variant="primary" className="cw-next" disabled={picked.size === 0 || poor} onClick={submit}>
            <BookPlus aria-hidden="true" /> {book ? 'Вписать' : 'Добавить'}
            {picked.size > 0 && ` (${picked.size})`}
          </Button>
        </>
      }
    >
      {book && (
        <p className="cw-field-note">
          Найденное заклинание (свиток, чужая книга) переписывают в свою книгу: 2 часа и 50 зм за круг.{' '}
          {prep.canPay ? (
            <>
              В кошельке — {prep.gold} зм{poor && <b className="cw-prep-poor"> · не хватает золота</b>}.
            </>
          ) : (
            'Золото за запись спишет мастер.'
          )}
        </p>
      )}
      <TextField
        look="plain"
        size="sm"
        className="cw-prep-search"
        icon={<Search aria-hidden="true" />}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Найти заклинание"
        aria-label="Найти заклинание"
        autoFocus={focusSearch()}
      />
      {catalog.length === 0 ? (
        <p className="cw-field-note">Загружаю каталог…</p>
      ) : shown.length === 0 ? (
        <p className="cw-field-note">{pool.length === 0 ? 'Все доступные заклинания уже есть.' : 'Ничего не нашлось.'}</p>
      ) : (
        circles.map((circle) => (
          <section key={circle} className="cw-prep-group">
            <header className="cw-book-circle-head">
              <span className="cw-book-circle-num">{ROMAN[circle]}</span>
              <b>{circleName(circle)}</b>
              {book && <i>{50 * circle} зм</i>}
              <span className="cw-book-circle-line" aria-hidden="true" />
            </header>
            <div className="cw-prep-list">
              {shown
                .filter((s) => s.spell_level === circle)
                .map((s) => (
                  <Checkbox key={s.id} className={`cw-prep-row${picked.has(s.id) ? ' is-on' : ''}`} checked={picked.has(s.id)} onChange={() => toggle(s)}>
                    <SpellIcon spell={s} className="cw-prep-row-glyph" />
                    <span>
                      <b>{s.spell_name}</b>
                      <i>{[s.school, s.casting_time, s.concentration && 'концентрация', s.ritual && 'ритуал'].filter(Boolean).join(' · ')}</i>
                    </span>
                  </Checkbox>
                ))}
            </div>
          </section>
        ))
      )}
    </SheetModal>
  )
}
