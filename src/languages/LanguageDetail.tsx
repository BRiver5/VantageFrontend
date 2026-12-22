/**
 * Страница языка (/languages/:slug): титул с паспортом языка и вкладки —
 * «Обзор» (описание, лингвистика, грамматика, история, словарик), «Алфавит и шрифты»,
 * «Письмо» (конструктор PDF) и «Носители» (кто говорит в каталоге). Вкладка — в адресе (#letter).
 */
import { ListBackLink } from '../pages/details/shared'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, Feather, PenLine, Search, Type, Users } from 'lucide-react'
import { TermMarkdown } from '../terms/TermPages'
import { AlphabetTab, DownloadFont } from './Alphabet'
import { getLanguage, getSpeakers, type LanguagePage, type LanguageSummary, type SpeakerKind, type SpeakerRef, type Speakers } from './api'
import { isScript, mainFont, type ScriptId } from './fonts'
import { LetterMaker } from './LetterMaker'
import { ScriptText } from './ScriptText'

type Tab = 'about' | 'alphabet' | 'letter' | 'speakers'
const TABS: { id: Tab; label: string; icon: typeof BookOpen }[] = [
  { id: 'about', label: 'Обзор', icon: BookOpen },
  { id: 'alphabet', label: 'Алфавит и шрифты', icon: Type },
  { id: 'letter', label: 'Письмо', icon: PenLine },
  { id: 'speakers', label: 'Носители', icon: Users },
]
const isTab = (s: string): s is Tab => TABS.some((t) => t.id === s)

/** Тело страницы — разделы «## Заголовок» */
function sections(body: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const chunk of body.split(/^## /m)) {
    const nl = chunk.indexOf('\n')
    if (nl < 0 || !chunk.trim()) continue
    out.set(chunk.slice(0, nl).trim(), chunk.slice(nl + 1).trim())
  }
  return out
}

/** Таблица «Слово | Значение» → пары */
function wordPairs(md: string | undefined): [string, string][] {
  if (!md) return []
  return md
    .split('\n')
    .filter((l) => l.trim().startsWith('|'))
    .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()))
    .filter((c) => c.length >= 2 && !/^:?-{3,}/.test(c[0]) && c[0] !== 'Слово')
    .map((c) => [c[0], c[1]] as [string, string])
}

const PROSE = ['Описание', 'Лингвистика', 'Грамматика', 'История']

