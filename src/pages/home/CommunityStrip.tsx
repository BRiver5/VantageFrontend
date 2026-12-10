/**
 * «Мастерская сообщества» на главной: опубликованные монстры, предметы, книги и миры других мастеров.
 * Сначала популярное за месяц, если его мало — просто новое. Пусто — секции нет.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Plus } from 'lucide-react'
import { homebrewFeed, type Homebrew } from '../../api'
import { useAuth } from '../../auth/AuthContext'
import { HomebrewCard } from '../../homebrew/HomebrewPage'

const SHOW = 12

export function CommunityStrip() {
  const { user } = useAuth()
  const [items, setItems] = useState<Homebrew[] | null>(null)

  useEffect(() => {
    let alive = true
    homebrewFeed({ sort: 'top', days: 30, limit: SHOW })
      .then(async (top) => {
        if (top.items.length >= 4) return top.items
        const fresh = await homebrewFeed({ sort: 'new', limit: SHOW })
        const seen = new Set(top.items.map((h) => h.id))
        return [...top.items, ...fresh.items.filter((h) => !seen.has(h.id))].slice(0, SHOW)
      })
      .then((list) => alive && setItems(list))
      .catch(() => alive && setItems([]))
    return () => {
      alive = false
    }
  }, [])

  if (!items?.length) return null

  return (
    <section className="home-section home-community" aria-label="Мастерская сообщества">
      <div className="home-community-head">
        <h2 className="home-h2">Мастерская сообщества</h2>
        <span className="home-community-links">
          {user && (
            <Link to="/homebrew" className="home-community-link">
              <Plus aria-hidden="true" /> Создать своё
            </Link>
          )}
          <Link to="/homebrew?tab=community" className="home-community-link">
            Все <ArrowRight aria-hidden="true" />
          </Link>
        </span>
      </div>
      <ul className="home-community-row">
        {items.map((h) => (
          <li key={h.id}>
            <HomebrewCard h={h} community />
          </li>
        ))}
      </ul>
    </section>
  )
}
