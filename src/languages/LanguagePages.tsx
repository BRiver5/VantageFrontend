/**
 * Языки D&D: список (/languages) и страница языка (/languages/:slug) — описание,
 * лингвистика, грамматика, алфавит с таблицей знаков, письмо в PDF, история,
 * кто говорит на языке в каталоге.
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Search } from 'lucide-react'
import { TermMarkdown } from '../terms/TermPages'
import { Alphabet } from './Alphabet'
import { getLanguage, getSpeakers, loadLanguages, type LanguageList, type LanguagePage, type LanguageSummary, type SpeakerKind, type Speakers } from './api'
import { LetterMaker } from './LetterMaker'
import { ScriptText } from './ScriptText'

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
        <label className="tm-search">
          <Search aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Эльфийский, руны, демоны…" aria-label="Поиск языка" />
        </label>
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
                    {l.script ? <ScriptText script={l.script} text={l.title} height={22} /> : <span className="lang-card-none">без письма</span>}
                  </span>
                  <b>{l.title}</b>
                  <span className="lang-card-en">{l.en}</span>
                  <span className="lang-card-short">{l.short}</span>
                  <span className="lang-card-meta">{l.script_title ?? 'Письменности нет'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

/* ---------- страница языка ---------- */

interface Section {
  title: string
  body: string
}

/** Тело страницы — разделы «## Заголовок» */
function sections(body: string): Section[] {
  const out: Section[] = []
  for (const chunk of body.split(/^## /m)) {
    const nl = chunk.indexOf('\n')
    if (nl < 0 || !chunk.trim()) continue
    out.push({ title: chunk.slice(0, nl).trim(), body: chunk.slice(nl + 1).trim() })
  }
  return out
}

const ANCHORS: Record<string, string> = {
  Описание: 'about',
  Лингвистика: 'linguistics',
  Грамматика: 'grammar',
  Алфавит: 'alphabet',
  История: 'history',
  'Слова и имена': 'words',
}

export function LanguageDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const [lang, setLang] = useState<LanguagePage | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    let on = true
    setLang(null)
    setErr(null)
    getLanguage(slug).then(
      (x) => on && setLang(x),
      (e) => on && setErr(e instanceof Error ? e.message : 'Язык не найден'),
    )
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    return () => {
      on = false
    }
  }, [slug])

  const parts = useMemo(() => (lang ? sections(lang.body) : []), [lang])
  const hasLetter = !!lang?.script

  return (
    <section className="book-page tm-page lang-page">
      <Link to="/languages" className="back-link">
        <ArrowLeft aria-hidden="true" /> ко всем языкам
      </Link>
      {err && <p className="status-line is-error">{err}</p>}
      {!lang && !err && <p className="status-line">Открываем словарь…</p>}
      {lang && (
        <article className="lang-article">
          <header className="lang-hero">
            {lang.script && (
              <div className="lang-hero-script" aria-hidden="true">
                <ScriptText script={lang.script} text={lang.title} height={46} />
              </div>
            )}
            <span className="setting-kicker">
              {lang.kind}
              {lang.dialect_of && lang.related_languages[0] ? ` · ${lang.related_languages.find((r) => r.slug === lang.dialect_of)?.title ?? ''}` : ''}
            </span>
            <h1 className="book-title gold-text">{lang.title}</h1>
            <p className="lang-en">{lang.en}</p>
            <p className="tm-short">{lang.short}</p>
            <dl className="lang-facts">
              <div>
                <dt>Письменность</dt>
                <dd>{lang.script_title ?? 'нет'}</dd>
              </div>
              <div>
                <dt>Носители</dt>
                <dd>{lang.speakers.join(', ')}</dd>
              </div>
              {lang.dialects.length > 0 && (
                <div>
                  <dt>Диалекты</dt>
                  <dd>
                    <LangLinks list={lang.dialects} />
                  </dd>
                </div>
              )}
              {lang.same_script.length > 0 && (
                <div>
                  <dt>Тем же письмом</dt>
                  <dd>
                    <LangLinks list={lang.same_script} />
                  </dd>
                </div>
              )}
            </dl>
            <nav className="lang-toc" aria-label="Разделы">
              {parts.map((p) => (
                <a key={p.title} href={`#${ANCHORS[p.title] ?? p.title}`}>
                  {p.title}
                </a>
              ))}
              {hasLetter && <a href="#letter">Письмо</a>}
              <a href="#speakers">Кто говорит</a>
            </nav>
          </header>

          {parts.map((p) => (
            <section key={p.title} id={ANCHORS[p.title] ?? p.title} className="lang-sec">
              <h2>{p.title}</h2>
              <TermMarkdown src={p.body} />
              {p.title === 'Алфавит' && <Alphabet script={lang.script} />}
              {p.title === 'Алфавит' && hasLetter && (
                <section id="letter" className="lang-sec lang-sec--letter">
                  <h2>Письмо на языке</h2>
                  <p className="lang-note">
                    Напишите текст по-русски — он ляжет на лист знаками языка. Готовое письмо можно скачать в PDF и
                    раздать игрокам как реквизит.
                  </p>
                  <LetterMaker script={lang.script} language={lang.title} />
                </section>
              )}
            </section>
          ))}

          <SpeakersBlock slug={lang.slug} />

          {lang.related_languages.length > 0 && (
            <div className="tm-rel">
              <h2>Родственные языки</h2>
              <LangLinks list={lang.related_languages} chips />
            </div>
          )}
        </article>
      )}
    </section>
  )
}