export function LanguageDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const { hash } = useLocation()
  const navigate = useNavigate()
  const [lang, setLang] = useState<LanguagePage | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [speakers, setSpeakers] = useState<Speakers | null>(null)
  const tab: Tab = isTab(hash.slice(1)) ? (hash.slice(1) as Tab) : 'about'
  const tabsRef = useRef<HTMLElement>(null)
  /** Открыть вкладку; если страница ниже начала вкладок или переход из шапки — подвести вкладки к верху экрана */
  const go = (t: Tab, reveal = false) => {
    navigate({ hash: t === 'about' ? '' : t }, { replace: true })
    const el = tabsRef.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY
    if (reveal || window.scrollY > top) window.scrollTo({ top, behavior: reveal ? 'smooth' : 'instant' as ScrollBehavior })
  }

  useEffect(() => {
    let on = true
    setLang(null)
    setErr(null)
    setSpeakers(null)
    getLanguage(slug).then(
      (x) => on && setLang(x),
      (e) => on && setErr(e instanceof Error ? e.message : 'Язык не найден'),
    )
    getSpeakers(slug).then(
      (x) => on && setSpeakers(x),
      () => {},
    )
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    return () => {
      on = false
    }
  }, [slug])

  const parts = useMemo(() => (lang ? sections(lang.body) : new Map<string, string>()), [lang])

  if (err) {
    return (
      <section className="book-page lp">
        <Link to="/languages" className="back-link">
          <ArrowLeft aria-hidden="true" /> ко всем языкам
        </Link>
        <p className="status-line is-error">{err}</p>
      </section>
    )
  }
  if (!lang) {
    return (
      <section className="book-page lp">
        <p className="status-line">Открываем словарь…</p>
      </section>
    )
  }

  const script = isScript(lang.script) ? lang.script : null
  const counts = speakers ? { creatures: speakers.creatures.total, races: speakers.races.total + speakers.subraces.total, backgrounds: speakers.backgrounds.total } : null
  const total = counts ? counts.creatures + counts.races + counts.backgrounds : null
  const parent = lang.dialect_of ? lang.related_languages.find((r) => r.slug === lang.dialect_of) : undefined

  return (
    <section className="book-page lp">
      <header className="lp-hero">
        {script && (
          <div className="lp-hero-mark" aria-hidden="true">
            <ScriptText script={script} text={lang.title} height={170} />
          </div>
        )}
        <div className="lp-hero-main">
          <ListBackLink base="/languages" className="lp-back">
            <ArrowLeft aria-hidden="true" /> Все языки
          </ListBackLink>
          <span className="lp-kicker">
            {lang.kind} язык
            {parent && (
              <>
                {' '}· диалект <Link to={`/languages/${parent.slug}`}>{parent.title}</Link>
              </>
            )}
          </span>
          <h1 className="lp-title gold-text">{lang.title}</h1>
          <p className="lp-en">{lang.en}</p>
          <p className="lp-lede">{lang.short}</p>
          {script && (
            <div className="lp-hero-name">
              <ScriptText script={script} text={lang.title} height={38} />
              <small>
                Так пишется «{lang.title}» · {mainFont(script).title}
              </small>
            </div>
          )}
          <div className="lp-hero-actions">
            {script ? (
              <>
                <button type="button" className="lt-btn is-primary" onClick={() => go('letter', true)}>
                  <Feather aria-hidden="true" /> Написать письмо
                </button>
                <button type="button" className="lt-btn" onClick={() => go('alphabet', true)}>
                  <Type aria-hidden="true" /> Алфавит и шрифт
                </button>
              </>
            ) : (
              <span className="lp-hero-nofont">{lang.script_title ? 'Канонического шрифта у этого письма нет' : 'Письменности у языка нет'}</span>
            )}
          </div>
        </div>

        <aside className="lp-passport" aria-label="Паспорт языка">
          <h2>Паспорт языка</h2>
          <dl>
            <Fact label="Письменность">
              {lang.script_title ?? 'нет'}
              {lang.script_title && !script && <em> · шрифта нет</em>}
            </Fact>
            <Fact label="Носители">{lang.speakers.join(', ')}</Fact>
            {lang.dialects.length > 0 && (
              <Fact label="Диалекты">
                <LangInline list={lang.dialects} />
              </Fact>
            )}
            {lang.same_script.length > 0 && (
              <Fact label="Тем же письмом">
                <LangInline list={lang.same_script} />
              </Fact>
            )}
            <Fact label="В каталоге">
              {total === null ? (
                <span className="lp-muted">считаем…</span>
              ) : total === 0 ? (
                <span className="lp-muted">пока нет записей</span>
              ) : (
                <button type="button" className="lp-linkish" onClick={() => go('speakers', true)}>
                  {[counts!.creatures && `${counts!.creatures} ${plural(counts!.creatures, 'существо', 'существа', 'существ')}`, counts!.races && `${counts!.races} ${plural(counts!.races, 'раса', 'расы', 'рас')}`, counts!.backgrounds && `${counts!.backgrounds} ${plural(counts!.backgrounds, 'предыстория', 'предыстории', 'предысторий')}`]
                    .filter(Boolean)
                    .join(' · ')}
                </button>
              )}
            </Fact>
          </dl>
        </aside>
      </header>

      <nav ref={tabsRef} className="lp-tabs" role="tablist" aria-label="Разделы языка">
        {TABS.filter((t) => script || t.id !== 'letter').map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'is-on' : ''} onClick={() => go(id)}>
            <Icon aria-hidden="true" />
            {label}
            {id === 'speakers' && total ? <span className="lp-tab-count">{total}</span> : null}
          </button>
        ))}
      </nav>

      <div className="lp-body" role="tabpanel">
        {tab === 'about' && <AboutTab lang={lang} parts={parts} script={script} onLetter={() => go('letter', true)} />}
        {tab === 'alphabet' && <AlphabetTab key={lang.slug} script={script} intro={parts.get('Алфавит') ?? ''} />}
        {tab === 'letter' && <LetterMaker key={lang.slug} script={script} language={lang.title} />}
        {tab === 'speakers' && <SpeakersTab data={speakers} />}
      </div>
    </section>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="lp-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function LangInline({ list }: { list: LanguageSummary[] }) {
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

