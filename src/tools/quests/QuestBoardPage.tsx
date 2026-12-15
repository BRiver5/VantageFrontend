/**
 * Доска заданий (/tools/quests): объявления для партии нужного уровня. Щелчок по объявлению
 * раскрывает квест целиком (/tools/quests/:trope-:seed): люди, места, бои, награда и хронология
 * с развилками. Всё собирает сервер по зерну — ссылка открывает тот же квест.
 */
import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, BookmarkPlus, Check, Dices, Link2, Loader2, Minus, Plus, Printer, Swords, UserRound } from 'lucide-react'
import { formatCR, getOne, type Creature } from '../../api'
import { request } from '../../api/http'
import { getQuest, getQuestBoard, type Quest, type QuestBoard, type QuestFight, type QuestNotice, type QuestPerson, type QuestPlace } from '../../api/quests'
import { EDITIONS, type Edition } from '../../editions/edition'
import { useGlobalEdition } from '../../editions/useEdition'
import { DIFFICULTY_RU, type Difficulty } from '../../rooms/gm/encounter'
import { DIFFICULTY_2024_RU, type Difficulty2024 } from '../encounterRules'
import { addToTracker, statblockHref } from '../trackerBridge'
import { useCopy } from '../generators/kit'
import { useAuth } from '../../auth/AuthContext'
import { createHomebrew } from '../../api/userContent'
import { KIND_LABEL, Timeline } from './Timeline'

const HUB = '/tools/quests'
const PARTY_KEY = 'vantage.quests.party'
const THEME_KEY = 'vantage.generators.theme'
const RANDOM = 'random'
const NONE = 'none'

type Theme = { id: string; label: string; description: string }

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n) || lo))

function readParty(): { level: number; size: number } {
  try {
    const raw = JSON.parse(localStorage.getItem(PARTY_KEY) ?? 'null') as { level?: number; size?: number } | null
    return { level: clamp(raw?.level ?? 3, 1, 20), size: clamp(raw?.size ?? 4, 1, 8) }
  } catch {
    return { level: 3, size: 4 }
  }
}

function readTheme(): string {
  try {
    return localStorage.getItem(THEME_KEY) || RANDOM
  } catch {
    return RANDOM
  }
}

function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // без хранилища — просто не запомним
  }
}

function useThemes(): Theme[] {
  const [themes, setThemes] = useState<Theme[]>([])
  useEffect(() => {
    request<{ themes: Theme[] }>('/quests/meta').then(
      (m) => setThemes(m.themes),
      () => setThemes([]),
    )
  }, [])
  return themes
}

/** Наклон листка — от зерна: на той же доске листки висят так же */
const tilt = (seed: number) => (((seed % 7) - 3) * 0.6).toFixed(2)

const vtName = (id: string) => `qb-note-${id.replace(/[^a-z0-9-]/gi, '')}`

/** Адрес квеста: его настройки и тема плюс зерно и тема доски — чтобы «Доска» вернула ту же доску */
function questQuery(n: { level: number; size: number; theme: string | null; edition: Edition }, board?: { seed: number; theme: string }): string {
  const p = new URLSearchParams({ l: String(n.level), n: String(n.size), t: n.theme ?? NONE, ed: n.edition })
  if (board) {
    p.set('s', String(board.seed))
    p.set('bt', board.theme)
  }
  return p.toString()
}

export default function QuestBoardPage() {
  const { questId } = useParams()
  return <section className="qb-page">{questId ? <QuestView questId={questId} /> : <BoardView />}</section>
}

/* ---------- доска ---------- */

