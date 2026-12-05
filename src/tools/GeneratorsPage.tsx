/**
 * Генераторы для мастера: каталог из сотен генераторов (src/tools/namegen) — имена народов,
 * существ, мест, предметов и всего прочего; плюс готовые наборы «НИП» и «Таверна».
 * Избранное и недавние — в localStorage.
 */
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Beer, Check, ChevronRight, Copy, Dices, History, Search, Sparkles, Star, UserRound, X } from 'lucide-react'
import { Corners } from '../ornaments'
import {
  NPC_FIELDS,
  PEOPLE_KEYS,
  generateNpc,
  generateTavern,
  npcFieldText,
  npcToText,
  peopleLabel,
  rerollNpcField,
  rerollTavernField,
  tavernToText,
  type GenderChoice,
  type Npc,
  type NpcField,
  type People,
  type Tavern,
  type TavernField,
} from './generators'
import {
  ALL_GENERATORS,
  CATEGORIES,
  GENERATOR_BY_ID,
  categoryLabel,
  generate,
  isGendered,
  searchGenerators,
  type CategoryId,
  type GeneratorDef,
  type Generated,
} from './namegen'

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

/* ---------- страница ---------- */

export default function GeneratorsPage() {
  const { genId } = useParams()
  const fav = useFavorites()
  const def = genId ? GENERATOR_BY_ID.get(genId) : undefined

  useEffect(() => {
    if (genId) rememberRecent(genId)
    window.scrollTo({ top: 0 })
  }, [genId])

  return (
    <section className="it-page gen-page">
      {!genId ? (
        <Hub fav={fav} />
      ) : genId === 'npc' || genId === 'tavern' ? (
        <>
          <ViewHead title={genId === 'npc' ? 'НИП целиком' : 'Таверна целиком'} kicker="Готовый набор" id={genId} fav={fav} />
          {genId === 'npc' ? <NpcGen /> : <TavernGen />}
        </>
      ) : def ? (
        <GeneratorView def={def} fav={fav} />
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

/** Сколько генераторов в категории — для подписи */
const COUNTS = new Map<CategoryId, number>(CATEGORIES.map((c) => [c.id, ALL_GENERATORS.filter((g) => g.category === c.id).length]))

function Hub({ fav }: { fav: Fav }) {
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState<CategoryId | 'all' | 'favs'>('all')
  const recent = useMemo(() => readIds(RECENT_KEY), [])

  const list = useMemo(() => {
    const found = searchGenerators(query)
    if (cat === 'favs') return found.filter((g) => fav.favs.includes(g.id))
    return cat === 'all' ? found : found.filter((g) => g.category === cat)
  }, [query, cat, fav.favs])

  // группировка: категория → подгруппа
  const groups = useMemo(() => {
    const out: { key: string; title: string; items: GeneratorDef[] }[] = []
    for (const c of CATEGORIES) {
      const inCat = list.filter((g) => g.category === c.id)
      if (!inCat.length) continue
      const sub = new Map<string, GeneratorDef[]>()
      for (const g of inCat) {
        const k = g.group ?? ''
        sub.set(k, [...(sub.get(k) ?? []), g])
      }
      for (const [k, items] of sub) out.push({ key: `${c.id}:${k}`, title: k ? (cat === c.id ? k : `${c.label} · ${k}`) : c.label, items })
    }
    return out
  }, [list, cat])

  const recentDefs = recent.map((id) => GENERATOR_BY_ID.get(id) ?? PRESETS.find((p) => p.id === id)).filter(Boolean) as (GeneratorDef | (typeof PRESETS)[number])[]

  return (
    <>
      <header className="it-head">
        <h1 className="section-title gold-text">Генераторы</h1>
        <p className="it-sub">
          {ALL_GENERATORS.length.toLocaleString('ru-RU')} генераторов имён и названий: народы, существа, мифы, места, предметы, магия и всё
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
            <CatButton on={cat === 'all'} onClick={() => setCat('all')} label="Все" count={ALL_GENERATORS.length} />
            <CatButton on={cat === 'favs'} onClick={() => setCat('favs')} label="Избранное" count={fav.favs.length} icon={<Star aria-hidden="true" />} />
            <span className="gen-cats-sep" aria-hidden="true" />
            {CATEGORIES.filter((c) => COUNTS.get(c.id)).map((c) => (
              <CatButton key={c.id} on={cat === c.id} onClick={() => setCat(c.id)} label={c.label} count={COUNTS.get(c.id) ?? 0} title={c.hint} />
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

          {groups.length ? (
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

function GeneratorView({ def, fav }: { def: GeneratorDef; fav: Fav }) {
  const gendered = isGendered(def)
  const [gender, setGender] = useState<GenderChoice>('any')
  const [family, setFamily] = useState(true)
  const [count, setCount] = useState<'10' | '20' | '50'>('20')
  const run = (g = gender, f = family, c = count): Batch => ({ items: generate(def, { count: Number(c), gender: g, family: f }) })
  const [batch, setBatch] = useState<Batch>(() => run())
  const [history, setHistory] = useState<Batch[]>([])
  const { copied, copy } = useCopy()
  const navigate = useNavigate()

  // другой генератор — новый список с нуля
  useEffect(() => {
    setBatch(run())
    setHistory([])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def.id])

  const roll = (g = gender, f = family, c = count) => {
    setHistory((h) => pushHistory(h, batch))
    setBatch(run(g, f, c))
  }

  const similar = ALL_GENERATORS.filter((g) => g.id !== def.id && g.category === def.category && (g.group ?? '') === (def.group ?? '')).slice(0, 12)
  const long = batch.items.some((x) => x.text.length > 34)

  return (
    <>
      <ViewHead title={def.title} kicker={`${categoryLabel(def.category)}${def.group ? ` · ${def.group}` : ''}`} id={def.id} fav={fav} description={def.description} />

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
          {def.family && (
            <label className="gen-check">
              <input
                type="checkbox"
                checked={family}
                onChange={(e) => {
                  setFamily(e.target.checked)
                  roll(gender, e.target.checked)
                }}
              />
              {def.family.label}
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

        <ul className={`gen-names${long ? ' is-long' : ''}`}>
          {batch.items.map((n, i) => (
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

        <div className="gen-actions">
          <button type="button" className="it-btn is-main" onClick={() => roll()}>
            <Dices aria-hidden="true" /> Ещё
          </button>
          <button type="button" className="it-btn" onClick={() => copy(batch.items.map((n) => n.text).join('\n'), 'Все скопированы')}>
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать все
          </button>
        </div>
        <CopiedNote text={copied} />
        <p className="it-note">Нажмите на результат, чтобы скопировать его.</p>

        <HistoryList
          items={history}
          label={(b) => `${b.items
            .slice(0, 3)
            .map((n) => n.text)
            .join(', ')}…`}
          onPick={(b) => {
            setHistory((h) => pushHistory(h.filter((x) => x !== b), batch))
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

function PeopleChips({ value, onChange, withAny }: { value: People | 'any'; onChange: (p: People | 'any') => void; withAny?: boolean }) {
  const keys: (People | 'any')[] = withAny ? ['any', ...PEOPLE_KEYS] : PEOPLE_KEYS
  return (
    <div className="gen-chips" role="radiogroup" aria-label="Народ">
      {keys.map((k) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} className={`gen-chip${value === k ? ' is-on' : ''}`} onClick={() => onChange(k)}>
          {k === 'any' ? 'Любой' : peopleLabel(k)}
        </button>
      ))}
    </div>
  )
}

function RerollBtn({ onClick, what }: { onClick: () => void; what: string }) {
  return (
    <button type="button" className="it-icon-btn gen-reroll" onClick={onClick} title={`Перебросить: ${what}`} aria-label={`Перебросить: ${what}`}>
      <Dices aria-hidden="true" />
    </button>
  )
}

/* ---------- НИП ---------- */

function NpcGen() {
  const [people, setPeople] = useState<People | 'any'>('any')
  const [gender, setGender] = useState<GenderChoice>('any')
  const [npc, setNpc] = useState<Npc>(() => generateNpc())
  const [history, setHistory] = useState<Npc[]>([])
  const { copied, copy } = useCopy()

  const roll = (p = people, g = gender) => {
    setHistory((h) => pushHistory(h, npc))
    setNpc(generateNpc({ people: p, gender: g }))
  }
  const reroll = (f: NpcField) => setNpc((n) => rerollNpcField(n, f))

  return (
    <div className="gen-card vt-panel">
      <Corners size={16} gold />
      <div className="gen-opts">
        <PeopleChips
          withAny
          value={people}
          onChange={(p) => {
            setPeople(p)
            roll(p)
          }}
        />
        <div className="gen-opts-row">
          <Seg
            value={gender}
            options={GENDERS}
            label="Пол"
            onChange={(g) => {
              setGender(g)
              roll(people, g)
            }}
          />
        </div>
      </div>

      <dl className="gen-sheet">
        {NPC_FIELDS.map((f) => (
          <div key={f.key} className={`gen-line${f.key === 'name' ? ' is-title' : ''}`}>
            <dt>{f.label}</dt>
            <dd>{npcFieldText(npc, f.key)}</dd>
            <RerollBtn what={f.label.toLowerCase()} onClick={() => reroll(f.key)} />
          </div>
        ))}
      </dl>

      <div className="gen-actions">
        <button type="button" className="it-btn is-main" onClick={() => roll()}>
          <Dices aria-hidden="true" /> Ещё
        </button>
        <button type="button" className="it-btn" onClick={() => copy(npcToText(npc))}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать
        </button>
      </div>
      <CopiedNote text={copied} />

      <HistoryList
        items={history}
        label={(n) => `${n.name} — ${n.occupation}`}
        onPick={(n) => {
          setHistory((h) => pushHistory(h.filter((x) => x !== n), npc))
          setNpc(n)
        }}
      />
    </div>
  )
}

/* ---------- таверна ---------- */

function TavernGen() {
  const [tavern, setTavern] = useState<Tavern>(() => generateTavern())
  const [history, setHistory] = useState<Tavern[]>([])
  const { copied, copy } = useCopy()

  const roll = () => {
    setHistory((h) => pushHistory(h, tavern))
    setTavern(generateTavern())
  }
  const reroll = (f: TavernField) => setTavern((t) => rerollTavernField(t, f))

  return (
    <div className="gen-card vt-panel">
      <Corners size={16} gold />
      <div className="gen-tavern-head">
        <h2 className="gen-tavern-name">{tavern.name}</h2>
        <RerollBtn what="название" onClick={() => reroll('name')} />
      </div>

      <dl className="gen-sheet">
        <div className="gen-line">
          <dt>{tavern.owner.sex === 'm' ? 'Хозяин' : 'Хозяйка'}</dt>
          <dd>
            {tavern.owner.name} <span className="gen-muted">({peopleLabel(tavern.owner.people).toLowerCase()})</span>
          </dd>
          <RerollBtn what="владельца" onClick={() => reroll('owner')} />
        </div>
        <div className="gen-line">
          <dt>Особенность</dt>
          <dd>{tavern.feature}</dd>
          <RerollBtn what="особенность" onClick={() => reroll('feature')} />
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
          <RerollBtn what="меню" onClick={() => reroll('menu')} />
        </div>
        <div className="gen-line">
          <dt>Слух</dt>
          <dd className="gen-rumor">{tavern.rumor}</dd>
          <RerollBtn what="слух" onClick={() => reroll('rumor')} />
        </div>
      </dl>

      <div className="gen-actions">
        <button type="button" className="it-btn is-main" onClick={roll}>
          <Dices aria-hidden="true" /> Ещё
        </button>
        <button type="button" className="it-btn" onClick={() => copy(tavernToText(tavern))}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать
        </button>
      </div>
      <CopiedNote text={copied} />
      <p className="it-note">Цены: зм — золотые, см — серебряные, мм — медные монеты.</p>

      <HistoryList
        items={history}
        label={(t) => t.name}
        onPick={(t) => {
          setHistory((h) => pushHistory(h.filter((x) => x !== t), tavern))
          setTavern(t)
        }}
      />
    </div>
  )
}
