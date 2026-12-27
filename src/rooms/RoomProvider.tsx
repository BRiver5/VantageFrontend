/**
 * Состояние одной комнаты: снимок REST + поток событий WebSocket.
 *
 * Порядок по контракту: GET /state → подключение → hello → sync{after_seq = seq
 * снимка} → события. Экран обновляют только события; ответ REST ничего не меняет.
 * Номер события может прийти дважды (при sync) — пропускаем всё, что не больше
 * последнего обработанного. Пропущенный номер (дыра) значит потерю: событие не
 * применяем и просим sync, он доставит всё заново по порядку.
 * Если журнал уже почищен и догнать нельзя (sync.reset), снимок перечитывается тем
 * же GET /state и sync повторяется с его seq — см. StateReloader в roomSync.ts.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { ApiError } from '../api'
import { getAccessToken } from '../auth/token'
import type { RoomCapabilities, RoomEventMessage, RoomState } from '../types/rooms'
import { capabilitiesOf, isGmRole } from './perms/permissions'
import { applyEvent, chatOf, describeEvent, fromSnapshot, mergeChat, pushLog, type RoomData, type RoomExtras } from './applyEvent'
import { getRoomState, listClocks, listEventsOfType, listSharedNotes } from './roomsApi'
import { getMap } from '../maps/api'
import { RoomSocket, type FatalReason, type SocketStatus } from './roomSocket'
import { StateReloader } from './roomSync'

type Action =
  | { type: 'snapshot'; state: RoomState }
  | { type: 'event'; msg: RoomEventMessage }
  /** код приглашения приходит только в ответе REST: в room.updated его нет */
  | { type: 'invite'; code: string }
  /** то, что грузится отдельно от снимка: часы, общие заметки, история чата */
  | { type: 'extras'; extras: Partial<RoomExtras> }

function reduce(state: RoomData | null, action: Action): RoomData | null {
  if (action.type === 'snapshot') return fromSnapshot(action.state, state?.log, state ?? undefined)
  if (!state) return state
  if (action.type === 'extras') {
    const { chat, ...rest } = action.extras
    const next = { ...state, ...rest, chat: chat ? mergeChat(state.chat, chat) : state.chat }
    const map = action.extras.activeMap
    if (!map) return next
    // ответ GET мог опоздать: события уже довели карту дальше
    if (state.activeMap?.id === map.id && state.activeMap.revision > map.revision) next.activeMap = state.activeMap
    if ((state.staleMap ?? 0) <= map.revision) next.staleMap = undefined
    return next
  }
  if (action.type === 'invite') return { ...state, room: { ...state.room, invite_code: action.code } }
  const next = applyEvent(state, action.msg)
  const entry = describeEvent(next, action.msg)
  return entry ? pushLog(next, entry) : next
}

export interface RoomLoadError {
  status: number
  message: string
}

export interface RoomContextValue {
  roomId: string
  /** null, пока не пришёл снимок */
  data: RoomData | null
  loadError: RoomLoadError | null
  link: SocketStatus
  /** причина, по которой соединение не восстановить: пора уйти с экрана */
  fatal: FatalReason | null
  /** ведёт игру: хозяин комнаты или помощник мастера */
  isDm: boolean
  /** хозяин комнаты: настройки, участники, роли, удаление */
  isOwner: boolean
  /** что может этот участник (me.permissions) */
  can: RoomCapabilities
  /** подписка на каждое применённое событие (броски, контент, бой): для анимаций */
  subscribe: (fn: (msg: RoomEventMessage) => void) => () => void
  /** анимация броска у других; лишнее чаще 5 раз в секунду не отправляется */
  sendRolling: (label: string) => void
  /** эфемерное сообщение карты: map.drag, map.aim, map.ping */
  sendEphemeral: (obj: { type: string } & Record<string, unknown>) => void
  /** файлы контента загружены */
  sendClientReady: (contentId: string) => void
  /** перечитать снимок (после конфликта 409 и т.п.) и догнать события */
  refresh: () => Promise<void>
  /** запомнить новый код приглашения после его смены */
  setInviteCode: (code: string) => void
  /** «Глазами игрока»: мастер смотрит проекцию игрока (src/rooms/gm/ViewAs.tsx); действия выключены */
  viewAs?: ViewAsInfo
}

