/**
 * Большие формы Мастерской: книга (модуль с главами) и мир (вики со страницами).
 * Слева — главы/страницы (перетаскиваются), справа — текст в редакторе базы знаний: Markdown,
 * [[ссылки]] между главами/страницами, картинки, карточки каталога и своих записей (вкладка «Своё»).
 */
import { useEffect, useMemo, useState, type DragEvent } from 'react'
import { BookOpen, FileText, GripVertical, Plus, Trash2 } from 'lucide-react'
import { listHomebrew, type HomebrewBookData, type HomebrewChapter, type HomebrewSettingData, type HomebrewWikiPage } from '../api'
import { Editor } from '../rooms/kb/Editor'
import { Area, ImagePicker, ListText, Text, type Setter } from './fields'
import { newPartId } from './model'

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
              <input className="hb-work-page-title" value={ch.title} maxLength={200} placeholder="Название главы" aria-label="Название главы" onChange={(e) => patch(ch.id, { title: e.target.value })} />
              <ImagePicker value={ch.image} onChange={(image) => patch(ch.id, { image })} query={ch.title} shape="banner" label="Арт главы" />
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

/* ---------- мир ---------- */

export function SettingEditor({ d, set }: { d: HomebrewSettingData; set: Setter<HomebrewSettingData> }) {
  const pages = useMemo(() => d.pages ?? [], [d.pages])
  const [current, setCurrent] = useState<string | null>(pages[0]?.id ?? null)
  const [tag, setTag] = useState<string | null>(null)
  const page = pages.find((p) => p.id === current) ?? null
  const patch = (id: string, p: Partial<HomebrewWikiPage>) => set({ pages: pages.map((x) => (x.id === id ? { ...x, ...p } : x)) })
  const titles = useMemo(() => pages.map((p) => p.title).filter(Boolean), [pages])
  const embedPages = useMemo(() => pages.map((p) => ({ id: p.id, title: p.title })), [pages])
  const tags = useMemo(() => [...new Set(pages.flatMap((p) => p.tags ?? []))].sort((a, b) => a.localeCompare(b, 'ru')), [pages])

  return (
    <div className="hb-work">
      <div className="hb-work-about is-world">
        <Area label="Каков этот мир — пара абзацев для обложки и ленты" value={d.description} onChange={(description) => set({ description })} rows={3} />
        <ImagePicker value={d.map_image} onChange={(map_image) => set({ map_image })} query={d.name} shape="banner" label="Карта мира" />
      </div>

      {!!tags.length && (
        <p className="hb-world-tags">
          <button type="button" className={`hb-tag${!tag ? ' is-on' : ''}`} onClick={() => setTag(null)}>
            все
          </button>
          {tags.map((t) => (
            <button key={t} type="button" className={`hb-tag${tag === t ? ' is-on' : ''}`} onClick={() => setTag(tag === t ? null : t)}>
              #{t}
            </button>
          ))}
        </p>
      )}

      <div className="hb-work-split">
        <PartList
          title="Страницы"
          icon={FileText}
          parts={pages}
          current={page?.id ?? null}
          onPick={setCurrent}
          onChange={(next) => set({ pages: next })}
          make={() => ({ id: newPartId(), title: '', body: '', tags: tag ? [tag] : [] })}
          addLabel="Страница"
          filter={tag ? (p) => p.tags?.includes(tag) : undefined}
        />
        {page ? (
          <div className="hb-work-page" key={page.id}>
            <div className="hb-work-page-head">
              <input
                className="hb-work-page-title"
                value={page.title}
                maxLength={200}
                autoFocus={!page.title}
                placeholder="Город, регион, фракция, бог…"
                aria-label="Название страницы"
                onChange={(e) => patch(page.id, { title: e.target.value })}
              />
              <ImagePicker value={page.image} onChange={(image) => patch(page.id, { image })} query={page.title} shape="banner" label="Арт страницы" />
            </div>
            <ListText key={`tags-${page.id}`} label="Теги — группы страниц: город, фракция, бог" value={page.tags} onChange={(t) => patch(page.id, { tags: t.map((x) => x.toLowerCase()) })} placeholder="город, побережье" />
            <Editor value={page.body} onChange={(body) => patch(page.id, { body })} titles={titles} pages={embedPages} />
            <p className="hb-work-hint">[[Название страницы]] — ссылка на другую страницу мира; несуществующую можно создать позже, ссылка оживёт сама.</p>
          </div>
        ) : (
          <div className="hb-work-page is-empty">
            <p className="hb-note">Страница мира — это место, народ, фракция или божество. Начните с главного города или региона.</p>
          </div>
        )}
      </div>
    </div>
  )
}
