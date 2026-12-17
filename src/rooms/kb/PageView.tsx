/**
 * База знаний: открытая страница — чтение и правка, сохранение с проверкой ревизии, обратные ссылки.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Eye, EyeOff, ImageOff, ImagePlus, MoreHorizontal, MoveHorizontal, Pin, PinOff, Trash2, Users } from 'lucide-react'
import { uploadMedia } from '../../api'
import { Img } from '../../media'
import type { ScreenNote } from '../../types/rooms'
import { MarkdownBody, type PageLookup } from './Markdown'
import { linksOf, parsePage, renameLinks, stripSecrets, writePage, type PageMeta } from './mdparse'
import { TypedPanel } from './PageTypes'
import { PAGE_TYPES, pageTypeOf, typePatch } from './pageKinds'
import type { PageType } from '../../types/rooms'
import { NoteConflict, norm, useKnowledge } from './context'
import { PageIcon } from './PageIcon'
import { LiveEditor } from './live/LiveEditor'
import { PageMapChips } from '../../maps/notes/PageMapChips'
import { PermissionsButton } from '../perms/PermissionsDialog'
import { PopOutButton } from '../../popout/PopOutWindow'
import { emitRoomCommand } from '../commands'

/* ---------- страница ---------- */

export function PageView({
  note,
  lookup,
  folders,
  onOpenTitle,
  onTag,
  backlinks,
}: {
  note: ScreenNote
  lookup: PageLookup
  folders: string[]
  onOpenTitle: (t: string) => void
  onTag: (t: string) => void
  backlinks: ScreenNote[]
}) {
  const kb = useKnowledge()!
  const [draft, setDraft] = useState(note.body)
  const [title, setTitle] = useState(note.title)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error' | 'conflict'>('idle')
  const [more, setMore] = useState(false)
  /** что не записалось из-за чужой правки: можно оставить своё */
  const lost = useRef<Partial<ScreenNote> | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pending = useRef<Partial<ScreenNote> | null>(null)
  const cover = useRef<HTMLInputElement>(null)
  const { meta } = parsePage(draft)
  // поля типа (квест, НИП, лавка) и раскрытые тайны правим здесь же и пишем той же очередью
  const [typed, setTyped] = useState<Partial<ScreenNote>>(() => ({ page_type: pageTypeOf(note), quest: note.quest, npc: note.npc, shop: note.shop }))
  const [revealed, setRevealed] = useState<string[]>(() => note.revealed_secrets ?? [])
  const [asPlayer, setAsPlayer] = useState(false)
  /** «взять свежую» пересоздаёт редактор с чужим текстом */
  const [generation, setGeneration] = useState(0)
  const view = { ...note, ...typed }

  const flush = useCallback(async () => {
    const patch = pending.current
    if (!patch) return
    pending.current = null
    setState('saving')
    try {
      await kb.update(note.id, patch)
      setState('saved')
    } catch (e) {
      if (e instanceof NoteConflict) {
        lost.current = { ...lost.current, ...patch }
        setState('conflict')
      } else setState('error')
    }
  }, [kb, note.id])
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      void flush()
    },
    [flush],
  )
  const queue = (patch: Partial<ScreenNote>) => {
    pending.current = { ...pending.current, ...patch }
    setState('idle')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void flush(), 700)
  }
  const setBody = (v: string) => {
    setDraft(v)
    queue({ body: v })
  }
  const setMeta = (patch: Partial<PageMeta>) => setBody(writePage({ ...parsePage(draft).meta, ...patch }, parsePage(draft).body))
  const patchTyped = (patch: Partial<ScreenNote>) => {
    setTyped((t) => ({ ...t, ...patch }))
    queue(patch)
  }
  /** «Раскрыть игрокам»: номер тайне редактор уже выдал сам */
  const toggleSecret = (id: string) => {
    const next = revealed.includes(id) ? revealed.filter((x) => x !== id) : [...revealed, id]
    setRevealed(next)
    queue({ revealed_secrets: next })
  }
  const pageRefs = (kb.notes ?? []).filter((n) => n.id !== note.id).map((n) => ({ id: n.id, title: n.title, page_type: pageTypeOf(n) }))

  /** Переименование: ссылки [[Старое]] в других страницах переписываются одним пакетом */
  const renameTo = async (next: string) => {
    const t = next.trim() || 'Без названия'
    if (t === note.title) return
    const old = note.title
    const linked = (kb.notes ?? []).filter((n) => n.id !== note.id && linksOf(n.body).includes(norm(old)))
    try {
      await kb.updateMany([{ id: note.id, title: t }, ...linked.map((n) => ({ id: n.id, body: renameLinks(n.body, old, t) }))])
    } catch (e) {
      setState(e instanceof NoteConflict ? 'conflict' : 'error')
    }
  }
  const keepMine = async () => {
    const patch = { ...lost.current, body: draft, title }
    lost.current = null
    setState('saving')
    try {
      await kb.update(note.id, patch, true)
      setState('saved')
    } catch {
      setState('error')
    }
  }
  const takeTheirs = () => {
    lost.current = null
    setDraft(note.body)
    setTitle(note.title)
    setGeneration((g) => g + 1)
    setState('idle')
  }

  const path = note.folder ?? ''

  return (
    <article className={`kb-page${meta.width === 'wide' ? ' is-wide' : ''}`}>
      {meta.cover ? (
        <div className="kb-cover">
          <Img src={meta.cover} alt="" />
        </div>
      ) : null}
      <input
        ref={cover}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try {
            setMeta({ cover: (await uploadMedia(f)).url })
          } catch {
            setState('error')
          }
        }}
      />
      <div className="kb-page-in">
        <header className="kb-pagehead">
          <input
            className="kb-title"
            value={title}
            maxLength={120}
            placeholder="Без названия"
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => void renameTo(title)}
            onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
          />
          <small className={`kb-save is-${state}`}>
            {state === 'saving' ? 'записываем…' : state === 'error' ? 'не записалось' : state === 'conflict' ? 'конфликт правок' : ''}
          </small>
          <button
            type="button"
            className={`kb-act${note.shared ? ' is-share' : ''}`}
            onClick={() => void kb.update(note.id, { shared: !note.shared })}
            aria-pressed={note.shared}
            title={note.shared ? 'Видят игроки. Скрыть' : 'Показать игрокам'}
            aria-label={note.shared ? 'Скрыть от игроков' : 'Показать игрокам'}
          >
            {note.shared ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
          </button>
          <PopOutButton
            kind="article"
            id={note.id}
            title={note.title || 'Страница'}
            compact
            onReturn={() => emitRoomCommand({ type: 'kb.open', id: note.id })}
          />
          <span className="kb-more-wrap">
            <button
              type="button"
              className={`kb-act${more ? ' is-on' : ''}`}
              onClick={() => setMore((v) => !v)}
              aria-expanded={more}
              title="Ещё"
              aria-label="Ещё"
            >
              <MoreHorizontal aria-hidden="true" />
            </button>
            {more && (
              <div
                className="kb-more"
                onClick={(e) => {
                  const t = e.target as HTMLElement
                  // права доступа открывают окно из самого меню: его не закрываем
                  if (t.closest('button') && !t.closest('.kb-more-keep')) setMore(false)
                }}
              >
                <label>
                  <span>тип</span>
                  <select value={view.page_type ?? 'page'} onChange={(e) => patchTyped(typePatch(view, e.target.value as PageType))}>
                    {PAGE_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>папка</span>
                  <input
                    list="kb-folders"
                    defaultValue={path}
                    placeholder="корень"
                    onBlur={(e) => {
                      const v =
                        e.target.value
                          .split('/')
                          .map((x) => x.trim())
                          .filter(Boolean)
                          .join('/') || null
                      if (v !== (note.folder ?? null)) void kb.update(note.id, { folder: v })
                    }}
                  />
                  <datalist id="kb-folders">
                    {folders.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </label>
                <hr />
                <button type="button" onClick={() => cover.current?.click()}>
                  <ImagePlus aria-hidden="true" /> {meta.cover ? 'сменить обложку' : 'обложка'}
                </button>
                {meta.cover && (
                  <button type="button" onClick={() => setMeta({ cover: undefined })}>
                    <ImageOff aria-hidden="true" /> убрать обложку
                  </button>
                )}
                <button type="button" onClick={() => setMeta({ width: meta.width === 'wide' ? 'normal' : 'wide' })}>
                  <MoveHorizontal aria-hidden="true" /> {meta.width === 'wide' ? 'узкая страница' : 'широкая страница'}
                </button>
                <button type="button" onClick={() => void kb.update(note.id, { pinned: !note.pinned })}>
                  {note.pinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />} {note.pinned ? 'открепить' : 'закрепить'}
                </button>
                <button type="button" onClick={() => setAsPlayer((v) => !v)}>
                  <Users aria-hidden="true" /> {asPlayer ? 'как видит мастер' : 'глазами игроков'}
                </button>
                <span className="kb-more-keep">
                  <PermissionsButton kind="notes" docId={note.id} title={note.title || 'Страница'} className="" />
                  <PageMapChips pageId={note.id} title={note.title} onClose={kb.close} />
                </span>
                <hr />
                <button type="button" className="is-danger" onClick={() => confirm(`Удалить «${note.title}»?`) && void kb.remove(note.id)}>
                  <Trash2 aria-hidden="true" /> удалить
                </button>
              </div>
            )}
          </span>
        </header>
        {state === 'conflict' && (
          <div className="kb-conflict" role="alert">
            <span>Эту страницу только что изменили в другой вкладке. Ваши последние правки не записаны.</span>
            <button type="button" className="kb-chip" onClick={takeTheirs}>
              взять свежую
            </button>
            <button type="button" className="kb-chip is-on" onClick={() => void keepMine()}>
              оставить мою
            </button>
          </div>
        )}
        {meta.tags.length > 0 && (
          <div className="kb-tags">
            {meta.tags.map((t) => (
              <button key={t} type="button" className="kb-tag" onClick={() => onTag(t)}>
                #{t}
              </button>
            ))}
          </div>
        )}
        <TypedPanel note={view} onPatch={patchTyped} pages={pageRefs} onOpenPage={(id) => kb.setCurrent(id)} />
        <div className="kb-main">
          {asPlayer ? (
            <div className="kb-doc is-player-view">
              <MarkdownBody src={stripSecrets(draft, revealed)} pages={lookup} onOpen={onOpenTitle} />
            </div>
          ) : (
            <LiveEditor
              key={`${note.id}:${generation}`}
              value={parsePage(draft).body}
              onChange={(v) => setBody(writePage(parsePage(draft).meta, v))}
              pages={pageRefs}
              ctx={{ pages: lookup, onOpen: onOpenTitle, revealed, onReveal: toggleSecret }}
            />
          )}
        </div>
        {backlinks.length > 0 && (
          <footer className="kb-backlinks">
            <h4>Ссылаются сюда</h4>
            {backlinks.map((b) => (
              <button key={b.id} type="button" onClick={() => kb.setCurrent(b.id)}>
                <PageIcon type={b.page_type} />
                {b.title}
              </button>
            ))}
          </footer>
        )}
      </div>
    </article>
  )
}
