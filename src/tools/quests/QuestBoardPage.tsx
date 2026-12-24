/**
 * Доска заданий (/tools/quests): объявления для партии нужного уровня. Щелчок по объявлению
 * раскрывает квест целиком (/tools/quests/:trope-:seed): люди, места, бои, награда и хронология
 * с развилками. Всё собирает сервер по зерну — ссылка открывает тот же квест.
 */
import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Dices, Loader2 } from 'lucide-react'
import { getQuest, getQuestBoard, type Quest, type QuestBoard, type QuestNotice } from '../../api/quests'
import type { Edition } from '../../editions/edition'
import { useGlobalEdition } from '../../editions/useEdition'
import { clampInt } from '../../lib/math'
import { Notice } from './Notice'
import { Dossier } from './Dossier'
import { PartyBar, partyOf, QuestsHead, rememberParty, type Party } from './PartyBar'
import { Button, Segmented } from '../../ui/kit'

const HUB = '/tools/quests'
const NONE = 'none'
/** Сложность в адресе: k=hard — сложные ваншоты, без него — обычные задания */
const HARD = 'hard'
const KINDS = [
  { value: 'plain', label: 'Обычные' },
  { value: HARD, label: 'Сложные' },
] as const

/** Адрес квеста: его настройки и тема плюс зерно и тема доски — чтобы «Доска» вернула ту же доску */
function questQuery(n: { level: number; size: number; theme: string | null; edition: Edition }, board?: { seed: number; theme: string; hard: boolean }): string {
  const p = new URLSearchParams({ l: String(n.level), n: String(n.size), t: n.theme ?? NONE, ed: n.edition })
  if (board) {
    p.set('s', String(board.seed))
    p.set('bt', board.theme)
    if (board.hard) p.set('k', HARD)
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
  const [globalEdition] = useGlobalEdition()
  const { level, size, theme, edition } = partyOf(params, globalEdition)
  const hard = params.get('k') === HARD
  const seedRaw = params.get('s')
  const seed = seedRaw != null && /^\d+$/.test(seedRaw) ? Number(seedRaw) : undefined

  const [board, setBoard] = useState<QuestBoard | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    setBusy(true)
    setFailed(false)
    getQuestBoard({ level, size, theme, edition, seed, hard }).then(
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
  }, [level, size, theme, edition, seed, hard])

  const change = (next: Party) => {
    rememberParty(next, theme)
    setParams({ l: String(next.level), n: String(next.size), t: next.theme, ed: next.edition, ...(hard ? { k: HARD } : {}) })
  }

  const open = (n: QuestNotice) => navigate(`${HUB}/${n.id}?${questQuery(n, board ? { seed: board.seed, theme, hard } : undefined)}`, { viewTransition: true })

  return (
    <>
      <QuestsHead value="board" party={{ level, size, theme, edition }} />
      <PartyBar party={{ level, size, theme, edition }} onChange={change}>
        <Segmented
          label="Сложность"
          value={hard ? HARD : 'plain'}
          options={KINDS}
          onChange={(v) => {
            const { k: _k, s: _s, ...p } = Object.fromEntries(params)
            setParams(v === HARD ? { ...p, k: HARD } : p)
          }}
        />
        <Button
          variant="flat"
          disabled={busy}
          onClick={() => {
            const p = Object.fromEntries(params)
            delete p.s
            setParams(p)
          }}
        >
          {busy ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Новые объявления
        </Button>
      </PartyBar>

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

  const back = `${HUB}?${new URLSearchParams({ l: String(level), n: String(size), ed: edition, ...(boardSeed ? { s: boardSeed, t: params.get('bt') ?? theme } : {}), ...(params.get('k') === HARD ? { k: HARD } : {}) })}`

  if (!m) return <p className="qb-board-msg">Такого задания нет.</p>
  if (!quest) return <p className="qb-board-msg">{failed ? 'Не удалось связаться с сервером.' : 'Разворачиваем задание…'}</p>
  return <Dossier quest={quest} back={back} />
}
