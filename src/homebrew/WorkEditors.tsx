/**
 * Большие формы Мастерской: книга (модуль с главами) и мир (вики со страницами).
 * Слева — главы/страницы (перетаскиваются), справа — текст в редакторе базы знаний: Markdown,
 * [[ссылки]] между главами/страницами, картинки, карточки каталога и своих записей (вкладка «Своё»).
 */
import { useEffect, useMemo, useState, type DragEvent } from 'react'
import { BookOpen, GripVertical, Plus, Trash2 } from 'lucide-react'
import { listHomebrew, type HomebrewBookData, type HomebrewChapter } from '../api'
import { Editor } from '../rooms/kb/Editor'
import { Area, ImagePicker, Text, type Setter } from './fields'
import { newPartId } from './model'
import { GenInput } from '../tools/generators/genField'
import { slotOf } from '../tools/generators/genNames'

interface Part {
  id: string
  title: string
}

/** Список глав/страниц: выбор, перетаскивание, добавление и удаление */
function PartList<T extends Part>({
  title,
  icon: Icon,
  parts,
  current,
  onPick,
  onChange,
  make,
  addLabel,
  filter,
}: {
  title: string
  icon: typeof BookOpen
  parts: T[]
  current: string | null
  onPick: (id: string) => void
  onChange: (next: T[]) => void
  make: () => T
  addLabel: string
  filter?: (p: T) => boolean
}) {
  const [dragId, setDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const drop = (target: string) => (e: DragEvent) => {
    e.preventDefault()
    setOverId(null)
    if (!dragId || dragId === target) return
    const from = parts.findIndex((p) => p.id === dragId)
    const to = parts.findIndex((p) => p.id === target)
    if (from < 0 || to < 0) return
    const next = [...parts]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    onChange(next)
    setDragId(null)
  }
  const add = () => {
    const p = make()
    onChange([...parts, p])
    onPick(p.id)
  }
  const remove = (p: T) => {
    if (!window.confirm(`Удалить «${p.title || 'без названия'}» вместе с текстом?`)) return
    const next = parts.filter((x) => x.id !== p.id)
    onChange(next)
    if (current === p.id && next.length) onPick(next[0].id)
  }
  const shown = filter ? parts.filter(filter) : parts
  return (
    <nav className="hb-parts" aria-label={title}>
      <b className="hb-parts-title">
        <Icon aria-hidden="true" /> {title}
      </b>
      <ol>
        {shown.map((p, i) => (
          <li
            key={p.id}
            className={`${current === p.id ? 'is-on' : ''}${overId === p.id ? ' is-over' : ''}`}
            draggable
            onDragStart={(e) => {
              setDragId(p.id)
              e.dataTransfer.effectAllowed = 'move'
            }}
            onDragOver={(e) => {
              e.preventDefault()
              setOverId(p.id)
            }}
            onDragLeave={() => setOverId((o) => (o === p.id ? null : o))}
            onDrop={drop(p.id)}
            onDragEnd={() => {
              setDragId(null)
              setOverId(null)
            }}
          >
            <GripVertical className="hb-parts-grip" aria-hidden="true" />
            <button type="button" className="hb-parts-pick" onClick={() => onPick(p.id)} aria-current={current === p.id ? 'true' : undefined}>
              {p.title || `Без названия ${i + 1}`}
            </button>
            <button type="button" className="hb-parts-del" onClick={() => remove(p)} title="Удалить" aria-label="Удалить">
              <Trash2 aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="hb-add-section" onClick={add}>
        <Plus aria-hidden="true" /> {addLabel}
      </button>
    </nav>
  )
}

/* ---------- книга ---------- */

export function BookEditor({ d, set }: { d: HomebrewBookData; set: Setter<HomebrewBookData> }) {
  const chapters = useMemo(() => d.chapters ?? [], [d.chapters])
  const [current, setCurrent] = useState<string | null>(chapters[0]?.id ?? null)
  const ch = chapters.find((c) => c.id === current) ?? chapters[0] ?? null
  const [worlds, setWorlds] = useState<{ id: string; name: string }[]>([])
  useEffect(() => {
    listHomebrew({ kind: 'setting', card: true }).then(
      (list) => setWorlds(list.map((w) => ({ id: w.id, name: w.name }))),
      () => setWorlds([]),
    )
  }, [])
  const patch = (id: string, p: Partial<HomebrewChapter>) => set({ chapters: chapters.map((c) => (c.id === id ? { ...c, ...p } : c)) })
  const titles = useMemo(() => chapters.map((c) => c.title).filter(Boolean), [chapters])
  const pages = useMemo(() => chapters.map((c) => ({ id: c.id, title: c.title })), [chapters])

  return (
    <div className="hb-work">
      <div className="hb-work-about">
        <Area label="О чём книга — для обложки и ленты" value={d.description} onChange={(description) => set({ description })} rows={3} />
        <div className="hb-grid">
          <Text label="Уровни героев" value={d.level_range} onChange={(level_range) => set({ level_range })} placeholder="1–4" />
          <label className="it-field">
            <span>Мир</span>
            <select
              className="hb-select"
              value={d.setting_id ?? ''}
              onChange={(e) => {
                const w = worlds.find((x) => x.id === e.target.value)
                set({ setting_id: w?.id ?? null, setting_name: w?.name ?? null })
              }}
            >
              <option value="">— без своего мира —</option>
              {worlds.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="hb-work-split">
        <PartList
          title="Главы"
          icon={BookOpen}
          parts={chapters}
          current={ch?.id ?? null}
          onPick={setCurrent}
          onChange={(next) => set({ chapters: next })}
          make={() => ({ id: newPartId(), title: `Глава ${chapters.length + 1}`, body: '' })}
          addLabel="Глава"
        />
        {ch ? (
          <div className="hb-work-page" key={ch.id}>
            <div className="hb-work-page-head">
              <GenInput
                gen="misc-book"
                sample={slotOf(ch.id)}
                hint="Название главы"
                what="название главы"
                className="hb-work-page-title"
                value={ch.title}
                maxLength={200}
                aria-label="Название главы"
                onValue={(title) => patch(ch.id, { title })}
              />
              <ImagePicker value={ch.image} onChange={(image) => patch(ch.id, { image })} query={ch.title} shape="art" label="Арт главы" />
            </div>
            <Editor value={ch.body} onChange={(body) => patch(ch.id, { body })} titles={titles} pages={pages} />
            <p className="hb-work-hint">
              [[Название главы]] — ссылка на другую главу. Кнопка «Вставить карточку» → «Своё» — ваш монстр или предмет прямо в тексте: читатель поставит монстра
              в трекер одним нажатием.
            </p>
          </div>
        ) : (
          <p className="hb-note">Добавьте первую главу.</p>
        )}
      </div>
    </div>
  )
}
