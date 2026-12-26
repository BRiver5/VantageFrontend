/**
 * База знаний: открытая страница — чтение и правка, сохранение с проверкой ревизии, обратные ссылки.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Eye, EyeOff, ImageOff, ImagePlus, KeyRound, MoreHorizontal, MoveHorizontal, Pin, PinOff, Trash2, Users } from 'lucide-react'
import { uploadMedia } from '../../api'
import { Img } from '../../media'
import type { ScreenNote } from '../../types/rooms'
import { MarkdownBody, type PageLookup } from './Markdown'
import { linksOf, parsePage, renameLinks, stripSecrets, writePage, type PageMeta } from './mdparse'
import { TypedPanel } from './PageTypes'
import { NpcMaker } from '../../npc/NpcMaker'
import type { NpcPageDraft } from '../../npc/npcPage'
import { NPC_DEFAULT, PAGE_TYPES, pageTypeOf, typePatch } from './pageKinds'
import type { PageType } from '../../types/rooms'
import { NoteConflict, norm, useKnowledge } from './context'
import { PageIcon } from './PageIcon'
import { LiveEditor } from './live/LiveEditor'
import { PageMapChips } from '../../maps/notes/PageMapChips'
import { PermissionsDialog } from '../perms/PermissionsDialog'
import { PopOutButton } from '../../popout/PopOutWindow'
import { emitRoomCommand } from '../commands'
import { Button, IconButton, Menu, MenuItem, Select, TextField } from '../../ui/kit'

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
  const [perms, setPerms] = useState(false)
  // «на карту» и «показать на карте»: ответ, если карты на столе нет
  const [mapMsg, setMapMsg] = useState<string | null>(null)
  const sayMap = (t: string) => {
    setMapMsg(t)
    setTimeout(() => setMapMsg((m) => (m === t ? null : m)), 3200)
  }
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

  const [making, setMaking] = useState(false)
  /** НИП из генератора — в эту страницу: написанное мастером остаётся, пустой шаблон заменяется */
  const fillNpc = async (page: NpcPageDraft) => {
    const { meta: kept, body } = parsePage(draft)
    const own = body.split('\n').some((l) => l.trim() && !l.startsWith('#'))
    setBody(writePage(kept, own ? `${page.body}\n${body}` : page.body))
    patchTyped({ npc: { ...NPC_DEFAULT, ...typed.npc, role: page.npc.role, portrait: page.npc.portrait ?? typed.npc?.portrait ?? null } })
    setGeneration((g) => g + 1)
    setTitle(page.title)
    await flush()
    await renameTo(page.title)
  }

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
          {mapMsg && (
            <small className="kb-save is-error" role="status">
              {mapMsg}
            </small>
          )}
          <IconButton
            on={!!note.shared}
            label={note.shared ? 'Скрыть от игроков' : 'Показать игрокам'}
            title={note.shared ? 'Видят игроки. Скрыть' : 'Показать игрокам'}
            onClick={() => void kb.update(note.id, { shared: !note.shared })}
          >
            {note.shared ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
          </IconButton>
          <PopOutButton
            kind="article"
            id={note.id}
            title={note.title || 'Страница'}
            className="ui-icon-btn"
            compact
            onReturn={() => emitRoomCommand({ type: 'kb.open', id: note.id })}
          />
          <Menu
            align="end"
            label="Ещё"
            trigger={({ open, toggle }) => (
              <IconButton className={open ? 'is-on' : undefined} label="Ещё" aria-expanded={open} onClick={toggle}>
                <MoreHorizontal aria-hidden="true" />
              </IconButton>
            )}
          >
            <span className="kb-more-field">
              <span>тип</span>
              <Select
                size="sm"
                label="тип"
                value={view.page_type ?? 'page'}
                options={PAGE_TYPES.map((t) => ({ value: t.id, label: t.label }))}
                onChange={(v: PageType) => patchTyped(typePatch(view, v))}
              />
            </span>
            <FolderField path={path} folders={folders} onCommit={(v) => v !== (note.folder ?? null) && void kb.update(note.id, { folder: v })} />
            <hr />
            <MenuItem icon={<ImagePlus aria-hidden="true" />} onClick={() => cover.current?.click()}>
              {meta.cover ? 'сменить обложку' : 'обложка'}
            </MenuItem>
            {meta.cover && (
              <MenuItem icon={<ImageOff aria-hidden="true" />} onClick={() => setMeta({ cover: undefined })}>
                убрать обложку
              </MenuItem>
            )}
            <MenuItem icon={<MoveHorizontal aria-hidden="true" />} onClick={() => setMeta({ width: meta.width === 'wide' ? 'normal' : 'wide' })}>
              {meta.width === 'wide' ? 'узкая страница' : 'широкая страница'}
            </MenuItem>
            <MenuItem
              icon={note.pinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
              onClick={() => void kb.update(note.id, { pinned: !note.pinned })}
            >
              {note.pinned ? 'открепить' : 'закрепить'}
            </MenuItem>
            <MenuItem icon={<Users aria-hidden="true" />} onClick={() => setAsPlayer((v) => !v)}>
              {asPlayer ? 'как видит мастер' : 'глазами игроков'}
            </MenuItem>
            <MenuItem icon={<KeyRound aria-hidden="true" />} onClick={() => setPerms(true)} title="Кто из игроков что видит и может">
              права доступа
            </MenuItem>
            <PageMapChips pageId={note.id} title={note.title} onClose={kb.close} onSay={sayMap} />
            <hr />
            <MenuItem danger icon={<Trash2 aria-hidden="true" />} onClick={() => confirm(`Удалить «${note.title}»?`) && void kb.remove(note.id)}>
              удалить
            </MenuItem>
          </Menu>
          {perms && <PermissionsDialog kind="notes" docId={note.id} title={note.title || 'Страница'} onClose={() => setPerms(false)} />}
        </header>
        {state === 'conflict' && (
          <div className="kb-conflict" role="alert">
            <span>Эту страницу только что изменили в другой вкладке. Ваши последние правки не записаны.</span>
            <Button variant="quiet" onClick={takeTheirs}>
              взять свежую
            </Button>
            <Button variant="primary" size="sm" onClick={() => void keepMine()}>
              оставить мою
            </Button>
          </div>
        )}
        {meta.tags.length > 0 && (
          <div className="kb-tags">
            {meta.tags.map((t) => (
              <Button key={t} variant="quiet" onClick={() => onTag(t)}>
                #{t}
              </Button>
            ))}
          </div>
        )}
        <TypedPanel note={view} onPatch={patchTyped} pages={pageRefs} onOpenPage={(id) => kb.setCurrent(id)} onMakeNpc={() => setMaking(true)} />
        {making && <NpcMaker done="Записать" onClose={() => setMaking(false)} onDone={fillNpc} />}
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
              <button key={b.id} type="button" className="kb-backlink-item" onClick={() => kb.setCurrent(b.id)}>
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

/** Папка страницы в меню «Ещё»: записывается при уходе из поля, по Enter и когда меню закрыли щелчком мимо */
function FolderField({ path, folders, onCommit }: { path: string; folders: string[]; onCommit: (folder: string | null) => void }) {
  const value = useRef(path)
  const done = useRef(path)
  const commit = useRef(onCommit)
  useEffect(() => {
    commit.current = onCommit
  })
  const flush = () => {
    if (value.current === done.current) return
    done.current = value.current
    commit.current(
      value.current
        .split('/')
        .map((x) => x.trim())
        .filter(Boolean)
        .join('/') || null,
    )
  }
  useEffect(() => () => flush(), [])
  return (
    <label className="kb-more-field">
      <span>папка</span>
      <TextField
        look="plain"
        size="sm"
        list="kb-folders"
        defaultValue={path}
        placeholder="корень"
        onChange={(e) => (value.current = e.target.value)}
        onBlur={flush}
        onKeyDown={(e) => e.key === 'Enter' && flush()}
      />
      <datalist id="kb-folders">
        {folders.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>
    </label>
  )
}
