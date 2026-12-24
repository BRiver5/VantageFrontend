/**
 * Углы экрана: слева шеврон с переходами, справа столбец разделов — лента, комната, заметки
 * и у мастера всё остальное (children, DmRail). Разделы открываются панелью рядом со столбцом.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, ChevronLeft, DoorOpen, Expand, Globe2, Home, Library, MessageCircle, Settings, SlidersHorizontal, UserRound, WifiOff } from 'lucide-react'
import { ChatPanel, useChatUnread } from '../Chat'
import { InvitePanel, LeavePanel, PartyPanel, PartyRestPanel, RoomSettingsPanel } from '../Lobby'
import { RollingNow } from '../RoomDice'
import { useRoom } from '../RoomProvider'
import { statusRu } from '../applyEvent'
import { emitRoomCommand, useRoomCommand } from '../commands'
import { originFromEvent, type Origin } from './parts'
import { Panel } from './Panel'
import { PingSettingsPanel } from './PingSettings'
import { SettingsDialog } from '../../settings/SettingsDialog'
import { WorldLens } from '../world/WorldLens'
import { Button, IconButton } from '../../ui/kit'
import { useWorldLens } from '../world/lensApi'
import { RailButton } from './RailButton'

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

export function TopBar({ onNotes, children }: { onNotes?: (from: Origin) => void; children?: ReactNode }) {
  const { data, isDm, isOwner, link } = useRoom()
  const [menu, setMenu] = useState(false)
  const [tab, setTab] = useState<Tab | null>(null)
  // центр настроек: устройство, профиль и (для хозяина) эта комната
  const [prefs, setPrefs] = useState(false)
  const unread = useChatUnread(tab === 'feed')
  useRoomCommand('panel.open', (cmd) => setTab(cmd.tab))
  // справа помещается одна панель: раздел мастера закрывает ленту, и наоборот
  useRoomCommand('rail.opened', (cmd) => cmd.by !== 'top' && setTab(null))
  useEffect(() => {
    if (tab) emitRoomCommand({ type: 'rail.opened', by: 'top' })
  }, [tab])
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
      <IconButton label="Меню: переходы" className="bh-back" onClick={() => setMenu((v) => !v)} aria-expanded={menu} data-tour="room-topbar">
        <ChevronLeft aria-hidden="true" />
      </IconButton>
      {(offline || data.room.status === 'closed') && (
        <em className="bh-offline" role="status">
          {offline ? <WifiOff aria-hidden="true" /> : null} {offline ? 'Связь потеряна' : statusRu(data.room.status)}
        </em>
      )}
      <RollingNow />
      <nav className="bh-rail" aria-label="Разделы">
        <RailButton icon={MessageCircle} label="Лента" badge={unread} on={tab === 'feed'} onClick={() => toggle('feed')} tour="room-chat" />
        <RailButton
          icon={Settings}
          label="Комната"
          badge={pending}
          on={tab === 'people' || tab === 'room'}
          onClick={() => setTab((cur) => (cur === 'people' || cur === 'room' ? null : pending ? 'people' : 'room'))}
          tour="room-settings"
        />
        {onNotes && <RailButton icon={BookOpen} label="Заметки" badge={data.sharedNotes.length} onClick={(e) => onNotes(originFromEvent(e))} />}
        {worldShown && <RailButton icon={Globe2} label="Карта мира" on={worldOpen} onClick={() => setWorldOpen((v) => !v)} tour="room-world" />}
        {children}
      </nav>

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
