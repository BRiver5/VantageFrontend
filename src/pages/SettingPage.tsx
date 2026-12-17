/**
 * Страница сеттинга (/settings/:id): мир, его книги с фильтром языка и нововведения по разделам.
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, Hourglass, Landmark, MapPin } from 'lucide-react'
import {
  enrichBooksBackgrounds,
  getBookContents,
  getBooks,
  getOne,
  settingPictureUrl,
  splitTitle,
  totalsOf,
} from '../api'
import type { Book, BookContents, ContentTotals, Setting } from '../api'
import { Corners, CoverImage, Divider } from '../ornaments'
import { TomeSections } from './bookContentsUi'
import { LootChips } from './home/LootChips'
import { scrollToTomeSection } from '../contentSections'
import { bgUrl } from '../media'
import { countLabel } from '../lib/plural'
import { useAtlasWorld, WorldTabs } from '../atlas/WorldTabs'
import { LangBadge, LangFilter, useLangFilter } from '../books/bookLang'

export default function SettingPage() {
  const { id } = useParams<{ id: string }>()
  const [setting, setSetting] = useState<Setting | null>(null)
  const [books, setBooks] = useState<Book[]>([])
  const [contents, setContents] = useState<BookContents | null>(null)
  const [error, setError] = useState<string | null>(null)
  const lang = useLangFilter(books)

  useEffect(() => {
    if (!id) return
    setSetting(null)
    setBooks([])
    setContents(null)
    Promise.all([getOne<Setting>('settings', id), getBooks()])
      .then(async ([s, allBooks]) => {
        const own = allBooks.filter((b) => b.settings_id === id)
        setSetting(s)
        setBooks(own)
        // сводим нововведения всех книг мира в один каталог
        const parts = await Promise.all(own.map((b) => getBookContents(b.id).catch(() => ({}) as BookContents)))
        const merged: BookContents = {}
        const seen = new Set<string>()
        for (const part of parts) {
          for (const [key, list] of Object.entries(part)) {
            merged[key] ??= []
            for (const entry of list) {
              const eid = entry.id as string | undefined
              const mark = `${key}:${eid ?? JSON.stringify(entry)}`
              if (seen.has(mark)) continue
              seen.add(mark)
              merged[key].push(entry)
            }
          }
        }
        setContents(await enrichBooksBackgrounds(merged, own))
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }, [id])

  const totals = useMemo<ContentTotals>(() => totalsOf(books), [books])
  const atlas = useAtlasWorld(setting ? splitTitle(setting.settings_title).en : null)

  if (error) return <p className="status-line is-error">Мир не найден: {error}</p>
  if (!setting) return <p className="status-line">Открываем портал…</p>

  const { ru, en } = splitTitle(setting.settings_title)
  const art = settingPictureUrl(setting, 1600, 720)

  return (
    <section className="book-page">
      <Link to="/" className="back-link">
        <ArrowLeft aria-hidden="true" /> ко всем мирам
      </Link>

      <div className="world-hero" data-tour="world-hero">
        <span className="world-hero-bg" style={{ backgroundImage: `url("${bgUrl(art)}")` }} aria-hidden="true" />
        <div className="world-hero-inner">
          <span className="setting-kicker">Сеттинг</span>
          <h1 className="book-title gold-text">{ru}</h1>
          {en && <span className="setting-name-en">{en}</span>}
          {setting.settings_description && (
            <p className="setting-hero-desc">{setting.settings_description}</p>
          )}
          <div className="card-chips" style={{ marginTop: 14 }}>
            <span className="chip"><BookOpen aria-hidden="true" />{countLabel(books.length, ['книга', 'книги', 'книг'])}</span>
            <span className="chip"><Landmark aria-hidden="true" />мир мультивселенной</span>
            {atlas && <span className="chip"><MapPin aria-hidden="true" />{countLabel(atlas.counts.markers, ['место', 'места', 'мест'])} на карте</span>}
            {atlas && <span className="chip"><Hourglass aria-hidden="true" />{countLabel(atlas.counts.events, ['событие', 'события', 'событий'])} в летописи</span>}
          </div>
        </div>
      </div>

      <WorldTabs
        world={atlas}
        worldName={ru}
        settingEn={en || undefined}
        overview={
          <>
            <Divider />

            <div className="lang-scope">
              {lang.useful && <LangFilter value={lang.value} onChange={lang.set} />}
              <h2 className="section-title gold-text">Тома мира</h2>
              <p className="section-sub">Летописи и приключения, изданные для этого сеттинга</p>
            </div>
            <div className="carousel tome-carousel" data-tour="world-tomes">
              {lang.filtered.map((b) => {
                const t = splitTitle(b.title)
                return (
                  <Link key={b.id} to={`/books/${b.id}`} className="tome-card" data-tour="world-tome">
                    <span className="tome-card-cover">
                      <CoverImage src={b.book_cover_url} alt={b.title} />
                      <LangBadge book={b} />
                    </span>
                    <span className="hex-code">{b.book_code}</span>
                    <span className="tome-card-name">{t.ru}</span>
                  </Link>
                )
              })}
            </div>

            <Divider />

            <div className="loot-bar" data-tour="world-loot">
              <Corners size={38} />
              <div className="loot-title">Нововведения мира — {ru}</div>
              <LootChips totals={totals} onSelect={(key) => scrollToTomeSection(key)} />
            </div>

            {contents ? (
              <TomeSections contents={contents} />
            ) : (
              <p className="status-line">Сводим летописи всех томов…</p>
            )}
          </>
        }
      />
    </section>
  )
}