export interface ViewAsInfo {
  userId: string
  name: string
  /** слои карты на столе так, как их получает игрок (GET …/view-as) */
  layers: unknown
  /** календарь так, как его видит игрок */
  calendar: unknown
}

const RoomContext = createContext<RoomContextValue | null>(null)

export function RoomProvider({ roomId, children }: { roomId: string; children: ReactNode }) {
  const [data, dispatch] = useReducer(reduce, null)
  const [loadError, setLoadError] = useState<RoomLoadError | null>(null)
  const [link, setLink] = useState<SocketStatus>('connecting')
  const [fatal, setFatal] = useState<FatalReason | null>(null)

  const lastSeq = useRef(0)
  const syncPending = useRef(false)
  /** во время sync пришло событие с дырой: когда sync закончится, надо догнать ещё раз */
  const gapDuringSync = useRef(false)
  const socketRef = useRef<RoomSocket | null>(null)
  const listeners = useRef(new Set<(msg: RoomEventMessage) => void>())
  const meRef = useRef<string | null>(null)
  meRef.current = data?.me.user_id ?? null
  const refreshRef = useRef<(() => Promise<void>) | null>(null)
  const reloaderRef = useRef<StateReloader | null>(null)

  const emit = useCallback((msg: RoomEventMessage) => {
    for (const fn of listeners.current) {
      try {
        fn(msg)
      } catch (e) {
        console.error('room listener', e)
      }
    }
  }, [])

  const handleEvent = useCallback(
    (msg: RoomEventMessage) => {
      if (msg.seq != null) {
        if (msg.seq <= lastSeq.current) return
        if (msg.seq > lastSeq.current + 1) {
          // дыра: применять нельзя, иначе sync потом отбросит пропущенное как «старое»
          if (!syncPending.current) {
            syncPending.current = true
            socketRef.current?.requestSync()
          } else {
            gapDuringSync.current = true
          }
          return
        }
        lastSeq.current = msg.seq
      }
      dispatch({ type: 'event', msg })
      if (msg.type !== 'noop') emit(msg)
      // мою роль сменили: проекции мастера и игрока разные — нужен новый снимок
      if (msg.type === 'member.role' && (msg.payload as { user_id?: string })?.user_id === meRef.current) void refreshRef.current?.()
    },
    [emit],
  )

  /** Часы, общие заметки и чат приходят не со снимком. На старом сервере маршрутов нет — тогда просто пусто */
  const loadExtras = useCallback((activeMapId?: string | null) => {
    void listClocks(roomId).then((clocks) => dispatch({ type: 'extras', extras: { clocks } }), () => undefined)
    void listSharedNotes(roomId).then((sharedNotes) => dispatch({ type: 'extras', extras: { sharedNotes } }), () => undefined)
    // карта на столе: снимок /state её не несёт
    if (activeMapId) void getMap(roomId, activeMapId).then((activeMap) => dispatch({ type: 'extras', extras: { activeMap } }), () => undefined)
    void listEventsOfType(roomId, ['chat.message'], { limit: 50 }).then(
      (items) => dispatch({ type: 'extras', extras: { chat: items.map(chatOf).filter((m): m is NonNullable<typeof m> => !!m) } }),
      () => undefined,
    )
  }, [roomId])

  useEffect(() => {
    let cancelled = false
    lastSeq.current = 0
    syncPending.current = false
    gapDuringSync.current = false
    setLoadError(null)
    setFatal(null)

    /** Снимок заменяет локальное состояние; журнал экрана и чат сохраняются (fromSnapshot) */
    const applyState = (state: RoomState) => {
      lastSeq.current = state.seq
      dispatch({ type: 'snapshot', state })
      loadExtras(state.room.active_map_id)
    }
    const reloader = new StateReloader({
      load: () => getRoomState(roomId),
      apply: applyState,
      resync: () => {
        // события после снимка сервер пришлёт заново; применение идемпотентно
        syncPending.current = true
        socketRef.current?.requestSync()
      },
      onError: (e) => console.error('room reload', e),
    })
    reloaderRef.current = reloader

    getRoomState(roomId)
      .then((state) => {
        if (cancelled) return
        applyState(state)
        const socket = new RoomSocket({
          roomId,
          getToken: getAccessToken,
          getAfterSeq: () => lastSeq.current,
          onEvent: handleEvent,
          onStatus: (s) => !cancelled && setLink(s),
          onFatal: (reason) => !cancelled && setFatal(reason),
          onHello: () => {
            syncPending.current = true
          },
          onReset: () => reloader.onReset(),
          onSynced: () => {
            reloader.onSynced()
            if (gapDuringSync.current) {
              // иначе это событие потерялось бы до следующего события в комнате
              gapDuringSync.current = false
              socketRef.current?.requestSync()
              return
            }
            syncPending.current = false
          },
        })
        socketRef.current = socket
        socket.start()
      })
      .catch((e: unknown) => {
        if (cancelled) return
        const status = e instanceof ApiError ? e.status : 0
        setLoadError({ status, message: e instanceof Error ? e.message : 'Не удалось открыть комнату' })
      })

    return () => {
      cancelled = true
      reloader.dispose()
      if (reloaderRef.current === reloader) reloaderRef.current = null
      socketRef.current?.stop()
      socketRef.current = null
    }
  }, [roomId, handleEvent, loadExtras])

  // изменение карты пришло не к нашему виду — берём карту целиком
  const staleMap = data?.staleMap
  const activeMapId = data?.room.active_map_id
  useEffect(() => {
    if (staleMap == null || !activeMapId) return
    let live = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const load = (pause: number) =>
      getMap(roomId, activeMapId).then(
        (activeMap) => live && dispatch({ type: 'extras', extras: { activeMap } }),
        () => {
          if (live) timer = setTimeout(() => void load(Math.min(pause * 2, 15000)), pause)
        },
      )
    void load(1000)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [roomId, activeMapId, staleMap])

  const subscribe = useCallback((fn: (msg: RoomEventMessage) => void) => {
    listeners.current.add(fn)
    return () => {
      listeners.current.delete(fn)
    }
  }, [])

  /** та же перезагрузка, что и при sync.reset: две сразу не идут */
  const refresh = useCallback(async () => {
    await reloaderRef.current?.reload()
  }, [])
  refreshRef.current = refresh

  // постоянные на всё время комнаты: иначе каждое событие меняло бы контекст бросков и перерисовывало открытый лист
  const actions = useMemo<Pick<RoomContextValue, 'sendRolling' | 'sendEphemeral' | 'sendClientReady' | 'setInviteCode'>>(
    () => ({
      sendRolling: (label) => socketRef.current?.sendRolling(label),
      sendEphemeral: (obj) => socketRef.current?.sendEphemeral(obj),
      sendClientReady: (id) => socketRef.current?.sendClientReady(id),
      setInviteCode: (code) => dispatch({ type: 'invite', code }),
    }),
    [],
  )

  const value = useMemo<RoomContextValue>(
    () => ({
      roomId,
      data,
      loadError,
      link,
      fatal,
      isDm: isGmRole(data?.me.role),
      isOwner: data?.me.role === 'dm',
      can: capabilitiesOf(data?.me, !!data?.room.settings.players_can_draw),
      subscribe,
      refresh,
      ...actions,
    }),
    [roomId, data, loadError, link, fatal, subscribe, refresh, actions],
  )

  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>
}

export function useRoom(): RoomContextValue {
  const ctx = useContext(RoomContext)
  if (!ctx) throw new Error('useRoom вне RoomProvider')
  return ctx
}

/** Для компонентов, которые работают и в комнате, и вне её (лоток костей, лист) */
export function useRoomOptional(): RoomContextValue | null {
  return useContext(RoomContext)
}

/** Подписка на события комнаты; обработчик может меняться без переподписки */
export function useRoomEvents(handler: (msg: RoomEventMessage) => void): void {
  const room = useRoomOptional()
  const ref = useRef(handler)
  useEffect(() => {
    ref.current = handler
  })
  const subscribe = room?.subscribe
  useEffect(() => {
    if (!subscribe) return
    return subscribe((msg) => ref.current(msg))
  }, [subscribe])
}

const noop = () => undefined

/** Та же комната, но данные — проекция игрока, а всё, что шлёт сообщения, выключено */
export function RoomPreviewProvider({ data, viewAs, reload, children }: { data: RoomData; viewAs: ViewAsInfo; reload: () => Promise<void>; children: ReactNode }) {
  const parent = useRoom()
  const value = useMemo<RoomContextValue>(
    () => ({ ...parent, data, isDm: false, viewAs, sendRolling: noop, sendEphemeral: noop, sendClientReady: noop, refresh: reload, setInviteCode: noop }),
    [parent, data, viewAs, reload],
  )
  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>
}
