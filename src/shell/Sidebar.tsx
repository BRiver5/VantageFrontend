/**
 * Боковая панель — всегда узкая, без разворачивания.
 *
 * Сверху вниз: логотип (на главную), кнопка «Все разделы», поиск; внизу — вертикальный
 * переключатель редакции (2024 сверху, 2014 снизу). «Все разделы» открывает большое меню
 * сеткой групп: всё, что есть на сайте, плюс профиль, настройки и обучение.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  Award,
  Backpack,
  BookMarked,
  Bug,
  DoorOpen,
  LibraryBig,
  Gem,
  GraduationCap,
  Home,
  Landmark,
  FlaskConical,
  Star,
  Wrench,
  LogIn,
  Menu,
  PlusCircle,
  ScrollText,
  Search,
  Settings,
  Skull,
  Sparkles,
  Swords,
  VenetianMask,
  X,
  Languages,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { VantageLogo } from '../ornaments'
import { Img } from '../media'
import { useOpenSearch } from '../search/GlobalSearch'
import { openSettings } from '../settings/open'
import { openToursPanel } from '../tours/store'
import { useGlobalEdition } from '../editions/useEdition'
import { EditionToggle } from '../ui/EditionToggle'
import { BugReportHost, openBugReport } from '../bugs/BugReportDialog'

type NavItem = { to: string; end?: boolean; label: string; hint: string; icon: LucideIcon }

export function Sidebar() {
  const [open, setOpen] = useState(false)
  const openSearch = useOpenSearch()
  const location = useLocation()

  // панель всегда узкая: ширина контента считается от свёрнутого вида (ставим до первой отрисовки)
  useState(() => {
    document.documentElement.dataset.sidebar = 'collapsed'
    return null
  })
  useEffect(() => setOpen(false), [location.pathname])
  const close = useCallback(() => setOpen(false), [])

  return (
    <aside className="sidebar-wrap is-collapsed" aria-label="Навигация">
      <div className="sidebar-rail">
        <Link to="/" className="sidebar-logo" title="На главную" aria-label="На главную">
          <VantageLogo size={38} />
        </Link>

        <button
          type="button"
          className={`sidebar-rail-btn sidebar-rail-btn--menu${open ? ' is-on' : ''}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls="site-menu"
          title="Все разделы"
          data-tour="sidebar-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>

        <button type="button" className="sidebar-rail-btn" onClick={() => openSearch()} title="Поиск по сайту (Ctrl+K)" aria-label="Поиск" data-tour="sidebar-search">
          <Search aria-hidden="true" />
        </button>

        <RailEdition />

        <button type="button" className="sidebar-rail-btn sidebar-rail-btn--bug" onClick={openBugReport} title="Сообщить о баге" aria-label="Сообщить о баге">
          <Bug aria-hidden="true" />
        </button>
      </div>

      {open && createPortal(<SiteMenu onClose={close} onSearch={() => openSearch()} />, document.body)}
      <BugReportHost />
    </aside>
  )
}

/**
 * Редакция правил вертикально: 2024 сверху, ползунок, 2014 снизу. Ползунок — тот же
 * EditionToggle с шестигранным камнем, что в разделах, повёрнутый на 90°.
 */
function RailEdition() {
  const [edition, setEdition] = useGlobalEdition()
  const is2024 = edition === '2024'
  return (
    <div className="rail-edition" data-tour="sidebar-edition">
      <button type="button" className={`rail-edition-year${is2024 ? ' is-on' : ''}`} onClick={() => setEdition('2024')} aria-pressed={is2024}>
        2024
      </button>
      <span className="rail-edition-switch">
        <EditionToggle
          value={edition}
          onChange={setEdition}
          labels="none"
          className="rail-edition-toggle"
          title={`Редакция правил: ${edition} — для всего сайта`}
        />
      </span>
      <button type="button" className={`rail-edition-year${!is2024 ? ' is-on' : ''}`} onClick={() => setEdition('2014')} aria-pressed={!is2024}>
        2014
      </button>
    </div>
  )
}

