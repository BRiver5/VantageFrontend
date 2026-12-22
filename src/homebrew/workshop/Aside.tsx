/** Сообщество: сайдбар — авторы недели и мир недели. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, LogIn } from 'lucide-react'

import { useAuth } from '../../auth/AuthContext'
import { homebrewFeed, type HomebrewOf } from '../../api'
import { imageVariant } from '../../api/media'
import { Img } from '../../media'
import { UserLink } from '../../users/UserLink'
import { CreateMenu } from '../CreateMenu'
import { buttonClass } from '../../ui/kit'
import { worldStats } from '../browseText'
import { SaveButton } from '../rows'
import { useAsync } from '../../hooks/useAsync'

/* ---------- сайдбар ---------- */

interface Author {
  nickname: string | null
  name: string
  avatar: string | null
  likes: number
  posts: number
}

function useWeek() {
  const [week, setWeek] = useState<{ authors: Author[]; world: HomebrewOf<'setting'> | null } | null>(null)
  useAsync(
    [],
    () => Promise.all([homebrewFeed({ sort: 'top', days: 7, limit: 60 }), homebrewFeed({ kind: ['setting'], sort: 'top', days: 30, limit: 1 })]),
    ([top, worlds]) => {
      const by = new Map<string, Author>()
      for (const h of top.items) {
        const a = by.get(h.owner_id) ?? { nickname: h.owner_nickname ?? null, name: h.owner_name, avatar: h.owner_avatar ?? null, likes: 0, posts: 0 }
        a.likes += h.likes ?? 0
        a.posts += 1
        by.set(h.owner_id, a)
      }
      const authors = [...by.values()].sort((a, b) => b.likes - a.likes || b.posts - a.posts).slice(0, 5)
      setWeek({ authors, world: (worlds.items[0] as HomebrewOf<'setting'> | undefined) ?? null })
    },
    () => setWeek({ authors: [], world: null }),
  )
  return week
}

export function Aside() {
  const { user } = useAuth()
  const week = useWeek()
  return (
    <aside className="cmty-side">
      <div className="cmty-me">
        {user ? (
          <>
            <CreateMenu />
            <Link to="/homebrew" className={buttonClass({ variant: 'frame' })}>
              Мастерская
            </Link>
          </>
        ) : (
          <Link to="/login" className={buttonClass({ variant: 'frame' })}>
            <LogIn aria-hidden="true" /> Войти
          </Link>
        )}
      </div>

      {!!week?.authors.length && (
        <section className="side-box">
          <header className="sec-head">
            <h3>Авторы недели</h3>
          </header>
          <ol className="side-list">
            {week.authors.map((a) => (
              <li key={a.nickname ?? a.name}>
                <UserLink nickname={a.nickname} className="side-author">
                  <span className="hex-ava" aria-hidden="true">
                    {a.avatar ? <Img src={imageVariant(a.avatar, 'low')} alt="" /> : <b>{a.name.charAt(0).toUpperCase()}</b>}
                  </span>
                  <b>{a.name}</b>
                  <small>
                    <Heart aria-hidden="true" /> {a.likes}
                  </small>
                </UserLink>
              </li>
            ))}
          </ol>
        </section>
      )}

      {week?.world && <WorldOfWeek h={week.world} />}
    </aside>
  )
}

function WorldOfWeek({ h }: { h: HomebrewOf<'setting'> }) {
  const stats = worldStats(h).slice(0, 4)
  return (
    <section className="side-box">
      <header className="sec-head">
        <h3>Мир недели</h3>
      </header>
      <div className="wotw">
        <Link to={`/homebrew/${h.id}`} className="wotw-art" aria-hidden="true" tabIndex={-1}>
          {h.data.image ? <Img src={imageVariant(h.data.image, 'medium')} alt="" /> : <span className="is-blank" />}
        </Link>
        <div>
          <small>{h.owner_name}</small>
          <Link to={`/homebrew/${h.id}`} className="wotw-name">
            {h.name}
          </Link>
          <ul>
            {stats.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="wotw-foot">
        <span className="wotw-likes" title="Нравится">
          <Heart aria-hidden="true" /> <b>{h.likes ?? 0}</b>
        </span>
        <SaveButton h={h} />
      </div>
    </section>
  )
}
