/**
 * Виджеты страницы базы знаний. Хранятся в тексте заметки блоком кода, поэтому
 * переживают сервер и экспорт:
 *
 *   ```board                 доска: фото на булавках, стикеры, ярлыки страниц
 *   {"h":420,"items":[…]}
 *   ```
 *   ```random                таблица случайностей: строка — исход
 *   Слухи в таверне
 *   - Мельник видел огни на болотах
 *   - …
 *   ```
 */
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { Dices, FileText, ImagePlus, Link2, MessageCircle, Plus, StickyNote, Trash2 } from 'lucide-react'
import { uploadMedia } from '../../api'
import { Img } from '../../media'
import { useRoom } from '../RoomProvider'
import { rollInRoom, sendChat } from '../roomsApi'
import { errText } from '../table/parts'
import { Button, IconButton, Slider, TextField } from '../../ui/kit'

/* ---------- доска ---------- */

export interface BoardItem {
  id: string
  type: 'photo' | 'note' | 'page'
  /** доля ширины доски, 0..1 */
  x: number
  /** пиксели от верха */
  y: number
  /** наклон в градусах */
  r: number
  src?: string
  text?: string
  page?: string
  color?: 'yellow' | 'pink' | 'blue' | 'green'
}
interface BoardData {
  h: number
  items: BoardItem[]
}

const readBoard = (raw: string): BoardData => {
  try {
    const d = JSON.parse(raw || '{}') as Partial<BoardData>
    return { h: Math.max(240, Math.min(1400, Number(d.h) || 420)), items: Array.isArray(d.items) ? d.items : [] }
  } catch {
    return { h: 420, items: [] }
  }
}
const uid = () => Math.random().toString(36).slice(2, 9)
const COLORS: BoardItem['color'][] = ['yellow', 'pink', 'blue', 'green']

