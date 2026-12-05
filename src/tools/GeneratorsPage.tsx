/**
 * Генераторы для мастера: каталог из сотен генераторов имён и названий, плюс готовые наборы
 * «НИП» и «Таверна». Всё генерирует сервер (/api/namegen) — здесь только показ.
 * Избранное и недавние — в localStorage.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Beer, Check, ChevronRight, Copy, Dices, History, Loader2, RotateCcw, Search, Sparkles, Star, UserRound, X } from 'lucide-react'
import { Corners } from '../ornaments'
import {
  generateNames,
  generateNpc,
  generateTavern,
  getNamegenCatalog,
  rerollNpc,
  rerollTavern,
  searchGenerators,
  type GenderChoice,
  type Generated,
  type GeneratorMeta,
  type NamegenCatalog,
  type Npc,
  type NpcField,
  type PeopleOption,
  type Tavern,
  type TavernField,
} from '../api/namegen'

const HISTORY_SIZE = 6

const GENDERS: { key: GenderChoice; label: string }[] = [
  { key: 'm', label: 'Мужские' },
  { key: 'f', label: 'Женские' },
  { key: 'any', label: 'Любые' },
]

/** Готовые наборы со своей страницей: не из каталога */
const PRESETS: { id: string; title: string; description: string; icon: ReactNode }[] = [
  { id: 'npc', title: 'НИП целиком', description: 'Имя, занятие, внешность, черта, манера, желание, тайна и голос — каждую строку можно перебросить.', icon: <UserRound aria-hidden="true" /> },
  { id: 'tavern', title: 'Таверна целиком', description: 'Название, хозяин, особенность, меню с ценами и слух, который там ходит.', icon: <Beer aria-hidden="true" /> },
]

/* ---------- избранное и недавние ---------- */

const FAV_KEY = 'vantage.generators.favs'
const RECENT_KEY = 'vantage.generators.recent'

function readIds(key: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
function writeIds(key: string, ids: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ids))
  } catch {
    // без хранилища — просто не запомним
  }
}

function useFavorites() {
  const [favs, setFavs] = useState<string[]>(() => readIds(FAV_KEY))
  const toggle = (id: string) =>
    setFavs((list) => {
      const next = list.includes(id) ? list.filter((x) => x !== id) : [id, ...list]
      writeIds(FAV_KEY, next)
      return next
    })
  return { favs, toggle, isFav: (id: string) => favs.includes(id) }
}

const rememberRecent = (id: string) => writeIds(RECENT_KEY, [id, ...readIds(RECENT_KEY).filter((x) => x !== id)].slice(0, 8))

/* ---------- загрузка ---------- */

type Load<T> = { state: 'loading' } | { state: 'error'; retry: () => void } | { state: 'ok'; data: T }

function useCatalog(): Load<NamegenCatalog> {
  const [tick, setTick] = useState(0)
  const [load, setLoad] = useState<Load<NamegenCatalog>>({ state: 'loading' })
  useEffect(() => {
    let alive = true
    getNamegenCatalog().then(
      (data) => alive && setLoad({ state: 'ok', data }),
      () => alive && setLoad({ state: 'error', retry: () => (setLoad({ state: 'loading' }), setTick((t) => t + 1)) }),
    )
    return () => {
      alive = false
    }
  }, [tick])
  return load
}

function Pending({ text = 'Загружаем…' }: { text?: string }) {
  return (
    <div className="it-empty vt-panel gen-pending" role="status">
      <Corners size={16} gold />
      <Loader2 className="gen-spin" aria-hidden="true" />
      <p>{text}</p>
    </div>
  )
}

function Failed({ retry, text = 'Не удалось связаться с сервером.' }: { retry: () => void; text?: string }) {
  return (
    <div className="it-empty vt-panel" role="alert">
      <Corners size={16} gold />
      <p>{text}</p>
      <button type="button" className="it-btn" onClick={retry}>
        <RotateCcw aria-hidden="true" /> Повторить
      </button>
    </div>
  )
}

