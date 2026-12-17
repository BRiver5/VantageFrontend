/**
 * Доска заданий (/tools/quests): объявления для партии нужного уровня. Щелчок по объявлению
 * раскрывает квест целиком (/tools/quests/:trope-:seed): люди, места, бои, награда и хронология
 * с развилками. Всё собирает сервер по зерну — ссылка открывает тот же квест.
 */
import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Dices, Loader2, Minus, Plus } from 'lucide-react'
import { request } from '../../api/http'
import { getQuest, getQuestBoard, type Quest, type QuestBoard, type QuestNotice } from '../../api/quests'
import { EDITIONS, type Edition } from '../../editions/edition'
import { useGlobalEdition } from '../../editions/useEdition'
import { clampInt } from '../../lib/math'
import { readString, writeString, readJson } from '../../lib/storage'
import { Notice } from './Notice'
import { Dossier } from './Dossier'

const HUB = '/tools/quests'
const PARTY_KEY = 'vantage.quests.party'
const THEME_KEY = 'vantage.generators.theme'
const RANDOM = 'random'
const NONE = 'none'

type Theme = { id: string; label: string; description: string }

function readParty(): { level: number; size: number } {
  const raw = readJson(PARTY_KEY) as { level?: number; size?: number } | null
  return { level: clampInt(raw?.level ?? 3, 1, 20), size: clampInt(raw?.size ?? 4, 1, 8) }
}

function readTheme(): string {
  return readString(THEME_KEY) || RANDOM
}

function remember(key: string, value: string) {
  writeString(key, value)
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
  const level = clampInt(Number(params.get('l') ?? party.level), 1, 20)
  const size = clampInt(Number(params.get('n') ?? party.size), 1, 8)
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

function QuestView({ questId }: { questId: string }) {
  const [params] = useSearchParams()
  const m = /^([a-z_]+)-(\d+)$/.exec(questId)
  const trope = m?.[1] ?? ''
  const seed = m ? Number(m[2]) : NaN
  const level = clampInt(Number(params.get('l') ?? 3), 1, 20)
  const size = clampInt(Number(params.get('n') ?? 4), 1, 8)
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
