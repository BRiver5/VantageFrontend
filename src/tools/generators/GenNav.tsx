/** Генераторы: верхнее меню — разделы с выпадающими списками, поиск, избранное и «Мой список». */
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Bookmark, ChevronDown, ChevronRight, History, LayoutGrid, Search, Star, X } from 'lucide-react'

import type { NamegenCatalog } from '../../api/namegen'
import { useSavedNames } from './kit'
import { useDismiss } from '../../input/useDismiss'
import { presetsOf, variantsOf } from './catalogData'
import { RECENT_KEY, readIds } from './state'
import { HUB, groupUrl, hubUrl, useTree } from './tree'
import { CatIcon } from './ui'
import { IconButton, TextField } from '../../ui/kit'

/* ---------- верхнее меню ---------- */

/** Полоса разделов с выпадающими списками «категория → подгруппы» и поиском */
/** Кнопка шапки («Избранное», «Мой список»): щелчок — на страницу, наведение мышью — первые пункты и «все» */
export function NavPeek({
  to,
  on,
  icon,
  label,
  count,
  items,
  empty,
}: {
  to: string
  on: boolean
  icon: ReactNode
  label: string
  count: number
  items: { key: string; label: string; to: string }[]
  empty: string
}) {
  const [open, setOpen] = useState(false)
  const t = useRef(0)
  const location = useLocation()
  useEffect(() => setOpen(false), [location.key])
  useEffect(() => () => window.clearTimeout(t.current), [])
  const show = (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse') return
    window.clearTimeout(t.current)
    t.current = window.setTimeout(() => setOpen(true), 180)
  }
  const hide = (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse') return
    window.clearTimeout(t.current)
    t.current = window.setTimeout(() => setOpen(false), 200)
  }
  const shown = items.slice(0, 7)
  return (
    <div className="gen-peek" onPointerEnter={show} onPointerLeave={hide}>
      <Link to={to} className={`gen-nav-btn gen-nav-fav${on ? ' is-on' : ''}`}>
        {icon}
        <span>{label}</span>
        {count > 0 && <small>{count}</small>}
      </Link>
      {open && (
        <div className="gen-peek-panel" role="region" aria-label={label}>
          {shown.length ? (
            <ul>
              {shown.map((d) => (
                <li key={d.key}>
                  <Link to={d.to}>{d.label}</Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>{empty}</p>
          )}
          {count > 0 && (
            <Link to={to} className="gen-peek-all">
              {count > shown.length ? `Все ${count}` : 'Открыть'} <ChevronRight aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </div>
  )
}

/** Поиск генератора; в пустом поле под ним — недавние генераторы (на странице они места не занимают) */
export function SearchBox({
  query,
  onQuery,
  recent,
}: {
  query: string
  onQuery: (q: string) => void
  recent: (ids: string[]) => { id: string; title: string }[]
}) {
  const [focus, setFocus] = useState(false)
  const [list, setList] = useState<{ id: string; title: string }[]>([])
  const navigate = useNavigate()
  const boxRef = useRef<HTMLDivElement>(null)
  const open = focus && !query.trim() && list.length > 0
  return (
    <div
      ref={boxRef}
      className="gen-search-wrap"
      onFocus={() => {
        setList(recent(readIds(RECENT_KEY)).slice(0, 6))
        setFocus(true)
      }}
      onBlur={(e) => !boxRef.current?.contains(e.relatedTarget as Node) && setFocus(false)}
      onKeyDown={(e) => e.key === 'Escape' && setFocus(false)}
    >
      <TextField
        className="gen-search"
        icon={<Search aria-hidden="true" />}
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        placeholder="Найти генератор: дракон, таверна, эльф…"
        aria-label="Поиск генератора"
        type="search"
        end={
          query && (
            <IconButton label="Очистить поиск" onClick={() => onQuery('')}>
              <X aria-hidden="true" />
            </IconButton>
          )
        }
      />
      {open && (
        <div className="gen-recent" role="region" aria-label="Недавние генераторы">
          <span className="gen-recent-title">
            <History aria-hidden="true" /> Недавние
          </span>
          <ul>
            {list.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => {
                    setFocus(false)
                    navigate(`${HUB}/${d.id}`)
                  }}
                >
                  {d.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export function GenNav({
  catalog,
  cat,
  favs,
  query,
  onQuery,
}: {
  catalog: NamegenCatalog
  cat: string | null
  favs: string[]
  query: string
  onQuery: (q: string) => void
}) {
  const saved = useSavedNames()
  const favCount = favs.length
  const presets = presetsOf(catalog)
  type Titled = { id: string; title: string }
  const titleOf = (id: string): Titled | undefined => catalog.generators.find((g) => g.id === id) ?? presets.find((p) => p.id === id)
  const known = (x: Titled | undefined): x is Titled => !!x
  const tree = useTree(catalog)
  const [open, setOpen] = useState<string | null>(null)
  const navRef = useRef<HTMLElement>(null)
  const hoverT = useRef(0)
  const location = useLocation()

  // переход по ссылке закрывает меню
  useEffect(() => setOpen(null), [location.key])
  // клик мимо и Esc закрывают меню
  useDismiss(
    navRef,
    (why) => {
      setOpen(null)
      if (why === 'escape') navRef.current?.querySelector<HTMLElement>(`[data-section="${open}"]`)?.focus()
    },
    { enabled: !!open },
  )
  useEffect(() => () => window.clearTimeout(hoverT.current), [])

  // мышь: наведение открывает (с задержкой, чтобы не мигало при проходе курсора), уход — закрывает
  const hoverOpen = (id: string, e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse') return
    window.clearTimeout(hoverT.current)
    hoverT.current = window.setTimeout(() => setOpen(id), open ? 0 : 140)
  }
  const hoverLeave = (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse') return
    window.clearTimeout(hoverT.current)
    hoverT.current = window.setTimeout(() => setOpen(null), 220)
  }
  const keepOpen = () => window.clearTimeout(hoverT.current)

  const sectionOf = (c: string | null) => tree.find((s) => s.cats.some((x) => x.id === c))?.id
  const activeSection = sectionOf(cat)
  const panel = tree.find((s) => s.id === open)

  return (
    <nav ref={navRef} className="gen-nav" aria-label="Разделы генераторов" onPointerLeave={hoverLeave} onPointerEnter={keepOpen}>
      <div className="gen-nav-top">
        <Link to={HUB} className={`gen-nav-home${!cat && location.pathname === HUB ? ' is-on' : ''}`} title="Обзор всех разделов">
          <LayoutGrid aria-hidden="true" />
          <span className="gold-text">Генераторы</span>
          <small>{variantsOf(catalog).visible.length.toLocaleString('ru-RU')}</small>
        </Link>
        <NavPeek
          to={hubUrl('favs')}
          on={cat === 'favs'}
          icon={<Star aria-hidden="true" />}
          label="Избранное"
          count={favCount}
          items={favs
            .map(titleOf)
            .filter(known)
            .map((d) => ({ key: d.id, label: d.title, to: `${HUB}/${d.id}` }))}
          empty="Отмечайте генераторы звёздочкой — они соберутся здесь"
        />
        <NavPeek
          to={hubUrl('saved')}
          on={cat === 'saved'}
          icon={<Bookmark aria-hidden="true" />}
          label="Мой список"
          count={saved.length}
          items={saved.map((n) => ({ key: n.text, label: n.text, to: hubUrl('saved') }))}
          empty="Откладывайте понравившиеся имена значком закладки"
        />
        <SearchBox query={query} onQuery={onQuery} recent={(ids) => ids.map(titleOf).filter(known)} />
      </div>
      <div className="gen-nav-items">
        {tree.map((s) => {
          const Icon = s.icon
          return (
            <button
              key={s.id}
              type="button"
              data-section={s.id}
              className={`gen-nav-btn${activeSection === s.id ? ' is-on' : ''}${open === s.id ? ' is-open' : ''}`}
              aria-expanded={open === s.id}
              aria-haspopup="true"
              onClick={() => setOpen((o) => (o === s.id ? null : s.id))}
              onPointerEnter={(e) => hoverOpen(s.id, e)}
            >
              <Icon aria-hidden="true" />
              <span>{s.label}</span>
              <ChevronDown className="gen-nav-chev" aria-hidden="true" />
            </button>
          )
        })}
      </div>

      {panel && (
        <div className="gen-menu-panel" role="region" aria-label={panel.label}>
          {panel.cats.map((c) => (
            <div key={c.id} className="gen-menu-col" style={{ '--cols': Math.min(3, Math.ceil(c.groups.length / 9)) } as CSSProperties}>
              <Link to={hubUrl(c.id)} className="gen-menu-cat">
                <CatIcon id={c.id} />
                <b>{c.label}</b>
                <small>{c.count}</small>
              </Link>
              <p className="gen-menu-hint">{c.hint}</p>
              <ul className="gen-menu-groups">
                {c.groups.map((g) => (
                  <li key={g.title}>
                    <Link to={groupUrl(c.id, g)}>
                      <span>{g.title || c.label}</span>
                      {!g.only && <small>{g.count}</small>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </nav>
  )
}