/** Последний запрос побеждает: ответы на устаревшие запросы отбрасываются */
function useLatest() {
  const n = useRef(0)
  return () => {
    const my = ++n.current
    return () => my === n.current
  }
}

/* ---------- страница ---------- */

export default function GeneratorsPage() {
  const { genId } = useParams()
  const fav = useFavorites()
  const catalog = useCatalog()

  useEffect(() => {
    if (genId) rememberRecent(genId)
    window.scrollTo({ top: 0 })
  }, [genId])

  const isPreset = genId === 'npc' || genId === 'tavern'
  const def = catalog.state === 'ok' && genId ? catalog.data.generators.find((g) => g.id === genId) : undefined

  return (
    <section className="it-page gen-page">
      {isPreset ? (
        <>
          <ViewHead title={genId === 'npc' ? 'НИП целиком' : 'Таверна целиком'} kicker="Готовый набор" id={genId} fav={fav} />
          {genId === 'npc' ? <NpcGen peoples={catalog.state === 'ok' ? catalog.data.peoples : []} /> : <TavernGen />}
        </>
      ) : catalog.state === 'loading' ? (
        <Pending text="Загружаем генераторы…" />
      ) : catalog.state === 'error' ? (
        <Failed retry={catalog.retry} text="Не удалось загрузить генераторы." />
      ) : !genId ? (
        <Hub fav={fav} catalog={catalog.data} />
      ) : def ? (
        <GeneratorView def={def} fav={fav} catalog={catalog.data} />
      ) : (
        <div className="it-empty vt-panel">
          <Corners size={16} gold />
          <p>Такого генератора нет.</p>
          <Link to="/tools/generators" className="it-btn">
            <ArrowLeft aria-hidden="true" /> Все генераторы
          </Link>
        </div>
      )}
    </section>
  )
}

type Fav = ReturnType<typeof useFavorites>

