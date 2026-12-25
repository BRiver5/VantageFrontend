/** Мастерская: свои записи. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useAuth } from '../../auth/AuthContext'
import { copyHomebrew, deleteHomebrew, listHomebrew, updateHomebrew, type Homebrew } from '../../api'
import { CreateList } from '../CreateMenu'
import type { CardActions } from '../browse'
import { ShareDialog } from '../posts'
import { homebrewLink } from '../model'
import { PublishDialog } from '../publish'
import { LastWork, Workbench } from '../Workbench'
import { copyText } from '../../lib/clipboard'
import { useAsync } from '../../hooks/useAsync'
import { UNDO_MS, errorText, type SectionId, type Status, type Toast } from './model'
import { Failed, Loading } from './Grid'
import { Tabs, type TabOption } from '../../ui/kit'
import { useTakeAndTrack } from './useTakeAndTrack'

/* ---------- моё ---------- */

const STATUS_OPTIONS: TabOption<Status>[] = [
  { value: 'all', label: 'Все' },
  { value: 'draft', label: 'Черновики' },
  { value: 'pub', label: 'Опубликованные' },
]

export function MyLibrary({
  q,
  section,
  status,
  onStatus,
  onCounts,
  onToast,
}: {
  q: string
  section: SectionId
  status: Status
  onStatus: (s: Status) => void
  /** сколько записей в каждом разделе — числа в списке разделов */
  onCounts: (n: Partial<Record<SectionId, number>>) => void
  onToast: (t: Toast) => void
}) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [items, setItems] = useState<Homebrew[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [publishing, setPublishing] = useState<Homebrew | null>(null)
  const [sharing, setSharing] = useState<Homebrew | null>(null)
  const pendingDelete = useRef(new Map<string, number>())
  const track = useTakeAndTrack(onToast)

  const userId = user?.id ?? null
  useAsync(
    [userId],
    () => {
      if (!userId) return
      setItems(null)
      setError(null)
      return listHomebrew({ card: true })
    },
    (list) => setItems([...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at))),
    (e: unknown) => setError(errorText(e)),
  )

  // ушли со страницы, пока висел тост «Отменить», — удаляем сразу
  useEffect(() => {
    const pending = pendingDelete.current
    return () => {
      for (const [id, t] of pending) {
        window.clearTimeout(t)
        void deleteHomebrew(id).catch(() => undefined)
      }
    }
  }, [])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (items ?? []).filter(
      (h) =>
        (section === 'feed' || h.kind === section) &&
        (status === 'all' || (status === 'pub') === (h.visibility === 'public')) &&
        (!needle || h.name.toLowerCase().includes(needle)),
    )
  }, [items, status, q, section])

  useEffect(() => {
    const n: Partial<Record<SectionId, number>> = { feed: items?.length ?? 0 }
    for (const h of items ?? []) n[h.kind] = (n[h.kind] ?? 0) + 1
    onCounts(n)
  }, [items, onCounts])

  const replace = (next: Homebrew) =>
    setItems(
      (list) =>
        list?.map((h) => (h.id === next.id ? ({ ...next, data: { ...h.data, name: next.data.name, image: next.data.image ?? null } } as Homebrew) : h)) ?? null,
    )

  const actions: CardActions = {
    onOpen: (h) => navigate(`/homebrew/${h.id}`),
    onTracker: track.onTracker,
    onPublish: (h) => setPublishing(h),
    onShare: (h) => setSharing(h),
    onUnpublish: async (h) => {
      try {
        replace(await updateHomebrew(h.id, { visibility: 'private' }))
        onToast({ text: `«${h.name}» снята с публикации`, undo: () => void updateHomebrew(h.id, { visibility: 'public' }).then(replace) })
      } catch (e) {
        onToast({ text: errorText(e) })
      }
    },
    onLink: async (h) => {
      try {
        if (h.visibility === 'private') replace(await updateHomebrew(h.id, { visibility: 'link' }))
        if (!(await copyText(homebrewLink(h.id)))) return onToast({ text: homebrewLink(h.id) })
        onToast({ text: h.visibility === 'private' ? 'Доступ по ссылке открыт — ссылка скопирована' : 'Ссылка скопирована' })
      } catch (e) {
        onToast({ text: errorText(e) })
      }
    },
    onDuplicate: async (h) => {
      try {
        const copy = await copyHomebrew(h.id)
        setItems((list) => (list ? [copy, ...list] : list))
        onToast({ text: `Копия «${h.name}» готова` })
      } catch (e) {
        onToast({ text: errorText(e) })
      }
    },
    onDelete: (h) => {
      setItems((list) => list?.filter((x) => x.id !== h.id) ?? null)
      const t = window.setTimeout(() => {
        pendingDelete.current.delete(h.id)
        deleteHomebrew(h.id).catch((e: unknown) => {
          setItems((list) => (list ? [h, ...list] : list))
          onToast({ text: errorText(e) })
        })
      }, UNDO_MS)
      pendingDelete.current.set(h.id, t)
      onToast({
        text: `«${h.name}» удалена`,
        undo: () => {
          window.clearTimeout(pendingDelete.current.get(h.id))
          pendingDelete.current.delete(h.id)
          setItems((list) => (list ? [h, ...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at)) : list))
        },
      })
    },
  }

  if (error) return <Failed text={error} />
  if (!items) return <Loading text="Открываем…" />
  if (!items.length)
    return (
      <div className="ws-start">
        <CreateList autoFocus />
      </div>
    )

  const everything = section === 'feed' && status === 'all' && !q.trim()
  return (
    <>
      {everything && items.length > 1 && <LastWork h={items[0]} />}
      <Tabs className="wb-tabs" data-tour="ws-status" label="Состояние" value={status} options={STATUS_OPTIONS} onChange={onStatus} />
      {!shown.length ? (
        <p className="cmty-empty">{q.trim() ? `По запросу «${q.trim()}» ничего нет.` : 'Здесь пока пусто.'}</p>
      ) : (
        <Workbench items={shown} actions={actions} />
      )}
      {sharing && <ShareDialog h={sharing} onClose={() => setSharing(null)} onDone={() => onToast({ text: 'Пост в ленте' })} />}
      {publishing && (
        <PublishDialog
          h={publishing}
          onClose={() => setPublishing(null)}
          onDone={(next) => {
            replace(next)
            onToast({ text: `«${next.name}» опубликована` })
          }}
        />
      )}
    </>
  )
}
