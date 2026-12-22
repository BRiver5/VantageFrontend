/**
 * Шапка сцены: слева шеврон с переходами, по центру название комнаты, справа —
 * лента и комната. Обе кнопки открывают одну панель с вкладками: лента (чат и
 * броски вместе), люди, комната. Всё организационное живёт там и не занимает стол.
 */
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, DoorOpen, Expand, Globe2, Home, Library, MessageCircle, Settings, SlidersHorizontal, UserRound, WifiOff } from 'lucide-react'
import { ChatPanel, useChatUnread } from '../Chat'
import { InvitePanel, LeavePanel, PartyPanel, PartyRestPanel, RoomSettingsPanel } from '../Lobby'
import { RollingNow } from '../RoomDice'
import { useRoom } from '../RoomProvider'
import { statusRu } from '../applyEvent'
import { useRoomCommand } from '../commands'
import { Round } from './parts'
import { Panel } from './Panel'
import { PingSettingsPanel } from './PingSettings'
import { SettingsDialog } from '../../settings/SettingsDialog'
import { WorldLens } from '../world/WorldLens'
import { Button, IconButton } from '../../ui/kit'
import { useWorldLens } from '../world/lensApi'

type Tab = 'feed' | 'people' | 'room'

/** Переходы по сайту: тот же вид панели, только слева */
function NavMenu({ onClose, onPrefs }: { onClose: () => void; onPrefs: () => void }) {
  const canFullscreen = typeof document !== 'undefined' && !!document.documentElement.requestFullscreen
  return (
    <Panel side="left" title="Vantage" onClose={onClose} className="is-menu">
      <nav className="tp-menu" aria-label="Меню">
        <Link to="/rooms" className="tp-row">
          <DoorOpen aria-hidden="true" /> Все комнаты
        </Link>
        <Link to="/characters" className="tp-row">
          <UserRound aria-hidden="true" /> Мои персонажи
        </Link>
        <Link to="/classes" className="tp-row">
          <Library aria-hidden="true" /> Кодекс
        </Link>
        <Link to="/" className="tp-row">
          <Home aria-hidden="true" /> Главная
        </Link>
        <button type="button" className="tp-row" onClick={onPrefs}>
          <SlidersHorizontal aria-hidden="true" /> Настройки
        </button>
        {canFullscreen && (
          <button
            type="button"
            className="tp-row"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen()
              else void document.documentElement.requestFullscreen().catch(() => {})
              onClose()
            }}
          >
            <Expand aria-hidden="true" /> На весь экран
          </button>
        )}
      </nav>
    </Panel>
  )
}

export function TopBar({ center, onSheet }: { center?: ReactNode; onSheet?: () => void }) {
  const { data, isDm, isOwner, link } = useRoom()
  const [menu, setMenu] = useState(false)
  const [tab, setTab] = useState<Tab | null>(null)
  // центр настроек: устройство, профиль и (для хозяина) эта комната
  const [prefs, setPrefs] = useState(false)
  const unread = useChatUnread(tab === 'feed')
  useRoomCommand('panel.open', (cmd) => setTab(cmd.tab))
  // карта мира: игроку кнопка появляется, когда мастер её показал (у мастера — в колонке слева)
  const world = useWorldLens()
  const [worldOpen, setWorldOpen] = useState(false)
  const worldShown = !isDm && !!world.view?.visible

  if (!data) return null
  const pending = isOwner ? data.members.filter((m) => m.status === 'pending').length : 0
  const offline = link !== 'open' && link !== 'syncing'
  const toggle = (t: Tab) => setTab((cur) => (cur === t ? null : t))

  return (
    <>
      <header className="tb-top" data-tour="room-topbar">
        <IconButton shape="hex" label="Меню: переходы" className="tb-chevron" onClick={() => setMenu((v) => !v)} aria-expanded={menu} title={undefined}>
          <ChevronRight aria-hidden="true" />
        </IconButton>
        <div className="tb-title">
          {center ?? (
            <>
              <h1>{data.room.name}</h1>
              {data.room.status === 'closed' && <span>{statusRu(data.room.status)}</span>}
            </>
          )}
          {offline ? (
            <em className="tb-offline" role="status">
              <WifiOff aria-hidden="true" /> связь потеряна, переподключаемся…
            </em>
          ) : (
            <RollingNow />
          )}
        </div>
        <div className="tb-rounds">
          {onSheet && <Round icon={UserRound} label="Лист героя" onClick={onSheet} tour="room-sheet" />}
          {worldShown && <Round icon={Globe2} label="Карта мира" on={worldOpen} onClick={() => setWorldOpen((v) => !v)} tour="room-world" />}
          <Round icon={MessageCircle} label="Лента" badge={unread || undefined} on={tab === 'feed'} onClick={() => toggle('feed')} tour="room-chat" />
          <Round
            icon={Settings}
            label="Комната"
            badge={pending || undefined}
            alert={pending > 0}
            on={tab === 'people' || tab === 'room'}
            onClick={() => setTab((cur) => (cur === 'people' || cur === 'room' ? null : pending ? 'people' : 'room'))}
            tour="room-settings"
          />
        </div>
      </header>

      {tab && (
        <Panel<Tab>
          side="right"
          onClose={() => setTab(null)}
          tabs={[
            { id: 'feed', label: 'Лента', badge: unread },
            { id: 'people', label: 'Люди', badge: pending },
            { id: 'room', label: 'Комната' },
          ]}
          tab={tab}
          onTab={setTab}
          className={tab === 'feed' ? 'is-feed' : ''}
        >
          {tab === 'feed' && <ChatPanel withLog />}
          {tab === 'people' && (
            <>
              {isOwner && <InvitePanel />}
              <PartyPanel />
              {isDm && <PartyRestPanel />}
            </>
          )}
          {tab === 'room' && (
            <>
              {isOwner ? (
                <RoomSettingsPanel />
              ) : (
                <>
                  {data.room.description && <p className="tp-text">{data.room.description}</p>}
                  <p className="tp-text">Сейчас: {statusRu(data.room.status)}.</p>
                  <LeavePanel />
                </>
              )}
              <PingSettingsPanel isDm={isDm} />
              <Button
                variant="quiet"
                className="tp-allprefs"
                onClick={() => {
                  setTab(null)
                  setPrefs(true)
                }}
              >
                Все настройки и клавиши…
              </Button>
            </>
          )}
        </Panel>
      )}
      {worldShown && worldOpen && <WorldLens view={world.view} setView={world.setView} onClose={() => setWorldOpen(false)} />}
      {prefs && (
        <SettingsDialog
          onClose={() => setPrefs(false)}
          room={isOwner ? <RoomSettingsPanel /> : <p className="st-note">Настройки этой комнаты меняет мастер.</p>}
        />
      )}

      {menu && (
        <NavMenu
          onClose={() => setMenu(false)}
          onPrefs={() => {
            setMenu(false)
            setPrefs(true)
          }}
        />
      )}
    </>
  )
}