function ViewHead({ title, kicker, id, fav, description }: { title: string; kicker: string; id: string; fav: Fav; description?: string }) {
  const on = fav.isFav(id)
  return (
    <header className="gen-view-head">
      <Link to="/tools/generators" className="gen-back">
        <ArrowLeft aria-hidden="true" /> Все генераторы
      </Link>
      <p className="gen-kicker">{kicker}</p>
      <div className="gen-view-title">
        <h1 className="section-title gold-text">{title}</h1>
        <button type="button" className={`it-icon-btn gen-fav${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => fav.toggle(id)} title={on ? 'Убрать из избранного' : 'В избранное'} aria-label={on ? 'Убрать из избранного' : 'В избранное'}>
          <Star aria-hidden="true" />
        </button>
      </div>
      {description && <p className="it-sub gen-view-desc">{description}</p>}
    </header>
  )
}

/* ---------- каталог ---------- */

/** Поиск на сервере с задержкой ввода; пустой запрос — все генераторы */
function useSearch(query: string): { ids: Set<string> | null; busy: boolean } {
  const [ids, setIds] = useState<Set<string> | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setIds(null)
      setBusy(false)
      return
    }
    setBusy(true)
    const ctl = new AbortController()
    const t = window.setTimeout(() => {
      searchGenerators(q, ctl.signal).then(
        (found) => {
          setIds(new Set(found))
          setBusy(false)
        },
        () => !ctl.signal.aborted && setBusy(false),
      )
    }, 220)
    return () => {
      window.clearTimeout(t)
      ctl.abort()
    }
  }, [query])
  return { ids, busy }
}

function Hub({ fav, catalog }: { fav: Fav; catalog: NamegenCatalog }) {
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState<string>('all')
  const recent = useMemo(() => readIds(RECENT_KEY), [])
  const { ids: found, busy } = useSearch(query)
  const CATEGORIES = catalog.categories
  const total = catalog.generators.length

  const list = useMemo(() => {
    const all = found ? catalog.generators.filter((g) => found.has(g.id)) : catalog.generators
    if (cat === 'favs') return all.filter((g) => fav.favs.includes(g.id))
    return cat === 'all' ? all : all.filter((g) => g.category === cat)
  }, [found, cat, fav.favs, catalog.generators])

  // группировка: категория → подгруппа
  const groups = useMemo(() => {
    const out: { key: string; title: string; items: GeneratorMeta[] }[] = []
    for (const c of CATEGORIES) {
      const inCat = list.filter((g) => g.category === c.id)
      if (!inCat.length) continue
      const sub = new Map<string, GeneratorMeta[]>()
      for (const g of inCat) {
        const k = g.group
        sub.set(k, [...(sub.get(k) ?? []), g])
      }
      for (const [k, items] of sub) out.push({ key: `${c.id}:${k}`, title: k ? (cat === c.id ? k : `${c.label} · ${k}`) : c.label, items })
    }
    return out
  }, [list, cat, CATEGORIES])

  const recentDefs = recent
    .map((id) => catalog.generators.find((g) => g.id === id) ?? PRESETS.find((p) => p.id === id))
    .filter(Boolean) as (GeneratorMeta | (typeof PRESETS)[number])[]

  return (
    <>
      <header className="it-head">
        <h1 className="section-title gold-text">Генераторы</h1>
        <p className="it-sub">
          {total.toLocaleString('ru-RU')} генераторов имён и названий: народы, существа, мифы, места, предметы, магия и всё
          остальное, что нужно мастеру посреди партии
        </p>
      </header>

      <div className="gen-hub">
        <aside className="gen-side vt-panel" aria-label="Категории">
          <Corners size={14} gold />
          <label className="gen-search">
            <Search aria-hidden="true" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Поиск генератора" type="search" />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Очистить поиск">
                <X aria-hidden="true" />
              </button>
            )}
          </label>
          <nav className="gen-cats">
            <CatButton on={cat === 'all'} onClick={() => setCat('all')} label="Все" count={total} />
            <CatButton on={cat === 'favs'} onClick={() => setCat('favs')} label="Избранное" count={fav.favs.length} icon={<Star aria-hidden="true" />} />
            <span className="gen-cats-sep" aria-hidden="true" />
            {CATEGORIES.filter((c) => c.count).map((c) => (
              <CatButton key={c.id} on={cat === c.id} onClick={() => setCat(c.id)} label={c.label} count={c.count} title={c.hint} />
            ))}
          </nav>
        </aside>

        <div className="gen-main">
          {!query && cat === 'all' && (
            <>
              {recentDefs.length > 0 && (
                <section className="gen-shelf">
                  <h2 className="gen-shelf-title">
                    <History aria-hidden="true" /> Недавние
                  </h2>
                  <div className="gen-recent">
                    {recentDefs.map((d) => (
                      <Link key={d.id} to={`/tools/generators/${d.id}`} className="gen-chip">
                        {d.title}
                      </Link>
                    ))}
                  </div>
                </section>
              )}
              <section className="gen-shelf">
                <h2 className="gen-shelf-title">
                  <Sparkles aria-hidden="true" /> Готовые наборы
                </h2>
                <div className="gen-grid">
                  {PRESETS.map((p) => (
                    <GenCard key={p.id} id={p.id} title={p.title} description={p.description} icon={p.icon} fav={fav} />
                  ))}
                </div>
              </section>
            </>
          )}

          {busy && !found ? (
            <Pending text="Ищем…" />
          ) : groups.length ? (
            groups.map((g) => (
              <section key={g.key} className="gen-shelf">
                <h2 className="gen-shelf-title">
                  {g.title} <small>{g.items.length}</small>
                </h2>
                <div className="gen-grid">
                  {g.items.map((d) => (
                    <GenCard key={d.id} id={d.id} title={d.title} description={d.description} fav={fav} />
                  ))}
                </div>
              </section>
            ))
          ) : (
            <div className="it-empty vt-panel">
              <Corners size={16} gold />
              <Search aria-hidden="true" />
              <p>{cat === 'favs' && !query ? 'В избранном пока пусто — отмечайте генераторы звёздочкой.' : 'Ничего не нашлось. Попробуйте другое слово.'}</p>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

function CatButton({ on, onClick, label, count, icon, title }: { on: boolean; onClick: () => void; label: string; count: number; icon?: ReactNode; title?: string }) {
  return (
    <button type="button" className={`gen-cat${on ? ' is-on' : ''}`} onClick={onClick} aria-pressed={on} title={title}>
      {icon}
      <span>{label}</span>
      <small>{count}</small>
    </button>
  )
}

function GenCard({ id, title, description, icon, fav }: { id: string; title: string; description: string; icon?: ReactNode; fav: Fav }) {
  const on = fav.isFav(id)
  return (
    <article className="gen-tile">
      <Link to={`/tools/generators/${id}`} className="gen-tile-link">
        <b>
          {icon}
          {title}
        </b>
        <span>{description}</span>
      </Link>
      <button type="button" className={`gen-tile-fav${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => fav.toggle(id)} title={on ? 'Убрать из избранного' : 'В избранное'} aria-label={on ? `Убрать «${title}» из избранного` : `«${title}» в избранное`}>
        <Star aria-hidden="true" />
      </button>
    </article>
  )
}

/* ---------- один генератор ---------- */

const COUNTS_CHOICE = [
  { key: '10', label: '10' },
  { key: '20', label: '20' },
  { key: '50', label: '50' },
] as const

interface Batch {
  items: Generated[]
}

function GeneratorView({ def, fav, catalog }: { def: GeneratorMeta; fav: Fav; catalog: NamegenCatalog }) {
  const gendered = def.gendered
  const [gender, setGender] = useState<GenderChoice>('any')
  const [family, setFamily] = useState(true)
  const [count, setCount] = useState<'10' | '20' | '50'>('20')
  const [batch, setBatch] = useState<Batch | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [history, setHistory] = useState<Batch[]>([])
  const { copied, copy } = useCopy()
  const navigate = useNavigate()
  const latest = useLatest()

  const run = (g = gender, f = family, c = count, keep: Batch | null = batch) => {
    const isLatest = latest()
    setBusy(true)
    setFailed(false)
    generateNames(def.id, { count: Number(c), gender: g, family: f }).then(
      (items) => {
        if (!isLatest()) return
        if (keep) setHistory((h) => pushHistory(h, keep))
        setBatch({ items })
        setBusy(false)
      },
      () => {
        if (!isLatest()) return
        setFailed(true)
        setBusy(false)
      },
    )
  }

  // другой генератор — новый список с нуля
  useEffect(() => {
    setBatch(null)
    setHistory([])
    run(gender, family, count, null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def.id])

  const roll = (g = gender, f = family, c = count) => run(g, f, c)

  const similar = catalog.generators.filter((g) => g.id !== def.id && g.category === def.category && g.group === def.group).slice(0, 12)
  const items = batch?.items ?? []
  const long = items.some((x) => x.text.length > 34)
  const categoryLabel = catalog.categories.find((c) => c.id === def.category)?.label ?? def.category

  return (
    <>
      <ViewHead title={def.title} kicker={`${categoryLabel}${def.group ? ` · ${def.group}` : ''}`} id={def.id} fav={fav} description={def.description} />

      <div className="gen-card vt-panel">
        <Corners size={16} gold />
        <div className="gen-opts-row">
          {gendered && (
            <Seg
              value={gender}
              options={GENDERS}
              label="Пол"
              onChange={(g) => {
                setGender(g)
                roll(g)
              }}
            />
          )}
          {def.family_label && (
            <label className="gen-check">
              <input
                type="checkbox"
                checked={family}
                onChange={(e) => {
                  setFamily(e.target.checked)
                  roll(gender, e.target.checked)
                }}
              />
              {def.family_label}
            </label>
          )}
          <span className="gen-opts-gap" />
          <Seg
            value={count}
            options={[...COUNTS_CHOICE]}
            label="Сколько"
            onChange={(c) => {
              setCount(c)
              roll(gender, family, c)
            }}
          />
        </div>

        {failed && !batch ? (
          <Failed retry={() => roll()} />
        ) : !batch ? (
          <Pending text="Придумываем…" />
        ) : (
        <ul className={`gen-names${long ? ' is-long' : ''}${busy ? ' is-busy' : ''}`} aria-busy={busy}>
          {items.map((n, i) => (
            <li key={`${n.text}-${i}`}>
              <button type="button" className="gen-name" onClick={() => copy(n.text, `Скопировано: ${n.text}`)} title="Скопировать">
                <span className="gen-name-given">{n.text}</span>
                {n.sex && (
                  <span className="gen-name-sex" aria-label={n.sex === 'm' ? 'мужское' : 'женское'}>
                    {n.sex === 'm' ? '♂' : '♀'}
                  </span>
                )}
                <Copy className="gen-name-copy" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        )}

        <div className="gen-actions">
          <button type="button" className="it-btn is-main" onClick={() => roll()} disabled={busy}>
            {busy ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Ещё
          </button>
          <button type="button" className="it-btn" disabled={!items.length} onClick={() => copy(items.map((n) => n.text).join('\n'), 'Все скопированы')}>
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать все
          </button>
        </div>
        <CopiedNote text={failed && batch ? 'Не удалось связаться с сервером — попробуйте ещё раз' : copied} />
        <p className="it-note">Нажмите на результат, чтобы скопировать его.</p>

        <HistoryList
          items={history}
          label={(b) => `${b.items
            .slice(0, 3)
            .map((n) => n.text)
            .join(', ')}…`}
          onPick={(b) => {
            setHistory((h) => (batch ? pushHistory(h.filter((x) => x !== b), batch) : h.filter((x) => x !== b)))
            setBatch(b)
          }}
        />
      </div>

      {similar.length > 0 && (
        <section className="gen-shelf gen-similar">
          <h2 className="gen-shelf-title">Похожие генераторы</h2>
          <div className="gen-recent">
            {similar.map((g) => (
              <button key={g.id} type="button" className="gen-chip" onClick={() => navigate(`/tools/generators/${g.id}`)}>
                {g.title} <ChevronRight aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  )
}

/* ---------- общее ---------- */

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // старые браузеры / http: через временное поле
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

/** Копирование с коротким «Скопировано» */
function useCopy() {
  const [copied, setCopied] = useState<string | null>(null)
  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(null), 1500)
    return () => window.clearTimeout(t)
  }, [copied])
  const copy = (text: string, label = 'Скопировано') => {
    void writeClipboard(text).then((ok) => setCopied(ok ? label : 'Не удалось скопировать'))
  }
  return { copied, copy }
}

function pushHistory<T>(list: T[], item: T): T[] {
  return [item, ...list].slice(0, HISTORY_SIZE)
}

function CopiedNote({ text }: { text: string | null }) {
  return (
    <p className="gen-status" role="status" aria-live="polite">
      {text && <span className="it-added">{text}</span>}
    </p>
  )
}

function HistoryList<T>({ items, label, onPick }: { items: T[]; label: (x: T) => string; onPick: (x: T) => void }) {
  if (!items.length) return null
  return (
    <div className="gen-history">
      <h3 className="gen-history-title">
        <History aria-hidden="true" /> Недавние
      </h3>
      <ul>
        {items.map((x, i) => (
          <li key={i}>
            <button type="button" className="gen-history-item" onClick={() => onPick(x)} title="Вернуть этот результат">
              {label(x)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { key: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <span className="it-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.key} type="button" role="radio" aria-checked={value === o.key} className={value === o.key ? 'is-on' : ''} onClick={() => onChange(o.key)}>
          {o.label}
        </button>
      ))}
    </span>
  )
}

function PeopleChips({ value, onChange, peoples }: { value: string; onChange: (p: string) => void; peoples: PeopleOption[] }) {
  const keys: PeopleOption[] = [{ key: 'any', label: 'Любой' }, ...peoples]
  return (
    <div className="gen-chips" role="radiogroup" aria-label="Народ">
      {keys.map((k) => (
        <button key={k.key} type="button" role="radio" aria-checked={value === k.key} className={`gen-chip${value === k.key ? ' is-on' : ''}`} onClick={() => onChange(k.key)}>
          {k.label}
        </button>
      ))}
    </div>
  )
}

function RerollBtn({ onClick, what, busy }: { onClick: () => void; what: string; busy?: boolean }) {
  return (
    <button type="button" className="it-icon-btn gen-reroll" onClick={onClick} disabled={busy} title={`Перебросить: ${what}`} aria-label={`Перебросить: ${what}`}>
      {busy ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />}
    </button>
  )
}

/* ---------- НИП ---------- */

const NPC_FIELDS: { key: NpcField; label: string }[] = [
  { key: 'name', label: 'Имя' },
  { key: 'people', label: 'Народ' },
  { key: 'occupation', label: 'Занятие' },
  { key: 'appearance', label: 'Внешность' },
  { key: 'trait', label: 'Характер' },
  { key: 'mannerism', label: 'Манера' },
  { key: 'want', label: 'Хочет' },
  { key: 'secret', label: 'Тайна' },
  { key: 'voice', label: 'Голос и речь' },
]

function npcFieldText(npc: Npc, field: NpcField): string {
  if (field === 'people') return `${npc.people_label}, ${npc.sex === 'm' ? 'мужчина' : 'женщина'}`
  return npc[field]
}

const npcToText = (npc: Npc) => NPC_FIELDS.map((f) => `${f.label}: ${npcFieldText(npc, f.key)}`).join('\n')

/**
 * Набор с сервера: первый бросок, «Ещё», переброс одного поля и история.
 * Пока идёт запрос, кнопки не дают отправить второй.
 */
function usePreset<T, F>(make: () => Promise<T>, reroll: (cur: T, f: F) => Promise<T>) {
  const [cur, setCur] = useState<T | null>(null)
  const [busy, setBusy] = useState<F | 'all' | null>('all')
  const [failed, setFailed] = useState(false)
  const [history, setHistory] = useState<T[]>([])
  const latest = useLatest()
  const curRef = useRef<T | null>(null)
  curRef.current = cur

  const go = (p: Promise<T>, what: F | 'all', remember: boolean) => {
    const isLatest = latest()
    setBusy(what)
    setFailed(false)
    p.then(
      (next) => {
        if (!isLatest()) return
        const old = curRef.current
        if (remember && old) setHistory((h) => pushHistory(h, old))
        setCur(next)
        setBusy(null)
      },
      () => {
        if (!isLatest()) return
        setFailed(true)
        setBusy(null)
      },
    )
  }
  const roll = (fn = make) => go(fn(), 'all', true)
  const rerollField = (f: F) => cur && go(reroll(cur, f), f, false)
  const pickHistory = (x: T) => {
    setHistory((h) => (cur ? pushHistory(h.filter((y) => y !== x), cur) : h.filter((y) => y !== x)))
    setCur(x)
  }
  return { cur, busy, failed, history, roll, rerollField, pickHistory }
}

function NpcGen({ peoples }: { peoples: PeopleOption[] }) {
  const [people, setPeople] = useState('any')
  const [gender, setGender] = useState<GenderChoice>('any')
  const p = usePreset<Npc, NpcField>(() => generateNpc(people, gender), rerollNpc)
  const { copied, copy } = useCopy()

  useEffect(() => {
    p.roll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const npc = p.cur
  return (
    <div className="gen-card vt-panel">
      <Corners size={16} gold />
      <div className="gen-opts">
        <PeopleChips
          peoples={peoples}
          value={people}
          onChange={(v) => {
            setPeople(v)
            p.roll(() => generateNpc(v, gender))
          }}
        />
        <div className="gen-opts-row">
          <Seg
            value={gender}
            options={GENDERS}
            label="Пол"
            onChange={(g) => {
              setGender(g)
              p.roll(() => generateNpc(people, g))
            }}
          />
        </div>
      </div>

      {!npc ? (
        p.failed ? <Failed retry={() => p.roll()} /> : <Pending text="Придумываем…" />
      ) : (
        <dl className={`gen-sheet${p.busy === 'all' ? ' is-busy' : ''}`} aria-busy={!!p.busy}>
          {NPC_FIELDS.map((f) => (
            <div key={f.key} className={`gen-line${f.key === 'name' ? ' is-title' : ''}`}>
              <dt>{f.label}</dt>
              <dd>{npcFieldText(npc, f.key)}</dd>
              <RerollBtn what={f.label.toLowerCase()} busy={p.busy === f.key} onClick={() => p.rerollField(f.key)} />
            </div>
          ))}
        </dl>
      )}

      <div className="gen-actions">
        <button type="button" className="it-btn is-main" onClick={() => p.roll()} disabled={!!p.busy}>
          {p.busy === 'all' ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Ещё
        </button>
        <button type="button" className="it-btn" disabled={!npc} onClick={() => npc && copy(npcToText(npc))}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать
        </button>
      </div>
      <CopiedNote text={p.failed && npc ? 'Не удалось связаться с сервером — попробуйте ещё раз' : copied} />

      <HistoryList items={p.history} label={(n) => `${n.name} — ${n.occupation}`} onPick={p.pickHistory} />
    </div>
  )
}

/* ---------- таверна ---------- */

const ownerText = (o: Tavern['owner']) => `${o.sex === 'm' ? 'Хозяин' : 'Хозяйка'}: ${o.name} (${o.people_label.toLowerCase()})`

const tavernToText = (t: Tavern) =>
  [`Таверна ${t.name}`, ownerText(t.owner), `Особенность: ${t.feature}`, 'Меню:', ...t.menu.map((m) => `  ${m.name} — ${m.price}`), `Слух: ${t.rumor}`].join('\n')

function TavernGen() {
  const p = usePreset<Tavern, TavernField>(generateTavern, rerollTavern)
  const { copied, copy } = useCopy()

  useEffect(() => {
    p.roll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const tavern = p.cur
  if (!tavern) {
    return (
      <div className="gen-card vt-panel">
        <Corners size={16} gold />
        {p.failed ? <Failed retry={() => p.roll()} /> : <Pending text="Придумываем…" />}
      </div>
    )
  }
  const rb = (f: TavernField, what: string) => <RerollBtn what={what} busy={p.busy === f} onClick={() => p.rerollField(f)} />

  return (
    <div className={`gen-card vt-panel${p.busy === 'all' ? ' is-busy' : ''}`} aria-busy={!!p.busy}>
      <Corners size={16} gold />
      <div className="gen-tavern-head">
        <h2 className="gen-tavern-name">{tavern.name}</h2>
        {rb('name', 'название')}
      </div>

      <dl className="gen-sheet">
        <div className="gen-line">
          <dt>{tavern.owner.sex === 'm' ? 'Хозяин' : 'Хозяйка'}</dt>
          <dd>
            {tavern.owner.name} <span className="gen-muted">({tavern.owner.people_label.toLowerCase()})</span>
          </dd>
          {rb('owner', 'владельца')}
        </div>
        <div className="gen-line">
          <dt>Особенность</dt>
          <dd>{tavern.feature}</dd>
          {rb('feature', 'особенность')}
        </div>
        <div className="gen-line">
          <dt>Меню</dt>
          <dd>
            <ul className="gen-menu">
              {tavern.menu.map((m) => (
                <li key={m.name}>
                  <span>{m.name}</span>
                  <span className="gen-menu-dots" aria-hidden="true" />
                  <b>{m.price}</b>
                </li>
              ))}
            </ul>
          </dd>
          {rb('menu', 'меню')}
        </div>
        <div className="gen-line">
          <dt>Слух</dt>
          <dd className="gen-rumor">{tavern.rumor}</dd>
          {rb('rumor', 'слух')}
        </div>
      </dl>

      <div className="gen-actions">
        <button type="button" className="it-btn is-main" onClick={() => p.roll()} disabled={!!p.busy}>
          {p.busy === 'all' ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Ещё
        </button>
        <button type="button" className="it-btn" onClick={() => copy(tavernToText(tavern))}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать
        </button>
      </div>
      <CopiedNote text={p.failed ? 'Не удалось связаться с сервером — попробуйте ещё раз' : copied} />
      <p className="it-note">Цены: зм — золотые, см — серебряные, мм — медные монеты.</p>

      <HistoryList items={p.history} label={(t) => t.name} onPick={p.pickHistory} />
    </div>
  )
}