function BoardView() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const themes = useThemes()
  const [globalEdition] = useGlobalEdition()
  const party = readParty()
  const level = clamp(Number(params.get('l') ?? party.level), 1, 20)
  const size = clamp(Number(params.get('n') ?? party.size), 1, 8)
  const theme = params.get('t') ?? readTheme()
  const edEdition = params.get('ed')
  const edition: Edition = edEdition === '2014' || edEdition === '2024' ? edEdition : globalEdition
  const seedRaw = params.get('s')
  const seed = seedRaw != null && /^\d+$/.test(seedRaw) ? Number(seedRaw) : undefined

  const [board, setBoard] = useState<QuestBoard | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    setBusy(true)
    setFailed(false)
    getQuestBoard({ level, size, theme, edition, seed }).then(
      (b) => {
        if (!live) return
        setBoard(b)
        setBusy(false)
        // зерно доски — в адрес: «назад» из квеста вернёт ту же доску
        if (seed == null) setParams((p) => ({ ...Object.fromEntries(p), s: String(b.seed) }), { replace: true })
      },
      () => {
        if (!live) return
        setFailed(true)
        setBusy(false)
      },
    )
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, size, theme, edition, seed])

  const change = (next: Partial<{ l: number; n: number; t: string; ed: Edition }>) => {
    const p: Record<string, string> = { l: String(level), n: String(size), t: theme, ed: edition }
    for (const [k, v] of Object.entries(next)) p[k] = String(v)
    remember(PARTY_KEY, JSON.stringify({ level: Number(p.l), size: Number(p.n) }))
    if (next.t) remember(THEME_KEY, next.t)
    setParams(p)
  }

  const open = (n: QuestNotice) => navigate(`${HUB}/${n.id}?${questQuery(n, board ? { seed: board.seed, theme } : undefined)}`, { viewTransition: true })

  return (
    <>
      <header className="qb-head">
        <h1 className="section-title gold-text">Доска заданий</h1>
      </header>
      <div className="qb-bar" role="toolbar" aria-label="Партия и тема">
        <Stepper label="Уровень" value={level} min={1} max={20} onChange={(v) => change({ l: v })} />
        <Stepper label="Героев" value={size} min={1} max={8} onChange={(v) => change({ n: v })} />
        <label className="qb-field">
          <span>Тема</span>
          <select value={theme} onChange={(e) => change({ t: e.target.value })}>
            <option value={RANDOM}>Случайная</option>
            <option value={NONE}>Без темы</option>
            {themes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <span className="it-seg" role="radiogroup" aria-label="Редакция правил">
          {EDITIONS.map((e) => (
            <button key={e} type="button" role="radio" aria-checked={edition === e} className={edition === e ? 'is-on' : ''} onClick={() => change({ ed: e })}>
              {e}
            </button>
          ))}
        </span>
        <span className="qb-bar-gap" />
        <button
          type="button"
          className="it-btn is-main"
          disabled={busy}
          onClick={() => {
            const p = Object.fromEntries(params)
            delete p.s
            setParams(p)
          }}
        >
          {busy ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Новые объявления
        </button>
      </div>

      <div className={`qb-board${busy ? ' is-busy' : ''}`}>
        {failed && !board ? (
          <p className="qb-board-msg">Не удалось связаться с сервером.</p>
        ) : !board ? (
          <p className="qb-board-msg">Собираем объявления…</p>
        ) : (
          <>
            {board.theme && <p className="qb-board-theme">{board.theme_label}</p>}
            <ul className="qb-notes">
              {board.notices.map((n) => (
                <li key={n.id}>
                  <button type="button" className="qb-note-btn" onClick={() => open(n)} aria-label={`Открыть задание: ${n.title}`}>
                    <Notice n={n} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  )
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <span className="qb-field qb-stepper">
      <span>{label}</span>
      <button type="button" className="it-icon-btn" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`${label}: меньше`}>
        <Minus aria-hidden="true" />
      </button>
      <b aria-live="polite">{value}</b>
      <button type="button" className="it-icon-btn" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`${label}: больше`}>
        <Plus aria-hidden="true" />
      </button>
    </span>
  )
}

/** Листок объявления: что видят игроки */
function Notice({ n }: { n: Pick<QuestNotice, 'id' | 'seed' | 'title' | 'body' | 'goal' | 'reward' | 'deadline' | 'client'> }) {
  return (
    <article className="qb-note" style={{ '--tilt': `${tilt(n.seed)}deg`, viewTransitionName: vtName(n.id) } as CSSProperties}>
      <span className="qb-pin" aria-hidden="true" />
      <h2 className="qb-note-title">{n.title}</h2>
      <p className="qb-note-body">{n.body}</p>
      <dl className="qb-note-terms">
        <div>
          <dt>Задача</dt>
          <dd>{n.goal}</dd>
        </div>
        <div>
          <dt>Награда</dt>
          <dd>{n.reward.text}</dd>
        </div>
        <div>
          <dt>Срок</dt>
          <dd>{n.deadline}</dd>
        </div>
      </dl>
      {n.client && (
        <p className="qb-note-sign">
          {n.client.name}, {n.client.title}
        </p>
      )}
    </article>
  )
}

/* ---------- квест ---------- */

function QuestView({ questId }: { questId: string }) {
  const [params] = useSearchParams()
  const m = /^([a-z_]+)-(\d+)$/.exec(questId)
  const trope = m?.[1] ?? ''
  const seed = m ? Number(m[2]) : NaN
  const level = clamp(Number(params.get('l') ?? 3), 1, 20)
  const size = clamp(Number(params.get('n') ?? 4), 1, 8)
  const theme = params.get('t') ?? NONE
  const ed = params.get('ed')
  const [globalEdition] = useGlobalEdition()
  const edition: Edition = ed === '2014' || ed === '2024' ? ed : globalEdition
  const boardSeed = params.get('s')

  const [quest, setQuest] = useState<Quest | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!m) return
    let live = true
    setFailed(false)
    getQuest({ seed, trope, level, size, theme, edition }).then(
      (q) => live && setQuest(q),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questId, level, size, theme, edition])

  const back = `${HUB}?${new URLSearchParams({ l: String(level), n: String(size), ed: edition, ...(boardSeed ? { s: boardSeed, t: params.get('bt') ?? theme } : {}) })}`

  if (!m) return <p className="qb-board-msg">Такого задания нет.</p>
  if (!quest) return <p className="qb-board-msg">{failed ? 'Не удалось связаться с сервером.' : 'Разворачиваем задание…'}</p>
  return <Dossier quest={quest} back={back} />
}

const RATING_RU: Record<string, string> = { ...DIFFICULTY_RU, ...DIFFICULTY_2024_RU }
const ratingOf = (r: string) => RATING_RU[r as Difficulty | Difficulty2024] ?? r

const THING_LABEL: Record<string, string> = { cargo: 'Груз', relic: 'Вещь' }

/** Досье задания. saved — показ сохранённой записи в Мастерской: без кнопки «Сохранить» и своего заголовка */
export function Dossier({ quest, back, backLabel = 'Доска', saved = false }: { quest: Quest; back: string; backLabel?: string; saved?: boolean }) {
  const [selected, setSelected] = useState(quest.timeline.start)
  const { copied, copy } = useCopy()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const save = async () => {
    if (!user) return navigate('/login')
    setSaving(true)
    setSaveError(null)
    try {
      const h = await createHomebrew('quest', {
        name: quest.notice.title,
        description: '',
        image: null,
        seed: quest.seed,
        trope: quest.trope,
        trope_label: quest.trope_label,
        level: quest.level,
        size: quest.size,
        theme: quest.theme ?? '',
        edition: quest.edition,
        quest,
      })
      navigate(`/homebrew/${h.id}`)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Не удалось сохранить')
      setSaving(false)
    }
  }
  const notice: QuestNotice = { ...quest, ...quest.notice }
  const sceneOf = useMemo(() => new Map(quest.timeline.scenes.map((s) => [s.id, s])), [quest])
  const meta = [
    quest.trope_label,
    quest.terrain_label,
    `уровень ${quest.level}`,
    `героев: ${quest.size}`,
    quest.theme ? quest.theme_label : null,
    `правила ${quest.edition}`,
  ].filter(Boolean)

  return (
    <div className="qb-dossier">
      <nav className="qb-nav">
        <Link to={back} viewTransition className="it-btn">
          <ArrowLeft aria-hidden="true" /> {backLabel}
        </Link>
        <span className="qb-bar-gap" />
        {!saved && (
          <button
            type="button"
            className="it-btn"
            onClick={() => void save()}
            disabled={saving}
            title={user ? 'Сохранить задание в Мастерскую' : 'Войдите, чтобы сохранить'}
          >
            {saving ? <Loader2 className="it-spin" aria-hidden="true" /> : <BookmarkPlus aria-hidden="true" />} Сохранить
          </button>
        )}
        <button type="button" className="it-btn" onClick={() => copy(window.location.href, 'Ссылка на задание скопирована')}>
          {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />} Ссылка
        </button>
        <button type="button" className="it-btn" onClick={() => window.print()}>
          <Printer aria-hidden="true" /> Печать
        </button>
      </nav>
      {copied && (
        <p className="it-added" role="status">
          {copied}
        </p>
      )}
      {saveError && (
        <p className="fav-note is-error" role="alert">
          {saveError}
        </p>
      )}

      <div className="qb-top">
        <Notice n={notice} />
        <div className="qb-gm">
          {!saved && <h1 className="qb-title">{quest.notice.title}</h1>}
          <p className="qb-meta">{meta.join(' · ')}</p>
          <p className="qb-synopsis">{quest.synopsis}</p>
          {quest.twist && (
            <div className="qb-twist">
              <h2>Подвох: {quest.twist.label}</h2>
              <p>{quest.twist.reveal}</p>
            </div>
          )}
          {(quest.things ?? []).map((t) => (
            <p key={t.key} className="qb-faction">
              {THING_LABEL[t.key] ?? 'Вещь'}: {t.name}
              {t.note ? ` — ${t.note}` : ''}
            </p>
          ))}
          <p className="qb-faction">
            Противники: {quest.faction.label}
            {quest.faction.name ? ` — «${quest.faction.name}»` : ''}
          </p>
        </div>
      </div>

      <section className="qb-section qb-section-tl">
        <h2 className="qb-h">Хронология</h2>
        <Timeline quest={quest} selected={selected} onSelect={setSelected} />
        <NodeDetail quest={quest} id={selected} onSelect={setSelected} />
      </section>

      <section className="qb-section">
        <h2 className="qb-h">Люди</h2>
        <ul className="qb-rows">
          {quest.people.map((p) => (
            <PersonRow key={p.key} p={p} quest={quest} sceneTitle={(id) => sceneOf.get(id)?.title ?? ''} />
          ))}
        </ul>
      </section>

      <section className="qb-section">
        <h2 className="qb-h">Места</h2>
        <ul className="qb-rows">
          {quest.places.map((p) => (
            <PlaceRow key={p.key} p={p} sceneTitle={(id) => sceneOf.get(id)?.title ?? ''} />
          ))}
        </ul>
      </section>

      <section className="qb-section">
        <h2 className="qb-h">Бои</h2>
        <ul className="qb-rows">
          {quest.fights.map((f) => (
            <FightRow key={f.scene} f={f} place={quest.places.find((p) => p.key === f.at)?.name ?? ''} />
          ))}
        </ul>
      </section>

      <section className="qb-section">
        <h2 className="qb-h">Награда</h2>
        <dl className="qb-props">
          {quest.notice.reward.coins > 0 && (
            <div>
              <dt>Монеты</dt>
              <dd>{quest.notice.reward.coins} зм</dd>
            </div>
          )}
          {quest.notice.reward.item && (
            <div>
              <dt>Предмет</dt>
              <dd>
                <Link to={`/items/${quest.notice.reward.item.id}`}>{quest.notice.reward.item.name}</Link> — {quest.notice.reward.item.rarity_label}
                {quest.notice.reward.item.attune ? ', требует настройки' : ''}
              </dd>
            </div>
          )}
          {quest.notice.reward.document && (
            <div>
              <dt>Документ</dt>
              <dd>{quest.notice.reward.document}</dd>
            </div>
          )}
          {quest.notice.reward.favor && (
            <div>
              <dt>Услуга</dt>
              <dd>{quest.notice.reward.favor}</dd>
            </div>
          )}
          <div>
            <dt>Срок</dt>
            <dd>{quest.notice.deadline}</dd>
          </div>
        </dl>
      </section>

      <PrintScenes quest={quest} />
    </div>
  )
}

function NodeDetail({ quest, id, onSelect }: { quest: Quest; id: string; onSelect: (id: string) => void }) {
  const scene = quest.timeline.scenes.find((s) => s.id === id)
  const ending = quest.timeline.endings.find((e) => e.id === id)
  const title = (to: string) => quest.timeline.scenes.find((s) => s.id === to)?.title ?? quest.timeline.endings.find((e) => e.id === to)?.title ?? to
  const outs = quest.timeline.edges.filter((e) => e.from === id)
  const fight = quest.fights.find((f) => f.scene === id)
  const place = scene ? quest.places.find((p) => p.key === scene.at)?.name : null
  const people = scene ? quest.people.filter((p) => scene.people.includes(p.key)) : []
  if (!scene && !ending) return null
  return (
    <div className="qb-node-detail" aria-live="polite">
      <h3>
        {scene ? scene.title : ending?.title}
        <small>{scene ? [KIND_LABEL[scene.kind], place].filter(Boolean).join(' · ') : ending?.reward_label}</small>
      </h3>
      <p>{scene ? scene.text : ending?.text}</p>
      {ending?.then && <p className="qb-then">{ending.then}</p>}
      {people.length > 0 && <p className="qb-node-people">Участвуют: {people.map((p) => `${p.name} (${p.label.toLowerCase()})`).join(', ')}</p>}
      {fight && <FightLine f={fight} />}
      {outs.length > 0 && (
        <ul className="qb-outs">
          {outs.map((e, i) => (
            <li key={i}>
              <button type="button" onClick={() => onSelect(e.to)}>
                {e.choice || 'Дальше'} → {title(e.to)}
              </button>
              {e.requires.length > 0 && <small> — только если раньше выбрали нужный путь</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function npcHref(p: QuestPerson, theme: string | null): string {
  const q = new URLSearchParams({ person: p.name, people: p.people, sex: p.sex, theme: theme ?? NONE })
  q.set('role', p.title)
  return `/tools/generators/npc?${q}`
}

const PERSON_PROPS: [keyof QuestPerson, string][] = [
  ['appearance', 'Внешность'],
  ['trait', 'Характер'],
  ['mannerism', 'Манера'],
  ['want', 'Хочет'],
  ['secret', 'Тайна'],
  ['voice', 'Голос'],
  ['does', 'Чудачество'],
  ['price', 'Цена сведений'],
]

function PersonRow({ p, quest, sceneTitle }: { p: QuestPerson; quest: Quest; sceneTitle: (id: string) => string }) {
  return (
    <li className="qb-row">
      <div className="qb-row-head">
        <b>{p.name}</b>
        <span>
          {p.label} · {p.title}
          {p.people && p.people !== p.title ? ` · ${p.people}` : ''}
        </span>
        <span className="qb-bar-gap" />
        {p.statblock && (
          <Link className="qb-link" to={statblockHref(p.statblock.id)}>
            Статблок: {p.statblock.name} (ПО {formatCR(p.statblock.cr)})
          </Link>
        )}
        {p.appearance && (
          <Link className="qb-link" to={npcHref(p, quest.theme)} title="Открыть в генераторе НИП">
            <UserRound aria-hidden="true" /> Как НИП
          </Link>
        )}
      </div>
      <dl className="qb-props">
        {PERSON_PROPS.filter(([k]) => p[k]).map(([k, label]) => (
          <div key={k}>
            <dt>{label}</dt>
            <dd>{String(p[k])}</dd>
          </div>
        ))}
        {p.scenes.length > 0 && (
          <div>
            <dt>Сцены</dt>
            <dd>{p.scenes.map(sceneTitle).join(', ')}</dd>
          </div>
        )}
      </dl>
    </li>
  )
}

function PlaceRow({ p, sceneTitle }: { p: QuestPlace; sceneTitle: (id: string) => string }) {
  const href = p.set ? `/tools/generators/${p.set.kind}?${new URLSearchParams({ seed: String(p.set.seed), theme: p.set.theme ?? NONE })}` : null
  return (
    <li className="qb-row">
      <div className="qb-row-head">
        <b>{p.name}</b>
        <span className="qb-bar-gap" />
        {href && (
          <Link className="qb-link" to={href}>
            Открыть {p.kind === 'tavern' ? 'таверну' : 'поселение'} целиком
          </Link>
        )}
      </div>
      <dl className="qb-props">
        {p.what && (
          <div>
            <dt>{p.kind === 'settlement' ? 'Кратко' : p.kind === 'tavern' ? 'Особенность' : 'Сейчас'}</dt>
            <dd>{p.what}</dd>
          </div>
        )}
        {p.scenes.length > 0 && (
          <div>
            <dt>Сцены</dt>
            <dd>{p.scenes.map(sceneTitle).join(', ')}</dd>
          </div>
        )}
      </dl>
    </li>
  )
}

function useTracker() {
  const [state, setState] = useState<{ scene: string; text: string } | null>(null)
  const send = async (f: QuestFight) => {
    setState({ scene: f.scene, text: 'Добавляем…' })
    try {
      const ids = [...new Set(f.creatures.map((c) => c.id))]
      const got = await Promise.all(ids.map((id) => getOne<Creature>('creatures', id)))
      const byId = new Map(got.map((c) => [c.id, c]))
      const list = f.creatures.flatMap((c) => Array.from({ length: c.count }, () => byId.get(c.id)).filter((x): x is Creature => !!x))
      addToTracker(list, { rollHp: true })
      setState({ scene: f.scene, text: `В трекер добавлено противников: ${list.length}` })
    } catch {
      setState({ scene: f.scene, text: 'Не удалось загрузить противников' })
    }
  }
  return { state, send }
}

function FightLine({ f }: { f: QuestFight }) {
  return (
    <p className="qb-fight-line">
      {f.creatures.map((c, i) => (
        <span key={c.id}>
          {i > 0 && ', '}
          {c.count > 1 ? `${c.count} × ` : ''}
          <Link to={statblockHref(c.id)}>{c.name}</Link> <small>(ПО {formatCR(c.cr)})</small>
        </span>
      ))}
      {' — '}
      {ratingOf(f.rating).toLowerCase()}, {f.xp} оп.
    </p>
  )
}

function FightRow({ f, place }: { f: QuestFight; place: string }) {
  const tracker = useTracker()
  return (
    <li className="qb-row">
      <div className="qb-row-head">
        <b>{f.title}</b>
        <span>{place}</span>
        <span className="qb-bar-gap" />
        <button type="button" className="it-btn" onClick={() => void tracker.send(f)}>
          <Swords aria-hidden="true" /> В трекер
        </button>
      </div>
      <FightLine f={f} />
      <p className="qb-fight-budget">
        Сложность: {ratingOf(f.rating)} · опыт {f.xp}
        {f.adjusted !== f.xp ? ` (с множителем ${f.adjusted})` : ''} при бюджете {f.target}
      </p>
      {tracker.state && (
        <p className="it-added" role="status">
          {tracker.state.text} <Link to="/tools/initiative">Открыть трекер →</Link>
        </p>
      )}
    </li>
  )
}

/** Для печати: все сцены по порядку с выборами — граф на бумаге не читается */
function PrintScenes({ quest }: { quest: Quest }) {
  const title = (to: string) => quest.timeline.scenes.find((s) => s.id === to)?.title ?? quest.timeline.endings.find((e) => e.id === to)?.title ?? to
  return (
    <section className="qb-print-only">
      <h2 className="qb-h">Сцены</h2>
      <ol>
        {quest.timeline.scenes.map((s) => (
          <li key={s.id}>
            <b>{s.title}</b> — {s.text}
            <ul>
              {quest.timeline.edges
                .filter((e) => e.from === s.id)
                .map((e, i) => (
                  <li key={i}>
                    {e.choice || 'Дальше'} → {title(e.to)}
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ol>
      <h2 className="qb-h">Финалы</h2>
      <ul>
        {quest.timeline.endings.map((e) => (
          <li key={e.id}>
            <b>{e.title}</b> ({e.reward_label.toLowerCase()}) — {e.text} {e.then}
          </li>
        ))}
      </ul>
    </section>
  )
}
