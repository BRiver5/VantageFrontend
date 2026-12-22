/**
 * Партия и управление комнатой: участники с карточками героев, заявки,
 * приглашение, статус, правка и удаление. Один и тот же блок «Партия» потом
 * живёт и на экране игрока, и в ширме мастера.
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, Copy, Coffee, Crown, Heart, KeyRound, LogOut, Moon, RefreshCw, Shield, Trash2, UserMinus, UserPlus, X } from 'lucide-react'
import { ApiError, uploadMedia } from '../api'
import { useAuth } from '../auth/AuthContext'
import { useRoom } from './RoomProvider'
import { approveMember, deleteRoom, kickMember, leaveRoom, partyRest, patchRoom, rejectMember, rotateInvite, setMemberRole, setRoomStatus } from './roomsApi'
import { ASSIGNABLE_ROLES, ROLE_HINT, ROLE_LABEL } from './perms/permissions'
import { MEMBER_STATUS_RU, ROLE_RU, RoomAvatar, inviteLink } from './ui'
import { statusRu } from './applyEvent'
import type { CharacterCard, RoomMemberView, RoomRole, RoomStatus } from '../types/rooms'
import { Img } from '../media'
import { copyText } from '../lib/clipboard'
import { Button, Checkbox, IconButton, Segmented, Select, TextArea, TextField, buttonClass } from '../ui/kit'

const errText = (e: unknown) => (e instanceof Error ? e.message : 'Ошибка сервера')

/** Краткая карточка героя: хиты, КД, эффекты */
export function HeroCardLine({ card }: { card: CharacterCard }) {
  const ratio = card.hp.max > 0 ? Math.max(0, Math.min(1, card.hp.current / card.hp.max)) : 0
  const tone = card.hp.current === 0 ? 'down' : ratio <= 0.3 ? 'low' : ratio <= 0.6 ? 'mid' : 'ok'
  return (
    <span className="rm-hero">
      <b>{card.name}</b>
      <i>{card.level} ур.</i>
      <span className="rm-hero-stats">
        <span className={`rm-hp is-${tone}`} title="Хиты">
          <Heart aria-hidden="true" /> {card.hp.current}/{card.hp.max}
          {card.hp.temp > 0 && <em>+{card.hp.temp}</em>}
        </span>
        <span title="Класс доспеха">
          <Shield aria-hidden="true" /> {card.ac}
        </span>
      </span>
      {card.effects.length > 0 && <span className="rm-hero-effects">{card.effects.join(' · ')}</span>}
    </span>
  )
}

/* ---------- участники ---------- */

