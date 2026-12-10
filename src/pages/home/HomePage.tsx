import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Backpack, BookMarked, DoorOpen, Gem, Landmark, ScrollText, Skull, Sparkles, Swords, VenetianMask } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { getBooks, getSettings } from '../../api'
import type { Book, Setting } from '../../api'
import { DieImage } from '../../dice/diceAssets'
import { Flourish } from '../../ui/Ornate'
import { SearchBar } from '../../search/GlobalSearch'
import { ContinueRoom } from '../../rooms/ContinueRoom'
import { RecentStrip } from '../../recent/RecentList'
import { LootBar } from './LootChips'
import { BookHive } from './BookHive'
import { CommunityStrip } from './CommunityStrip'
import { LangFilter, useLangFilter } from '../../books/bookLang'
import { BASIC_ID, CORE_RULES_ART, type Realm, SettingsCarousel } from './SettingsCarousel'

/** Справочник под поиском на главной */
const HOME_SECTIONS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/classes', label: 'Классы', icon: Swords },
  { to: '/races', label: 'Расы', icon: VenetianMask },
  { to: '/backgrounds', label: 'Предыстории', icon: Landmark },
  { to: '/feats', label: 'Черты', icon: Award },
  { to: '/spells', label: 'Заклинания', icon: Sparkles },
  { to: '/equipment', label: 'Снаряжение', icon: Backpack },
  { to: '/items', label: 'Предметы', icon: Gem },
  { to: '/bestiary', label: 'Бестиарий', icon: Skull },
  { to: '/terms', label: 'Термины', icon: BookMarked },
]

/* ---------- Главная ---------- */

export function HomePage() {
  const { user } = useAuth()
  const [settings, setSettings] = useState<Setting[]>([])
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeRealm, setActiveRealm] = useState<string>(BASIC_ID)

  useEffect(() => {
    Promise.all([getSettings(), getBooks()])
      .then(([s, b]) => {
        setSettings(s)
        setBooks(b)
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false))
  }, [])

  const realms = useMemo<Realm[]>(() => {
    const basic: Realm = {
      id: BASIC_ID,
      title: 'Базовые правила [Core Rules]',
      desc: 'Общие тома: правила, монстры и сокровища, не привязанные к одному миру.',
      pictureUrl: CORE_RULES_ART,
      books: books.filter((b) => !b.settings_id),
    }
    const rest = settings.map((s) => ({
      id: s.id,
      title: s.settings_title,
      desc: s.settings_description,
      pictureUrl: s.settings_picture_urls[0] ?? null,
      books: books.filter((b) => b.settings_id === s.id),
    }))
    // миры с книгами — вперёд
    rest.sort((a, b) => b.books.length - a.books.length)
    return [basic, ...rest]
  }, [settings, books])

  const realm = realms.find((r) => r.id === activeRealm) ?? realms[0]
  const lang = useLangFilter(realm.books)

  return (
    <>
      <section className="home-top">
        <h1 className="home-title gold-text">Vantage</h1>
        <SearchBar />
        {/* разделы сайта — ряд медальонов; под ним — «Играть» */}
        <nav className="home-medals" aria-label="Разделы">
          {HOME_SECTIONS.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="home-medal">
              <span className="home-medal-hex" aria-hidden="true">
                <svg viewBox="0 0 100 115.5">
                  <polygon className="home-medal-out" points="50,1.5 98.5,29.5 98.5,86 50,114 1.5,86 1.5,29.5" />
                  <polygon className="home-medal-in" points="50,9 92,33.5 92,82 50,106.5 8,82 8,33.5" />
                </svg>
                <Icon />
              </span>
              <span className="home-medal-label">{label}</span>
            </Link>
          ))}
        </nav>
        <PlayStrip signedIn={!!user} />
        <ContinueRoom />
        <RecentStrip />
      </section>

      <section className="home-section" aria-label="Миры">
        <h2 className="home-h2">Миры</h2>
        {error ? (
          <p className="status-line is-error">Архив недоступен: {error}</p>
        ) : (
          <SettingsCarousel realms={realms} activeId={realm.id} onSelect={setActiveRealm} />
        )}
      </section>

      <CommunityStrip />

      <section className="home-section lang-scope" aria-label="Книги мира">
        {lang.useful && <LangFilter value={lang.value} onChange={lang.set} />}
        <h2 className="home-h2">Книги</h2>
        {!loading && !error && <LootBar realm={realm} />}
        {!error && <BookHive books={lang.filtered} loading={loading} />}
      </section>
    </>
  )
}

/** «Играть»: надпись между завитками и два входа — к героям и в комнаты */
function PlayStrip({ signedIn }: { signedIn: boolean }) {
  const to = (path: string) => (signedIn ? path : '/login')
  return (
    <div className="home-play" role="group" aria-label="Играть">
      <div className="home-play-title">
        <Flourish />
        <span className="home-play-word">
          <DieImage type={20} size={26} className="die-play-icon" />
          <span className="gold-text">Играть</span>
        </span>
        <Flourish end />
      </div>
      <div className="home-play-row">
        <Link to={to('/characters')} className="cs-btn cs-btn--ghost">
          <ScrollText aria-hidden="true" /> Персонажи
        </Link>
        <Link to={to('/rooms')} className="cs-btn">
          <DoorOpen aria-hidden="true" /> Комнаты
        </Link>
      </div>
    </div>
  )
}