export function BoardWidget({
  raw,
  editable,
  onChange,
  onOpenPage,
  pages,
}: {
  raw: string
  editable: boolean
  onChange: (raw: string) => void
  onOpenPage: (title: string) => void
  pages: string[]
}) {
  const [data, setData] = useState<BoardData>(() => readBoard(raw))
  const [drag, setDrag] = useState<string | null>(null)
  const [edit, setEdit] = useState<string | null>(null)
  const [linking, setLinking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const grab = useRef<{ id: string; dx: number; dy: number; moved: boolean } | null>(null)
  const latest = useRef(data)
  latest.current = data

  // внешняя правка текста — перечитать
  useEffect(() => setData(readBoard(raw)), [raw])

  const commit = (next: BoardData) => {
    setData(next)
    onChange(JSON.stringify(next))
  }
  const place = (): Pick<BoardItem, 'x' | 'y' | 'r'> => ({
    x: 0.08 + Math.random() * 0.6,
    y: 24 + Math.random() * Math.max(40, data.h - 220),
    r: Math.round(Math.random() * 10 - 5),
  })
  const add = (it: Omit<BoardItem, 'id' | 'x' | 'y' | 'r'>) => commit({ ...data, items: [...data.items, { id: uid(), ...place(), ...it }] })

  const down = (e: RPointerEvent, it: BoardItem) => {
    if (!editable || (e.target as HTMLElement).closest('button, textarea')) return
    const el = box.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    grab.current = { id: it.id, dx: e.clientX - (rect.left + it.x * rect.width), dy: e.clientY - (rect.top + it.y), moved: false }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setDrag(it.id)
  }
  const move = (e: RPointerEvent) => {
    const g = grab.current
    const el = box.current
    if (!g || !el) return
    const rect = el.getBoundingClientRect()
    const x = Math.max(0, Math.min(0.92, (e.clientX - g.dx - rect.left) / rect.width))
    const y = Math.max(0, Math.min(data.h - 60, e.clientY - g.dy - rect.top))
    g.moved = true
    setData((d) => ({ ...d, items: d.items.map((x0) => (x0.id === g.id ? { ...x0, x, y } : x0)) }))
  }
  const up = () => {
    const g = grab.current
    grab.current = null
    setDrag(null)
    if (g?.moved) onChange(JSON.stringify(latest.current))
  }

  return (
    <div className="kb-board-wrap">
      <div className={`kb-board${editable ? ' is-edit' : ''}`} ref={box} style={{ height: data.h }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {data.items.length === 0 && <p className="kb-board-empty">{editable ? 'Приколите фото, записку или страницу' : 'Доска пуста'}</p>}
        {data.items.map((it) => (
          <div
            key={it.id}
            className={`kb-pin is-${it.type}${it.color ? ` is-${it.color}` : ''}${drag === it.id ? ' is-drag' : ''}`}
            style={{ left: `${it.x * 100}%`, top: it.y, rotate: `${it.r}deg` }}
            onPointerDown={(e) => down(e, it)}
            onDoubleClick={() => editable && it.type === 'note' && setEdit(it.id)}
          >
            <i className="kb-pin-head" aria-hidden="true" />
            {it.type === 'photo' && it.src && <Img src={it.src} alt={it.text ?? ''} draggable={false} />}
            {it.type === 'photo' && (edit === it.id ? null : it.text ? <figcaption>{it.text}</figcaption> : null)}
            {it.type === 'note' &&
              (edit === it.id ? (
                <textarea
                  className="kb-pin-text"
                  autoFocus
                  defaultValue={it.text}
                  onBlur={(e) => {
                    setEdit(null)
                    commit({ ...data, items: data.items.map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)) })
                  }}
                />
              ) : (
                <p>{it.text || (editable ? 'двойной щелчок — написать' : '')}</p>
              ))}
            {it.type === 'page' && (
              <button type="button" className="kb-pin-page" onClick={() => it.page && onOpenPage(it.page)}>
                <FileText aria-hidden="true" /> {it.page}
              </button>
            )}
            {editable && (
              <span className="kb-pin-tools">
                {it.type === 'note' && (
                  <button
                    type="button"
                    className="kb-pin-swatch"
                    onClick={() =>
                      commit({
                        ...data,
                        items: data.items.map((x) => (x.id === it.id ? { ...x, color: COLORS[(COLORS.indexOf(x.color ?? 'yellow') + 1) % COLORS.length] } : x)),
                      })
                    }
                    aria-label="Цвет"
                    title="Цвет"
                  >
                    <i className="kb-dot" />
                  </button>
                )}
                <IconButton danger label="Открепить" onClick={() => commit({ ...data, items: data.items.filter((x) => x.id !== it.id) })}>
                  <Trash2 aria-hidden="true" />
                </IconButton>
              </span>
            )}
          </div>
        ))}
      </div>
      {editable && (
        <div className="kb-board-bar">
          <Button variant="quiet" icon={<ImagePlus aria-hidden="true" />} onClick={() => file.current?.click()}>
            фото
          </Button>
          <Button variant="quiet" icon={<StickyNote aria-hidden="true" />} onClick={() => add({ type: 'note', text: '', color: 'yellow' })}>
            записка
          </Button>
          <span className="kb-board-link">
            <Button variant="quiet" icon={<Link2 aria-hidden="true" />} aria-expanded={linking} onClick={() => setLinking((v) => !v)}>
              страница
            </Button>
            {linking && (
              <span className="kb-board-pages">
                {pages.map((p) => (
                  <button key={p} type="button" className="kb-board-page-item" onClick={() => (add({ type: 'page', page: p }), setLinking(false))}>
                    {p}
                  </button>
                ))}
              </span>
            )}
          </span>
          <Slider
            className="kb-board-h"
            showLabel
            label="высота"
            min={240}
            max={1400}
            step={20}
            value={data.h}
            format={null}
            onChange={(h) => setData({ ...data, h })}
            onRelease={() => onChange(JSON.stringify(data))}
          />
          {error && <span className="tb-err">{error}</span>}
          <input
            ref={file}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              setError(null)
              try {
                const { url } = await uploadMedia(f)
                add({ type: 'photo', src: url, text: f.name.replace(/\.[^.]+$/, '') })
              } catch (err) {
                setError(errText(err))
              }
            }}
          />
        </div>
      )}
    </div>
  )
}

/* ---------- таблица случайностей ---------- */

export function parseRandom(raw: string): { title: string; rows: string[] } {
  const lines = raw.split(/\r?\n/).map((l) => l.trim())
  // пустой пункт «- » тоже строка: его как раз дописывают
  const ROW = /^([-*+]|\d+[.):])(\s+|$)/
  const rows = lines.filter((l) => ROW.test(l)).map((l) => l.replace(ROW, ''))
  const title = lines.find((l) => l && !ROW.test(l)) ?? 'Таблица случайностей'
  return { title, rows }
}