/** Хозяин выдаёт роль: игрок, доверенный, помощник мастера */
function RoleSelect({ m, busy, onRole }: { m: RoomMemberView; busy: boolean; onRole: (m: RoomMemberView, role: RoomRole) => void }) {
  return (
    <span className="pm-role" title={ROLE_HINT[m.role]}>
      <Select
        size="sm"
        className="pm-level"
        value={m.role}
        disabled={busy}
        label={`Роль: ${m.display_name || m.nickname || 'игрок'}`}
        options={ASSIGNABLE_ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
        onChange={(r) => onRole(m, r)}
      />
    </span>
  )
}

function MemberRow({
  m,
  card,
  isDm,
  me,
  busy,
  onAct,
  onRole,
}: {
  m: RoomMemberView
  card?: CharacterCard
  /** хозяин комнаты: заявки, исключение, роли */
  isDm: boolean
  me: string
  busy: boolean
  onAct: (kind: 'approve' | 'reject' | 'kick', m: RoomMemberView) => void
  onRole?: (m: RoomMemberView, role: RoomRole) => void
}) {
  const name = m.display_name || m.nickname || 'Игрок'
  const pending = m.status === 'pending'
  return (
    <li className={`rm-member${m.status !== 'approved' && !pending ? ' is-gone' : ''}`}>
      <RoomAvatar src={m.avatar_url ?? card?.avatar_url} name={name} online={m.status === 'approved' ? m.online : undefined} dm={m.role === 'dm'} />
      <span className="rm-member-body">
        <b>
          {name}
          {m.user_id === me && <em> (вы)</em>}
          {(m.role === 'assistant' || m.role === 'trusted') && !(isDm && onRole) && <i className="pm-role-tag">{ROLE_LABEL[m.role]}</i>}
        </b>
        {card ? (
          <HeroCardLine card={card} />
        ) : (
          <i>{m.role === 'dm' ? ROLE_RU.dm : pending ? `хочет войти${m.character_name ? ` героем «${m.character_name}»` : ''}` : MEMBER_STATUS_RU[m.status]}</i>
        )}
      </span>
      {isDm && pending && (
        <span className="rm-member-acts">
          <Button variant="primary" size="sm" icon={<Check aria-hidden="true" />} disabled={busy} onClick={() => onAct('approve', m)}>
            Принять
          </Button>
          <IconButton label="Отклонить заявку" title="Отклонить" disabled={busy} onClick={() => onAct('reject', m)}>
            <X aria-hidden="true" />
          </IconButton>
        </span>
      )}
      {isDm && onRole && m.status === 'approved' && m.role !== 'dm' && <RoleSelect m={m} busy={busy} onRole={onRole} />}
      {isDm && m.status === 'approved' && m.role !== 'dm' && (
        <IconButton label="Исключить" title="Исключить из комнаты" disabled={busy} onClick={() => onAct('kick', m)}>
          <UserMinus aria-hidden="true" />
        </IconButton>
      )}
    </li>
  )
}

/** Мастер: привал для всей партии. Кости хитов на коротком отдыхе каждый тратит сам в листе */
export function PartyRestPanel() {
  const { data, roomId } = useRoom()
  const [busy, setBusy] = useState<'short' | 'long' | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!data || data.characters.length === 0) return null
  const closed = data.room.status === 'closed'
  const rest = async (kind: 'short' | 'long') => {
    if (!confirm(kind === 'long' ? 'Продолжительный отдых для всей партии?' : 'Короткий привал для всей партии?')) return
    setBusy(kind)
    setError(null)
    setNote(null)
    try {
      const res = await partyRest(roomId, kind)
      const failed = (res.failed ?? []).map((id) => data.characters.find((c) => c.id === id)?.name ?? id)
      setNote(failed.length ? `Не получилось у: ${failed.join(', ')}` : kind === 'long' ? 'Партия отдохнула' : 'Привал сделан: кости хитов каждый тратит сам')
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(null)
    }
  }
  return (
    <section className="rm-panel rm-rest">
      <h3 className="rm-panel-title">Привал для всех</h3>
      <div className="rm-rest-btns">
        <Button icon={<Coffee aria-hidden="true" />} disabled={!!busy || closed} onClick={() => void rest('short')}>
          {busy === 'short' ? 'привал…' : 'Короткий'}
        </Button>
        <Button icon={<Moon aria-hidden="true" />} disabled={!!busy || closed} onClick={() => void rest('long')}>
          {busy === 'long' ? 'отдых…' : 'Продолжительный'}
        </Button>
      </div>
      {note && <p className="rm-hint">{note}</p>}
      {error && <p className="tb-err">{error}</p>}
    </section>
  )
}

