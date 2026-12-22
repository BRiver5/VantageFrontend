/**
 * Языки D&D: список (/languages) — языки по группам с названием, написанным их письмом,
 * и все шрифты письменностей. Страница языка — LanguageDetail.tsx.
 */
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { FontCard } from './Alphabet'
import { FONTS } from './fonts'
import { loadLanguages, type LanguageList, type LanguageSummary } from './api'
import { ScriptText } from './ScriptText'
import { TextField } from '../ui/kit'

/* ---------- список ---------- */

const KIND_TITLES: Record<string, string> = {
  Стандартный: 'Стандартные',
  Экзотический: 'Экзотические',
  'Диалект Первичного': 'Диалекты Первичного',
  Тайный: 'Тайные',
  Особый: 'Особые',
}

export function LanguagesIndexPage() {
  const [data, setData] = useState<LanguageList | null>(null)
  const [failed, setFailed] = useState(false)
  const [q, setQ] = useState('')
  useEffect(() => {
    void loadLanguages().then((r) => (r ? setData(r) : setFailed(true)))
  }, [])
  const query = q.trim().toLowerCase()
  const groups = useMemo(() => {
    if (!data) return []
    const hit = (l: LanguageSummary) =>
      !query || [l.title, l.en, l.short, l.script_title ?? '', ...l.speakers].some((s) => s.toLowerCase().includes(query))
    return data.kinds.map((kind) => ({ kind, items: data.items.filter((l) => l.kind === kind && hit(l)) })).filter((g) => g.items.length)
  }, [data, query])

  return (
    <section className="book-page tm-page lang-index">
      <header className="tm-head">
        <span className="setting-kicker">База знаний</span>
        <h1 className="book-title gold-text">Языки</h1>
        <p className="tm-lede">
          Речь народов, планов и тайных кругов: как звучит, как устроена, чем пишется. На странице языка — алфавит и
          письмо, которое можно скачать в PDF.
        </p>
        <TextField
          className="tm-search"
          icon={<Search aria-hidden="true" />}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Эльфийский, руны, демоны…"
          aria-label="Поиск языка"
        />
      </header>
      {!data && !failed && <p className="status-line">Собираем словари…</p>}
      {failed && <p className="status-line is-error">Не удалось загрузить языки.</p>}
      {data && groups.length === 0 && <p className="status-line">Ничего не нашлось.</p>}
      {groups.map((g) => (
        <div key={g.kind} className="tm-group">
          <h2 className="home-h2">{KIND_TITLES[g.kind] ?? g.kind}</h2>
          <ul className="lang-grid">
            {g.items.map((l) => (
              <li key={l.slug}>
                <Link to={`/languages/${l.slug}`} className="lang-card">
                  <span className="lang-card-script" aria-hidden="true">
                    {l.script ? <ScriptText script={l.script} text={l.title} height={22} /> : <span className="lang-card-none">{l.script_title ? 'нет шрифта' : 'без письма'}</span>}
                  </span>
                  <b>{l.title}</b>
                  <span className="lang-card-en">{l.en}</span>
                  <span className="lang-card-short">{l.short}</span>
                  <span className="lang-card-meta">{l.script_title ? `${l.script_title}${l.script ? '' : ' · шрифта нет'}` : 'Письменности нет'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {data && !query && (
        <div className="tm-group" id="fonts">
          <h2 className="home-h2">Шрифты письменностей</h2>
          <p className="lang-note">
            Канонические письменности D&amp;D в TTF: шрифты Нила Дэвидсона (Pixel Sagas) по лицензии SIL Open Font License 1.1 —
            архив с лицензией качается прямо отсюда. Инфернальное письмо — шрифт Space-G.
          </p>
          <div className="lt-fontgrid">
            {Object.values(FONTS).map((f) => (
              <FontCard key={f.id} font={f} />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

/* ---------- страница языка ---------- */

export { LanguageDetailPage } from './LanguageDetail'