/** Большое меню: четыре колонки разделов, внизу — аккаунт и служебные действия */
function SiteMenu({ onClose, onSearch }: { onClose: () => void; onSearch: () => void }) {
  const { user, ready } = useAuth()
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    panel.current?.querySelector<HTMLElement>('.site-menu-grid a')?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const groups: { title: string; items: NavItem[] }[] = [
    {
      title: 'Игра',
      items: [
        { to: '/', end: true, label: 'Главная', hint: 'Стартовый экран', icon: Home },
        { to: '/library', label: 'Библиотека', hint: 'Сорсбуки и романы', icon: LibraryBig },
        { to: '/rooms', label: 'Комнаты', hint: 'Игровые столы', icon: DoorOpen },
        { to: '/characters', label: 'Персонажи', hint: 'Ваши листы героев', icon: ScrollText },
        { to: '/characters/new', label: 'Новый герой', hint: 'Пошаговое создание', icon: PlusCircle },
        { to: '/favorites', label: 'Избранное', hint: 'Всё со звёздочкой', icon: Star },
      ],
    },
    {
      title: 'Персонаж',
      items: [
        { to: '/classes', label: 'Классы', hint: 'Умения и подклассы', icon: Swords },
        { to: '/races', label: 'Расы', hint: 'Виды и происхождение', icon: VenetianMask },
        { to: '/backgrounds', label: 'Предыстории', hint: 'Прошлое героя', icon: Landmark },
        { to: '/feats', label: 'Черты', hint: 'Особые таланты', icon: Award },
        { to: '/spells', label: 'Заклинания', hint: 'Все круги магии', icon: Sparkles },
      ],
    },
    {
      title: 'Предметы',
      items: [
        { to: '/equipment', label: 'Снаряжение', hint: 'Оружие, доспехи, товары', icon: Backpack },
        { to: '/items', label: 'Магические предметы', hint: 'Артефакты и диковины', icon: Gem },
      ],
    },
    {
      title: 'Для мастера',
      items: [
        { to: '/bestiary', label: 'Бестиарий', hint: 'Монстры и статблоки', icon: Skull },
        { to: '/tools', label: 'Инструменты мастера', hint: 'Инициатива, сложность боя, генераторы', icon: Wrench },
        { to: '/homebrew', label: 'Мастерская', hint: 'Свои монстры, предметы, книги и миры', icon: FlaskConical },
        { to: '/terms', label: 'Термины', hint: 'Правила и глоссарий', icon: BookMarked },
        { to: '/languages', label: 'Языки', hint: 'Речь, алфавиты, письма', icon: Languages },
      ],
    },
  ]

  const utils: { label: string; icon: LucideIcon; onClick: () => void; tour?: string }[] = [
    { label: 'Настройки', icon: Settings, onClick: () => (onClose(), openSettings()), tour: 'sidebar-settings' },
    { label: 'Обучение', icon: GraduationCap, onClick: () => (onClose(), openToursPanel()), tour: 'sidebar-tours' },
    { label: 'Сообщить о баге', icon: Bug, onClick: () => (onClose(), openBugReport()) },
  ]

  return (
    <>
      <button type="button" className="site-menu-scrim" aria-label="Закрыть меню" onClick={onClose} />
      <div id="site-menu" className="site-menu" role="dialog" aria-label="Все разделы" ref={panel}>
        <header className="site-menu-head">
          <Link to="/" className="site-menu-brand" onClick={onClose}>
            <VantageLogo size={34} />
            <span>
              <b className="gold-text">Vantage</b>
              <i>Справочник и стол для D&amp;D 5e</i>
            </span>
          </Link>
          <button type="button" className="site-menu-search" onClick={() => (onClose(), onSearch())}>
            <Search aria-hidden="true" />
            <span>Заклинание, монстр, предмет…</span>
            <kbd>Ctrl K</kbd>
          </button>
        </header>

        <nav className="site-menu-grid" aria-label="Разделы сайта">
          {groups.map((g, gi) => (
            <section key={g.title} className="site-menu-group" style={{ '--i': gi } as CSSProperties}>
              <h3>{g.title}</h3>
              <ul>
                {g.items.map((it) => {
                  const Icon = it.icon
                  return (
                    <li key={it.label}>
                      <NavLink
                        to={it.to}
                        end={it.end}
                        data-tour={`nav-${it.to.slice(1).replace(/\//g, '-') || 'home'}`}
                        className={({ isActive }) => `site-menu-link${isActive ? ' is-active' : ''}`}
                      >
                        <span className="site-menu-ico">
                          <Icon aria-hidden="true" />
                        </span>
                        <span className="site-menu-text">
                          <span>{it.label}</span>
                          <small>{it.hint}</small>
                        </span>
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </nav>

        <footer className="site-menu-foot">
          {ready &&
            (user ? (
              <Link to="/me" className="site-menu-user" onClick={onClose} data-tour="sidebar-profile">
                <span className="site-menu-avatar" aria-hidden="true">
                  {user.avatar_url ? <Img src={user.avatar_url} alt="" /> : (user.nickname || '?').slice(0, 1).toUpperCase()}
                </span>
                <span className="site-menu-text">
                  <span>{user.nickname}</span>
                  <small>Профиль</small>
                </span>
              </Link>
            ) : (
              <Link to="/login" className="site-menu-user" onClick={onClose}>
                <span className="site-menu-avatar" aria-hidden="true">
                  <LogIn />
                </span>
                <span className="site-menu-text">
                  <span>Войти</span>
                  <small>Сохранять героев и играть</small>
                </span>
              </Link>
            ))}
          <div className="site-menu-utils">
            {utils.map((u) => {
              const Icon = u.icon
              return (
                <button key={u.label} type="button" className="site-menu-util" onClick={u.onClick} data-tour={u.tour}>
                  <Icon aria-hidden="true" />
                  <span>{u.label}</span>
                </button>
              )
            })}
          </div>
        </footer>
      </div>
    </>
  )
}