export function PartyPanel() {
  const { data, roomId, isDm, isOwner } = useRoom()
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!data) return null

  const act = async (kind: 'approve' | 'reject' | 'kick', m: RoomMemberView) => {
    if (kind === 'kick' && !confirm(`Исключить «${m.display_name || m.nickname}»? Вернуться он уже не сможет.`)) return
    setBusy(true)
    setError(null)
    try {
      if (kind === 'approve') await approveMember(roomId, m.user_id)
      else if (kind === 'reject') await rejectMember(roomId, m.user_id)
      else await kickMember(roomId, m.user_id)
    } catch (e) {
      setError(e instanceof ApiError && e.status === 409 ? 'Нет свободных мест: поднимите лимит игроков в настройках комнаты.' : errText(e))
    } finally {
      setBusy(false)
    }
  }

  const changeRole = async (m: RoomMemberView, role: RoomRole) => {
    if (role === 'assistant' && !confirm(`Сделать «${m.display_name || m.nickname}» помощником мастера? Он увидит всё, что скрыто от игроков.`)) return
    setBusy(true)
    setError(null)
    try {
      await setMemberRole(roomId, m.user_id, role)
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(false)
    }
  }

  const cardOf = (m: RoomMemberView) => data.characters.find((c) => c.id === m.room_character_id)
  const pending = data.members.filter((m) => m.status === 'pending')
  const active = data.members.filter((m) => m.status === 'approved')
  const gone = isDm ? data.members.filter((m) => m.status === 'kicked' || m.status === 'left') : []
  // мастера — первым
  const ordered = [...active].sort((a, b) => Number(b.role === 'dm') - Number(a.role === 'dm'))
  const me = user?.id ?? data.me.user_id

  return (
    <div className="rm-panel">
      {isOwner && pending.length > 0 && (
        <div className="rm-requests">
          <h3 className="rm-panel-title">
            <UserPlus aria-hidden="true" /> Заявки · {pending.length}
          </h3>
          <ul className="rm-members">
            {pending.map((m) => (
              <MemberRow key={m.user_id} m={m} isDm={isOwner} me={me} busy={busy} onAct={act} />
            ))}
          </ul>
        </div>
      )}
      <h3 className="rm-panel-title">
        <Crown aria-hidden="true" /> Партия · {active.filter((m) => m.role !== 'dm').length}/{data.room.settings.max_players}
      </h3>
      <ul className="rm-members">
        {ordered.map((m) => (
          <MemberRow key={m.user_id} m={m} card={cardOf(m)} isDm={isOwner} me={me} busy={busy} onAct={act} onRole={changeRole} />
        ))}
      </ul>
      {gone.length > 0 && (
        <details className="rm-gone">
          <summary>Вышли и исключены · {gone.length}</summary>
          <ul className="rm-members">
            {gone.map((m) => (
              <MemberRow key={m.user_id} m={m} isDm={isOwner} me={me} busy={busy} onAct={act} />
            ))}
          </ul>
        </details>
      )}
      {error && <p className="auth-error">{error}</p>}
    </div>
  )
}

/* ---------- приглашение ---------- */

