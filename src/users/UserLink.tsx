/** Имя или аватар автора — ссылка на его публичный профиль /u/:nickname */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { userPath } from './paths'

/**
 * Без ника (автор удалён или старый ответ сервера) — просто текст, без ссылки.
 * decorative — дубль ссылки рядом с именем (аватар): мимо него не ходит Tab и экранный диктор.
 */
export function UserLink({
  nickname,
  className,
  title,
  decorative,
  children,
}: {
  nickname: string | null | undefined
  className?: string
  title?: string
  decorative?: boolean
  children: ReactNode
}) {
  if (!nickname) return className ? <span className={className}>{children}</span> : <>{children}</>
  return (
    <Link
      to={userPath(nickname)}
      className={className ? `${className} user-link` : 'user-link'}
      title={title ?? `Профиль @${nickname}`}
      {...(decorative ? { tabIndex: -1, 'aria-hidden': true } : {})}
    >
      {children}
    </Link>
  )
}