function LangLinks({ list, chips = false }: { list: LanguageSummary[]; chips?: boolean }) {
  if (chips) {
    return (
      <div className="card-chips">
        {list.map((l) => (
          <Link key={l.slug} to={`/languages/${l.slug}`} className="chip" title={l.short}>
            {l.title}
          </Link>
        ))}
      </div>
    )
  }
  return (
    <>
      {list.map((l, i) => (
        <span key={l.slug}>
          {i > 0 && ', '}
          <Link to={`/languages/${l.slug}`}>{l.title}</Link>
        </span>
      ))}
    </>
  )
}

/* ---------- кто говорит ---------- */

const KINDS: { kind: SpeakerKind; title: string; path: string }[] = [
  { kind: 'races', title: 'Расы', path: '/races' },
  { kind: 'subraces', title: 'Подрасы', path: '/subraces' },
  { kind: 'backgrounds', title: 'Предыстории', path: '/backgrounds' },
  { kind: 'creatures', title: 'Существа', path: '/bestiary' },
]
const SHOW = 48

function SpeakersBlock({ slug }: { slug: string }) {
  const [data, setData] = useState<Speakers | null>(null)
  const [failed, setFailed] = useState(false)
  const [all, setAll] = useState<Partial<Record<SpeakerKind, boolean>>>({})
  useEffect(() => {
    let on = true
    setData(null)
    setFailed(false)
    setAll({})
    getSpeakers(slug).then(
      (r) => on && setData(r),
      () => on && setFailed(true),
    )
    return () => {
      on = false
    }
  }, [slug])
  const empty = data && KINDS.every(({ kind }) => !data[kind]?.total)
  return (
    <section id="speakers" className="lang-sec">
      <h2>Кто говорит в каталоге</h2>
      {!data && !failed && <p className="status-line">Ищем носителей…</p>}
      {failed && <p className="status-line is-error">Не удалось получить список.</p>}
      {empty && <p className="lang-note">В каталоге пока нет записей с этим языком.</p>}
      {data &&
        KINDS.filter(({ kind }) => data[kind]?.total).map(({ kind, title, path }) => {
          const group = data[kind]
          const items = all[kind] ? group.items : group.items.slice(0, SHOW)
          return (
            <div key={kind} className="lang-speakers">
              <h3>
                {title} <span>{group.total}</span>
              </h3>
              <div className="card-chips">
                {items.map((s) => (
                  <Link key={s.id} to={`${path}/${s.id}`} className="chip" title={s.how}>
                    {s.title}
                    {s.cr != null && <small className="lang-cr">ПО {formatCr(s.cr)}</small>}
                  </Link>
                ))}
                {group.items.length > SHOW && !all[kind] && (
                  <button type="button" className="chip lang-more" onClick={() => setAll((a) => ({ ...a, [kind]: true }))}>
                    Показать все ({group.total})
                  </button>
                )}
              </div>
            </div>
          )
        })}
    </section>
  )
}

function formatCr(cr: number): string {
  if (cr === 0.125) return '1/8'
  if (cr === 0.25) return '1/4'
  if (cr === 0.5) return '1/2'
  return String(cr)
}
