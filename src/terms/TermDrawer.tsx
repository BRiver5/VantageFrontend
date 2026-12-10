/**
 * Термин в боковой панели — как предмет снаряжения: выезжает справа поверх страницы, а не уводит с неё
 * (оболочка — src/sidePanel/SidePanel.tsx).
 *
 * Клики ловятся один раз на всё окно (фаза перехвата), поэтому работают любые ссылки на термины:
 * `TermRef` (a.term-link), вшитые в HTML статей классов span[data-term] и чипы «См. также» в самой панели.
 * С Ctrl/Cmd/Shift/средней кнопкой ссылка ведёт себя как обычно (новая вкладка). В глоссарии (/terms)
 * ссылки по-прежнему ведут на страницы — там человек и так листает термины. Языки (lang-*) — свои страницы.
 */
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { FavoriteStar } from '../favorites/FavoriteStar'
import { useRecordRecent } from '../recent/store'
import { useSidePanel } from '../sidePanel/SidePanel'
import { getTerm, type TermPage } from './terms'
import { TermArticle } from './TermPages'

/** Ссылка на термин под курсором → slug; null — это не она или её надо открыть как обычно */
function termSlugOf(target: EventTarget | null): { slug: string; inPanel: boolean } | null {
  if (!(target instanceof Element)) return null
  const el = target.closest<HTMLElement>('a.term-link:not(.term-link--plain), [data-term], a[data-term-slug]')
  if (!el) return null
  let slug = el.dataset.term ?? el.dataset.termSlug ?? ''
  if (!slug && el instanceof HTMLAnchorElement) {
    const m = new URL(el.href, window.location.href).pathname.match(/^\/terms\/([^/]+)\/?$/)
    slug = m ? decodeURIComponent(m[1]) : ''
  }
  if (!slug || slug.startsWith('lang-')) return null
  return { slug, inPanel: !!el.closest('.side-panel') }
}

/** Клики по ссылкам на термины — до React: обработчики страницы (навигация по data-term) их уже не увидят */
export function TermLinkCatcher() {
  const panel = useSidePanel()
  const { pathname } = useLocation()
  const pathRef = useRef(pathname)
  pathRef.current = pathname

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const hit = termSlugOf(e.target)
      if (!hit) return
      if (!hit.inPanel && pathRef.current.startsWith('/terms')) return
      e.preventDefault()
      e.stopPropagation()
      panel.open('term', hit.slug)
    }
    window.addEventListener('click', onClick, true)
    return () => window.removeEventListener('click', onClick, true)
  }, [panel])

  return null
}

/** Содержимое панели термина */
export function TermDrawerBody({ slug, onClose }: { slug: string; onClose: () => void }) {
  const [t, setT] = useState<TermPage | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useRecordRecent(t ? { kind: 'terms', id: slug, title: t.title } : null)

  useEffect(() => {
    let on = true
    getTerm(slug).then(
      (x) => on && setT(x),
      (e) => on && setErr(e instanceof Error ? e.message : 'Термин не найден'),
    )
    return () => {
      on = false
    }
  }, [slug])

  if (err) return <p className="status-line is-error tm-drawer-status">{err}</p>
  if (!t) return <p className="status-line tm-drawer-status">Листаем глоссарий…</p>

  return (
    <div className="eq-drawer-scroll">
      <div className="tm-drawer-fav">
        <FavoriteStar target={{ kind: 'terms', id: slug, title: t.title }} compact />
      </div>
      <TermArticle t={t} compact />
      <Link to={`/terms/${slug}`} className="eq-drawer-full" onClick={onClose}>
        открыть полную страницу <ArrowUpRight aria-hidden="true" />
      </Link>
    </div>
  )
}
