/**
 * Последние сообщения ленты поверх стола у игрока: три свежие строки чата и
 * бросков внизу справа, гаснут сами. Нажатие открывает ленту целиком.
 */
import { useEffect, useRef, useState } from 'react'
import { useRoom } from '../RoomProvider'
import { emitRoomCommand } from '../commands'

const LIFE_MS = 6000
const MAX = 3

type Toast = { key: string; who: string; text: string; at: number }

export function FeedToasts() {
  const { data } = useRoom()
  const [list, setList] = useState<Toast[]>([])
  const seen = useRef<Set<string> | null>(null)
  // чат догружается позже комнаты: старое не должно всплыть как новое
  const [since] = useState(() => Date.now() - 2000)
  const isNew = (ts?: string | null) => !ts || Date.parse(ts) >= since
  const chat = data?.chat
  const log = data?.log

  useEffect(() => {
    if (!chat || !log || !data) return
    const member = (id?: string | null) => data.members.find((m) => m.user_id === id)
    const fresh: Toast[] = []
    for (const m of chat) {
      const key = `c:${m.id}`
      if (seen.current?.has(key) === false && m.from_user_id !== data.me.user_id && isNew(m.ts)) {
        const hero = m.character_id ? data.characters.find((c) => c.id === m.character_id)?.name : null
        const x = member(m.from_user_id)
        fresh.push({ key, who: hero || x?.display_name || x?.nickname || m.from_label || '', text: m.text, at: Date.now() })
      }
    }
    for (const e of log) {
      const key = `l:${e.key}`
      if (seen.current?.has(key) === false && isNew(e.ts) && (e.kind === 'roll' || e.kind === 'item' || e.kind === 'combat'))
        fresh.push({ key, who: e.who ?? '', text: e.text, at: Date.now() })
    }
    // первый снимок комнаты — уже прочитанное, всплывает только новое
    seen.current = new Set([...chat.map((m) => `c:${m.id}`), ...log.map((e) => `l:${e.key}`)])
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (fresh.length) setList((l) => [...l, ...fresh].slice(-MAX))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat, log, data])

  useEffect(() => {
    if (!list.length) return
    const next = Math.min(...list.map((t) => t.at)) + LIFE_MS - Date.now()
    const t = window.setTimeout(() => setList((l) => l.filter((x) => Date.now() - x.at < LIFE_MS)), Math.max(50, next))
    return () => window.clearTimeout(t)
  }, [list])

  if (!list.length) return null
  return (
    <ol className="tp-toasts" aria-live="polite">
      {list.map((t) => (
        <li key={t.key}>
          <button type="button" className="tp-toast-item" onClick={() => emitRoomCommand({ type: 'panel.open', tab: 'feed' })}>
            {t.who && <b>{t.who}</b>} {t.text}
          </button>
        </li>
      ))}
    </ol>
  )
}