function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}

/* ---------- обзор ---------- */

function AboutTab({ lang, parts, script, onLetter }: { lang: LanguagePage; parts: Map<string, string>; script: ScriptId | null; onLetter: () => void }) {
  const words = wordPairs(parts.get('Слова и имена'))
  const prose = PROSE.filter((t) => parts.get(t))
  return (
    <div className="lp-about">
      <article className="lp-prose">
        {prose.map((title, i) => (
          <section key={title} className={`lp-sec${i === 0 ? ' is-lead' : ''}`}>
            <h2 className="lp-h2">{title}</h2>
            <TermMarkdown src={parts.get(title)!} />
          </section>
        ))}
      </article>

      <aside className="lp-aside">
        {words.length > 0 && (
          <section className="lp-card">
            <h3 className="lp-card-title">Слова и имена</h3>
            <dl className="lp-words">
              {words.map(([w, meaning]) => (
                <div key={w}>
                  <dt>{w}</dt>
                  <dd>{meaning}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {script && (
          <section className="lp-card lp-card--letter">
            <div className="lp-mini-sheet" aria-hidden="true">
              <ScriptText script={script} text="Встретимся на рассвете у северных ворот" height={20} />
            </div>
            <h3 className="lp-card-title">Письмо на этом языке</h3>
            <p>Напишите текст по-русски — он ляжет на пергамент письмом языка. Готовый лист скачивается в PDF.</p>
            <button type="button" className="lt-btn is-primary is-wide" onClick={onLetter}>
              <Feather aria-hidden="true" /> Открыть конструктор
            </button>
            <DownloadFont font={mainFont(script)} secondary wide />
          </section>
        )}

        {lang.related_languages.length > 0 && (
          <section className="lp-card">
            <h3 className="lp-card-title">Родственные языки</h3>
            <ul className="lp-rel">
              {lang.related_languages.map((r) => (
                <li key={r.slug}>
                  <Link to={`/languages/${r.slug}`}>
                    <span className="lp-rel-script" aria-hidden="true">
                      {isScript(r.script) ? <ScriptText script={r.script} text={r.title} height={18} /> : <i>без письма</i>}
                    </span>
                    <b>{r.title}</b>
                    <small>{r.short}</small>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </div>
  )
}

/* ---------- носители ---------- */

const GROUPS: { kind: SpeakerKind; title: string; path: string }[] = [
  { kind: 'races', title: 'Расы', path: '/races' },
  { kind: 'subraces', title: 'Подрасы', path: '/subraces' },
  { kind: 'backgrounds', title: 'Предыстории', path: '/backgrounds' },
]
const STEP = 60

function formatCr(cr: number): string {
  if (cr === 0.125) return '1/8'
  if (cr === 0.25) return '1/4'
  if (cr === 0.5) return '1/2'
  return String(cr)
}

function SpeakersTab({ data }: { data: Speakers | null }) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'name' | 'cr'>('name')
  const [shown, setShown] = useState(STEP)
  const creatures = useMemo(() => {
    const list = data?.creatures.items ?? []
    const query = q.trim().toLocaleLowerCase('ru')
    const hit = query ? list.filter((c) => c.title.toLocaleLowerCase('ru').includes(query)) : list
    return sort === 'cr' ? [...hit].sort((a, b) => (b.cr ?? -1) - (a.cr ?? -1) || a.title.localeCompare(b.title, 'ru')) : hit
  }, [data, q, sort])

  if (!data) return <p className="status-line">Ищем носителей…</p>
  const empty = GROUPS.every(({ kind }) => !data[kind].total) && !data.creatures.total
  if (empty) return <p className="lt-note">В каталоге пока нет записей с этим языком.</p>

  return (
    <div className="lp-speakers">
      <div className="lp-stats">
        {[...GROUPS, { kind: 'creatures' as const, title: 'Существа', path: '/bestiary' }].map(({ kind, title }) => (
          <a key={kind} href={`#sp-${kind}`} className={`lp-stat${data[kind].total ? '' : ' is-zero'}`} onClick={(e) => (e.preventDefault(), document.getElementById(`sp-${kind}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))}>
            <b>{data[kind].total}</b>
            <span>{title}</span>
          </a>
        ))}
      </div>

      {GROUPS.filter(({ kind }) => data[kind].total).map(({ kind, title, path }) => (
        <section key={kind} id={`sp-${kind}`} className="lp-sp-group">
          <h3 className="lt-h3">{title}</h3>
          <div className="lp-sp-cards">
            {data[kind].items.map((s) => (
              <SpeakerCard key={s.id} s={s} to={`${path}/${s.id}`} />
            ))}
          </div>
        </section>
      ))}

      {data.creatures.total > 0 && (
        <section id="sp-creatures" className="lp-sp-group">
          <div className="lp-sp-head">
            <h3 className="lt-h3">
              Существа <span>{creatures.length === data.creatures.total ? data.creatures.total : `${creatures.length} из ${data.creatures.total}`}</span>
            </h3>
            <label className="lp-search">
              <Search aria-hidden="true" />
              <input value={q} onChange={(e) => (setQ(e.target.value), setShown(STEP))} placeholder="Найти существо" aria-label="Найти существо" />
            </label>
            <div className="lw-seg" role="radiogroup" aria-label="Порядок">
              <button type="button" role="radio" aria-checked={sort === 'name'} className={sort === 'name' ? 'is-on' : ''} onClick={() => setSort('name')}>
                А–Я
              </button>
              <button type="button" role="radio" aria-checked={sort === 'cr'} className={sort === 'cr' ? 'is-on' : ''} onClick={() => setSort('cr')}>
                По опасности
              </button>
            </div>
          </div>
          <ul className="lp-creatures">
            {creatures.slice(0, shown).map((c) => (
              <li key={c.id}>
                <Link to={`/bestiary/${c.id}`} title={c.how}>
                  <span>{c.title}</span>
                  {c.cr != null && <small>ПО {formatCr(c.cr)}</small>}
                </Link>
              </li>
            ))}
          </ul>
          {creatures.length > shown && (
            <button type="button" className="lt-btn lp-more" onClick={() => setShown((n) => n + STEP * 2)}>
              Показать ещё · осталось {creatures.length - shown}
            </button>
          )}
          {creatures.length === 0 && <p className="lt-note">Никого не нашли.</p>}
        </section>
      )}
    </div>
  )
}

function SpeakerCard({ s, to }: { s: SpeakerRef; to: string }) {
  // «как» показываем, только если это не просто название языка (понимает, но не говорит; по выбору…)
  // обрывки вроде «Один на выбор (Эльфийский» (список на сервере режется по запятым) — не показываем
  const balanced = (s.how.match(/\(/g) ?? []).length === (s.how.match(/\)/g) ?? []).length
  const extra = s.how && balanced && s.how.split(/\s+/).length > 2 ? s.how : null
  return (
    <Link to={to} className="lp-sp-card">
      <b>{s.title}</b>
      {extra && <small>{extra}</small>}
    </Link>
  )
}
