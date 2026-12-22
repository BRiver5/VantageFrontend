/** Сообщество: раздел опубликованных записей и лента постов. */
import { useEffect, useRef, useState } from 'react'

import { ApiError, homebrewFeed, listPosts, type Homebrew, type HomebrewFeedSort, type Post } from '../../api'
import { HbRows } from '../rows'
import { PostComposer, PostItem, confirmDeletePost } from '../posts'
import { useDelayedEffect } from '../../hooks/useDelayedEffect'
import { FEED_PAGE, NO_API, errorText, kindsOf, type SectionId, type Toast, type View } from './model'
import { Failed, Grid, Loading } from './Grid'
import { useTakeAndTrack } from './useTakeAndTrack'
import { Button } from '../../ui/kit'

/* ---------- сообщество ---------- */

/** Раздел: опубликованные записи одного вида */
export function CommunityView({
  q,
  section,
  view,
  sort,
  onToast,
}: {
  q: string
  section: SectionId
  view: View
  sort: HomebrewFeedSort
  onToast: (t: Toast) => void
}) {
  const [items, setItems] = useState<Homebrew[] | null>(null)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const req = useRef(0)
  const actions = useTakeAndTrack(onToast)
  const kinds = kindsOf(section)

  const load = async (skip: number) => {
    const id = ++req.current
    setLoading(true)
    setError(null)
    if (!skip) setItems(null)
    try {
      const r = await homebrewFeed({ kind: kinds, q: q.trim() || undefined, sort, skip, limit: FEED_PAGE })
      if (id !== req.current) return
      setItems((prev) => (skip ? [...(prev ?? []), ...r.items] : r.items))
      setMore(r.has_more)
    } catch (e) {
      if (id === req.current) setError(e instanceof ApiError && e.status === 422 ? NO_API : errorText(e))
    } finally {
      if (id === req.current) setLoading(false)
    }
  }

  useDelayedEffect(q ? 250 : 0, [q, section, sort], () => void load(0))

  return (
    <>
      {error ? (
        <Failed text={error} />
      ) : items && !items.length && !loading ? (
        <p className="cmty-empty">{q.trim() ? 'Ничего не нашлось.' : 'Пока никто ничего не опубликовал.'}</p>
      ) : items?.length ? (
        view === 'grid' ? (
          <Grid items={items} actions={actions} />
        ) : (
          <HbRows items={items} actions={actions} author />
        )
      ) : null}
      {loading && <Loading text="Листаем…" />}
      {more && !loading && (
        <Button className="cmty-more" onClick={() => void load(items?.length ?? 0)}>
          Показать ещё
        </Button>
      )}
    </>
  )
}

/** Лента: посты мастеров, сверху — поле нового поста */
export function PostsFeed({ sort, onToast }: { sort: HomebrewFeedSort; onToast: (t: Toast) => void }) {
  const [items, setItems] = useState<Post[] | null>(null)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const req = useRef(0)

  const load = async (skip: number) => {
    const id = ++req.current
    setLoading(true)
    setError(null)
    if (!skip) setItems(null)
    try {
      const r = await listPosts({ sort, skip, limit: FEED_PAGE })
      if (id !== req.current) return
      setItems((prev) => (skip ? [...(prev ?? []), ...r.items] : r.items))
      setMore(r.has_more)
    } catch (e) {
      if (id === req.current) setError(errorText(e))
    } finally {
      if (id === req.current) setLoading(false)
    }
  }

  useEffect(() => {
    void load(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sort])

  const remove = async (p: Post) => {
    try {
      if (await confirmDeletePost(p)) setItems((list) => list?.filter((x) => x.id !== p.id) ?? null)
    } catch (e) {
      onToast({ text: errorText(e) })
    }
  }

  return (
    <>
      <PostComposer onPosted={(p) => setItems((list) => [p, ...(list ?? [])])} />
      {error ? (
        <Failed text={error} />
      ) : items && !items.length && !loading ? (
        <p className="cmty-empty">Постов пока нет.</p>
      ) : items?.length ? (
        <ol className="posts">
          {items.map((p) => (
            <li key={p.id}>
              <PostItem
                p={p}
                onDelete={(x) => void remove(x)}
                onChange={(next) => setItems((list) => list?.map((x) => (x.id === next.id ? next : x)) ?? null)}
              />
            </li>
          ))}
        </ol>
      ) : null}
      {loading && <Loading text="Листаем…" />}
      {more && !loading && (
        <Button className="cmty-more" onClick={() => void load(items?.length ?? 0)}>
          Показать ещё
        </Button>
      )}
    </>
  )
}
