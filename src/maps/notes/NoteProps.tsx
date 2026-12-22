/** Свойства метки в конструкторе: страница, подпись, значок, размер, цвет, видимость */
import { useEffect, useState } from 'react'
import { BookOpen, Trash2 } from 'lucide-react'
import { listNotes } from '../../rooms/roomsApi'
import type { ScreenNote } from '../../types/rooms'
import type { NoteInput } from '../layers/api'
import type { MapNote } from '../layers/types'
import { openKbPage } from './bus'
import { NOTE_ICONS, NOTE_TINTS } from './icons'
import { Button, Checkbox, Slider } from '../../ui/kit'
import { Num, Pick } from '../../scene-editor/fields'

export function NoteProps({ roomId, note, onChange, onRemove }: { roomId: string; note: MapNote; onChange: (patch: NoteInput) => void; onRemove: () => void }) {
  const [pages, setPages] = useState<ScreenNote[] | null>(null)
  const [label, setLabel] = useState(note.label)
  useEffect(() => {
    let alive = true
    listNotes(roomId).then(
      (l) => alive && setPages([...l].sort((a, b) => a.title.localeCompare(b.title, 'ru'))),
      () => alive && setPages([]),
    )
    return () => {
      alive = false
    }
  }, [roomId])
  const commitLabel = () => label !== note.label && onChange({ label: label.trim() })
  const page = pages?.find((p) => p.id === note.page_id)
  return (
    <section className="ly-props">
      <h3>Метка</h3>
      <Pick
        label="Страница"
        value={note.page_id ?? ''}
        options={[
          { value: '', label: '— без страницы —' },
          ...(pages ?? []).map((p) => ({ value: p.id, label: `${p.folder ? `${p.folder} / ` : ''}${p.title || 'Без названия'}` })),
        ]}
        onChange={(v) => onChange({ page_id: v || null })}
      />
      {note.page_id && (
        <p className="ly-hint">
          {page ? (page.shared ? 'Страницу видят игроки: метка видна им целиком.' : 'Страница закрыта от игроков.') : 'Страница не найдена.'}{' '}
          <Button variant="link" onClick={() => note.page_id && openKbPage(note.page_id)}>
            <BookOpen aria-hidden="true" /> открыть
          </Button>
        </p>
      )}
      <Num
        label="Подпись"
        value={label}
        maxLength={120}
        placeholder={page?.title ?? 'Без подписи'}
        onChange={(e) => setLabel(e.target.value)}
        onBlur={commitLabel}
        onKeyDown={(e) => e.key === 'Enter' && commitLabel()}
      />
      <div className="ly-icons" role="radiogroup" aria-label="Значок">
        {NOTE_ICONS.map((i) => (
          <button
            key={i.id}
            type="button"
            role="radio"
            aria-checked={note.icon === i.id}
            className={`ly-icon-tile${note.icon === i.id ? ' is-on' : ''}`}
            title={i.label}
            aria-label={i.label}
            onClick={() => onChange({ icon: i.id })}
          >
            {i.glyph}
          </button>
        ))}
      </div>
      <Slider showLabel label="Размер" min={16} max={128} step={4} value={note.size} format={null} onChange={(size) => onChange({ size })} />
      <div className="ly-tints" role="radiogroup" aria-label="Цвет">
        {NOTE_TINTS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={(note.tint ?? NOTE_TINTS[0]) === c}
            className={`ly-swatch${(note.tint ?? NOTE_TINTS[0]) === c ? ' is-on' : ''}`}
            style={{ background: c }}
            aria-label={`Цвет ${c}`}
            onClick={() => onChange({ tint: c })}
          />
        ))}
        <input type="color" value={note.tint ?? NOTE_TINTS[0]} onChange={(e) => onChange({ tint: e.target.value })} aria-label="Свой цвет" />
      </div>
      <Checkbox checked={note.always_visible} onChange={(v) => onChange({ always_visible: v })}>
        видна всегда (сквозь туман)
      </Checkbox>
      {note.page_id && (
        <Checkbox checked={!!note.limited} onChange={(v) => onChange({ limited: v })}>
          без доступа к странице — только подпись
        </Checkbox>
      )}
      <Checkbox checked={!!note.hidden} onChange={(v) => onChange({ hidden: v })}>
        только мастеру
      </Checkbox>
      <Button variant="quiet" danger onClick={onRemove} title="Страница базы знаний останется">
        <Trash2 aria-hidden="true" /> Убрать метку
      </Button>
    </section>
  )
}
