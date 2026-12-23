/**
 * Боковая панель — всегда узкая, без разворачивания.
 *
 * Сверху вниз: логотип (на главную), кнопка «Все разделы», поиск, музыка; внизу — вертикальный
 * переключатель редакции (2024 сверху, 2014 снизу). «Все разделы» открывает большое меню:
 * слева крупно то, куда ходят играть, справа — справочник оглавлением; внизу профиль и служебное.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Bug, Dices, DoorOpen, FlaskConical, GraduationCap, LibraryBig, LogIn, Menu, Newspaper, Plus, ScrollText, Search, Settings, Star, X } from 'lucide-react'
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
import { userPath } from '../users/paths'
import { useKeybinding } from '../input/useKeybinding'
import { SiteMusicButton } from '../music/SiteMusicPanel'
import { Button, IconButton } from '../ui/kit'

type NavItem = { to: string; label: string; icon: LucideIcon }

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

        <IconButton
          shape="hex"
          on={open}
          className="sidebar-rail-btn sidebar-rail-btn--menu"
          label="Все разделы"
          aria-pressed={undefined}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls="site-menu"
          data-tour="sidebar-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </IconButton>

        <IconButton shape="hex" className="sidebar-rail-btn" onClick={() => openSearch()} label="Поиск" title="Поиск по сайту (Ctrl+K)" data-tour="sidebar-search">
          <Search aria-hidden="true" />
        </IconButton>

        <SiteMusicButton />

        <RailEdition />

        <IconButton shape="hex" danger className="sidebar-rail-btn sidebar-rail-btn--bug" onClick={openBugReport} label="Сообщить о баге">
          <Bug aria-hidden="true" />
        </IconButton>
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
      <Button variant="quiet" on={is2024} className="rail-edition-year" onClick={() => setEdition('2024')}>
        2024
      </Button>
      <span className="rail-edition-switch">
        <EditionToggle
          value={edition}
          onChange={setEdition}
          labels="none"
          className="rail-edition-toggle"
          title={`Редакция правил: ${edition} — для всего сайта`}
        />
      </span>
      <Button variant="quiet" on={!is2024} className="rail-edition-year" onClick={() => setEdition('2014')}>
        2014
      </Button>
    </div>
  )
}

/** Куда ходят играть: крупно, слева. Справочник — плотным оглавлением справа, без иконок и подписей */
const MAIN: NavItem[] = [
  { to: '/characters', label: 'Персонажи', icon: ScrollText },
  { to: '/rooms', label: 'Комнаты', icon: DoorOpen },
  { to: '/feed', label: 'Лента', icon: Newspaper },
  { to: '/homebrew', label: 'Мастерская', icon: FlaskConical },
  { to: '/library', label: 'Библиотека', icon: LibraryBig },
  { to: '/favorites', label: 'Избранное', icon: Star },
  { to: '/dice', label: 'Редактор кубиков', icon: Dices },
]

const CODEX_GROUPS: { title: string; items: { to: string; label: string }[] }[] = [
  {
    title: 'Персонаж',
    items: [
      { to: '/classes', label: 'Классы' },
      { to: '/races', label: 'Расы' },
      { to: '/backgrounds', label: 'Предыстории' },
      { to: '/feats', label: 'Черты' },
      { to: '/spells', label: 'Заклинания' },
    ],
  },
  {
    title: 'Вещи',
    items: [
      { to: '/equipment', label: 'Снаряжение' },
      { to: '/items', label: 'Магические предметы' },
    ],
  },
  {
    title: 'Мастеру',
    items: [
      { to: '/bestiary', label: 'Бестиарий' },
      { to: '/tools', label: 'Инструменты' },
      { to: '/terms', label: 'Термины' },
      { to: '/languages', label: 'Языки' },
    ],
  },
]

/** имя для туров: /characters → nav-characters */
const tourId = (to: string) => `nav-${to.slice(1).replace(/\//g, '-') || 'home'}`
const linkClass = (base: string) => ({ isActive }: { isActive: boolean }) => `${base}${isActive ? ' is-active' : ''}`

/** Большое меню: слева — игра, справа — справочник; внизу — аккаунт и служебные действия */
function SiteMenu({ onClose, onSearch }: { onClose: () => void; onSearch: () => void }) {
  const { user, ready } = useAuth()
  const panel = useRef<HTMLDivElement>(null)

  useKeybinding('dialog.close', onClose)
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('.site-menu-main a')?.focus()
  }, [])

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
          <Link to="/" className="site-menu-brand" onClick={onClose} title="На главную">
            <VantageLogo size={34} />
            <b className="gold-text">Vantage</b>
          </Link>
          {/* кнопка в виде поля поиска (TextField): открывает общий поиск */}
          <button type="button" className="ui-field-box site-menu-search" onClick={() => (onClose(), onSearch())}>
            <Search aria-hidden="true" />
            <span>Заклинание, монстр, предмет…</span>
            <kbd>Ctrl K</kbd>
          </button>
        </header>

        <div className="site-menu-body">
          <nav className="site-menu-main" aria-label="Игра">
            <ul>
              {MAIN.map((it) => {
                const Icon = it.icon
                return (
                  <li key={it.to}>
                    <NavLink to={it.to} data-tour={tourId(it.to)} className={linkClass('site-menu-link')}>
                      <Icon aria-hidden="true" />
                      <span>{it.label}</span>
                    </NavLink>
                    {it.to === '/characters' && (
                      <Link to="/characters/new" className="site-menu-add" title="Новый герой" aria-label="Новый герой" data-tour={tourId('/characters/new')}>
                        <Plus aria-hidden="true" />
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
          </nav>

          <nav className="site-menu-codex" aria-label="Справочник">
            {CODEX_GROUPS.map((g) => (
              <section key={g.title}>
                <h3>{g.title}</h3>
                <ul>
                  {g.items.map((it) => (
                    <li key={it.to}>
                      <NavLink to={it.to} data-tour={tourId(it.to)} className={linkClass('site-menu-entry')}>
                        {it.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </nav>
        </div>

        <footer className="site-menu-foot">
          {ready &&
            (user ? (
              <Link to={userPath(user.nickname)} className="site-menu-user" onClick={onClose} data-tour="sidebar-profile">
                <span className="site-menu-avatar" aria-hidden="true">
                  {user.avatar_url ? <Img src={user.avatar_url} alt="" /> : (user.nickname || '?').slice(0, 1).toUpperCase()}
                </span>
                <span>{user.display_name || user.nickname}</span>
              </Link>
            ) : (
              <Link to="/login" className="site-menu-user" onClick={onClose}>
                <span className="site-menu-avatar" aria-hidden="true">
                  <LogIn />
                </span>
                <span>Войти</span>
              </Link>
            ))}
          <div className="site-menu-utils">
            {utils.map((u) => {
              const Icon = u.icon
              return (
                <Button key={u.label} variant="quiet" className="site-menu-util" onClick={u.onClick} data-tour={u.tour}>
                  <Icon aria-hidden="true" />
                  <span>{u.label}</span>
                </Button>
              )
            })}
          </div>
        </footer>
      </div>
    </>
  )
}