export function InvitePanel() {
  const { data, roomId, setInviteCode } = useRoom()
  const [copied, setCopied] = useState<'link' | 'code' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const code = data?.room.invite_code
  if (!code) return null

  const copy = async (what: 'link' | 'code') => {
    if (await copyText(what === 'link' ? inviteLink(code) : code)) {
      setCopied(what)
      setTimeout(() => setCopied(null), 1800)
    }
  }
  const rotate = async () => {
    if (!confirm('Старая ссылка перестанет работать. Сменить код приглашения?')) return
    setBusy(true)
    setError(null)
    try {
      setInviteCode((await rotateInvite(roomId)).invite_code)
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rm-panel">
      <h3 className="rm-panel-title">
        <KeyRound aria-hidden="true" /> Приглашение
      </h3>
      <div className="rm-invite">
        <output className="rm-code" aria-label="Код приглашения">
          {code}
        </output>
        <div className="rm-invite-acts">
          <Button variant="primary" icon={<Copy aria-hidden="true" />} onClick={() => void copy('link')}>
            {copied === 'link' ? 'Скопировано' : 'Копировать ссылку'}
          </Button>
          <Button onClick={() => void copy('code')}>{copied === 'code' ? 'Скопировано' : 'Только код'}</Button>
          <Button
            variant="quiet"
            size="sm"
            icon={<RefreshCw aria-hidden="true" />}
            disabled={busy}
            onClick={() => void rotate()}
            title="Старый код перестанет работать"
          >
            сменить
          </Button>
        </div>
      </div>
      {error && <p className="auth-error">{error}</p>}
    </div>
  )
}

/* ---------- настройки (мастер) ---------- */

const STATUSES: RoomStatus[] = ['lobby', 'active', 'paused', 'closed']
const STATUS_HINT: Record<RoomStatus, string> = {
  lobby: 'Сбор партии, игра ещё не началась',
  active: 'Идёт игра',
  paused: 'Перерыв',
  closed: 'Только чтение: команды отключены',
}

export function RoomSettingsPanel() {
  const { data, roomId } = useRoom()
  const navigate = useNavigate()
  const [name, setName] = useState(data?.room.name ?? '')
  const [description, setDescription] = useState(data?.room.description ?? '')
  const [maxPlayers, setMaxPlayers] = useState(data?.room.settings.max_players ?? 6)
  const [rollsHidden, setRollsHidden] = useState(data?.room.settings.allow_player_rolls_hidden ?? false)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!data) return null
  const room = data.room
  const dirty =
    name.trim() !== room.name ||
    description !== room.description ||
    maxPlayers !== room.settings.max_players ||
    rollsHidden !== room.settings.allow_player_rolls_hidden

  const run = async (fn: () => Promise<unknown>, done?: () => void) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
      done?.()
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(false)
    }
  }

  const uploadCover = async (file: File | undefined) => {
    if (!file) return
    await run(async () => patchRoom(roomId, { cover_url: (await uploadMedia(file)).url }))
  }

  return (
    <div className="rm-panel">
      <h3 className="rm-panel-title">Статус</h3>
      <Segmented
        className="rm-status-pick"
        inline={false}
        label="Статус комнаты"
        value={room.status}
        options={STATUSES.map((s) => ({
          value: s,
          disabled: busy,
          label: (
            <>
              <b>{statusRu(s)}</b>
              <i>{STATUS_HINT[s]}</i>
            </>
          ),
        }))}
        onChange={(s) => void run(() => setRoomStatus(roomId, s))}
      />

      <h3 className="rm-panel-title">Настройки</h3>
      <div className="rm-form">
        <TextField look="plain" label="Название" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        <label className="ui-field ui-field--plain">
          <span>Описание</span>
          <TextArea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <TextField
          look="plain"
          label="Игроков не больше"
          type="number"
          min={1}
          max={20}
          value={maxPlayers}
          onChange={(e) => setMaxPlayers(Number(e.target.value) || 1)}
        />
        <Checkbox checked={rollsHidden} onChange={setRollsHidden}>
          Игроки могут бросать скрыто (видит только мастер или сам игрок)
        </Checkbox>
        <div className="ui-field ui-field--plain">
          <span>Обложка</span>
          <div className="rm-cover-pick">
            <span className="rm-cover-prev">{room.cover_url && <Img src={room.cover_url} alt="" />}</span>
            <label className={buttonClass({ size: 'sm' })}>
              Заменить
              <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => void uploadCover(e.target.files?.[0])} />
            </label>
          </div>
        </div>
        <div className="rm-form-acts">
          <Button
            variant="primary"
            disabled={busy || !dirty || !name.trim()}
            onClick={() =>
              void run(
                () =>
                  patchRoom(roomId, {
                    name: name.trim(),
                    description,
                    settings: { ...room.settings, max_players: Math.max(1, Math.min(20, maxPlayers)), allow_player_rolls_hidden: rollsHidden },
                  }),
                () => {
                  setSaved(true)
                  setTimeout(() => setSaved(false), 1800)
                },
              )
            }
          >
            {saved ? 'Сохранено' : 'Сохранить'}
          </Button>
        </div>
      </div>

      <h3 className="rm-panel-title is-danger">Опасная зона</h3>
      <Button
        danger
        className="rm-danger"
        icon={<Trash2 aria-hidden="true" />}
        disabled={busy}
        onClick={() => {
          if (!confirm(`Удалить комнату «${room.name}» вместе со всем содержимым? Копии персонажей тоже исчезнут. Это нельзя отменить.`)) return
          void run(
            () => deleteRoom(roomId),
            () => navigate('/rooms'),
          )
        }}
      >
        Удалить комнату
      </Button>
      {error && <p className="auth-error">{error}</p>}
    </div>
  )
}

/** Игроку — выйти из комнаты; вернуться можно с тем же героем и прогрессом */
export function LeavePanel() {
  const { roomId } = useRoom()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="rm-panel">
      <Button
        danger
        className="rm-danger"
        icon={<LogOut aria-hidden="true" />}
        disabled={busy}
        onClick={async () => {
          if (!confirm('Выйти из комнаты? Вернуться можно позже с тем же героем — прогресс сохранится.')) return
          setBusy(true)
          try {
            await leaveRoom(roomId)
            navigate('/rooms')
          } catch (e) {
            setError(errText(e))
            setBusy(false)
          }
        }}
      >
        Выйти из комнаты
      </Button>
      {error && <p className="auth-error">{error}</p>}
    </div>
  )
}