export const randomRaw = (title: string, rows: string[]) => [title, ...rows.map((r) => `- ${r}`)].join('\n')

/** onChange — таблицу правят прямо на странице (живой редактор) */
export function RandomWidget({ raw, canRoll = true, onChange }: { raw: string; canRoll?: boolean; onChange?: (raw: string) => void }) {
  const { roomId } = useRoom()
  const { title, rows } = parseRandom(raw)
  const [hit, setHit] = useState<number | null>(null)
  const [spin, setSpin] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  useEffect(() => () => clearInterval(timer.current), [])

  const roll = async () => {
    if (rows.length < 2) return
    setBusy(true)
    setError(null)
    setSaid(false)
    setHit(null)
    // пока сервер бросает, подсветка бежит по строкам
    timer.current = setInterval(() => setSpin(Math.floor(Math.random() * rows.length)), 70)
    try {
      const r = await rollInRoom(roomId, { expression: `1d${rows.length}`, label: title, visibility: 'dm' })
      await new Promise((ok) => setTimeout(ok, 450))
      setHit(Math.max(1, Math.min(rows.length, r.total)) - 1)
    } catch (e) {
      setError(errText(e))
    } finally {
      clearInterval(timer.current)
      setSpin(null)
      setBusy(false)
    }
  }

  return (
    <div className="kb-random">
      <header>
        {onChange ? (
          <TextField
            look="plain"
            size="sm"
            className="kb-random-title"
            value={title}
            placeholder="Таблица случайностей"
            onChange={(e) => onChange(randomRaw(e.target.value, rows))}
            aria-label="Название таблицы"
          />
        ) : (
          <b>{title}</b>
        )}
        <i>к{rows.length}</i>
        {canRoll && (
          <Button
            variant="frame"
            size="sm"
            icon={<Dices aria-hidden="true" />}
            disabled={busy || rows.length < 2}
            onClick={() => void roll()}
            title="Бросок видите только вы"
          >
            {busy ? 'бросаем…' : 'бросить'}
          </Button>
        )}
      </header>
      <ol>
        {rows.map((row, i) => (
          <li key={i} className={`${hit === i ? 'is-hit' : ''}${spin === i ? ' is-spin' : ''}`}>
            <span>{i + 1}</span>
            {onChange ? (
              <TextField
                look="plain"
                size="sm"
                className="kb-random-row"
                value={row}
                aria-label={`Исход ${i + 1}`}
                onChange={(e) =>
                  onChange(
                    randomRaw(
                      title,
                      rows.map((r, j) => (j === i ? e.target.value : r)),
                    ),
                  )
                }
                onKeyDown={(e) => {
                  const el = e.currentTarget
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    onChange(randomRaw(title, [...rows.slice(0, i + 1), '', ...rows.slice(i + 1)]))
                    requestAnimationFrame(() => (el.closest('ol')?.querySelectorAll('input')[i + 1] as HTMLInputElement | undefined)?.select())
                  } else if (e.key === 'Backspace' && !row) {
                    e.preventDefault()
                    onChange(
                      randomRaw(
                        title,
                        rows.filter((_, j) => j !== i),
                      ),
                    )
                    requestAnimationFrame(() => (el.closest('ol')?.querySelectorAll('input')[Math.max(0, i - 1)] as HTMLInputElement | undefined)?.focus())
                  }
                }}
              />
            ) : (
              <p>{row}</p>
            )}
            {hit === i && (
              <Button
                variant="quiet"
                icon={<MessageCircle aria-hidden="true" />}
                disabled={said}
                onClick={() =>
                  void sendChat(roomId, { text: `${title}: ${row}`, channel: 'ic' }).then(
                    () => setSaid(true),
                    (e) => setError(errText(e)),
                  )
                }
              >
                {said ? 'сказано' : 'сказать партии'}
              </Button>
            )}
          </li>
        ))}
      </ol>
      {onChange ? (
        <IconButton className="kb-random-add" label="Ещё исход" title={undefined} onClick={() => onChange(randomRaw(title, [...rows, '']))}>
          <Plus aria-hidden="true" />
        </IconButton>
      ) : (
        rows.length < 2 && <p className="kb-hint">Добавьте строки «- исход» — хотя бы две</p>
      )}
      {error && <p className="tb-err">{error}</p>}
    </div>
  )
}
