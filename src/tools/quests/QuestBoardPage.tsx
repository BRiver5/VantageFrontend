/**
 * Доска заданий (/tools/quests): объявления для партии нужного уровня. Щелчок по объявлению
 * открывает задание (/tools/quests/:trope-:seed) глазами игрока; кнопка раскрывает сюжет: люди, места,
 * бои, награда и хронология с развилками. Всё собирает сервер по зерну — ссылка открывает тот же квест.
 */
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Dices, Loader2 } from 'lucide-react'
import { getQuest, getQuestBoard, getQuestMeta, type Quest, type QuestBoard, type QuestNotice } from '../../api/quests'
import type { Edition } from '../../editions/edition'
import { useGlobalEdition } from '../../editions/useEdition'
import { useCopy } from '../../hooks/useCopy'
import { clampInt } from '../../lib/math'
import { Notice } from './Notice'
import { Dossier } from './Dossier'
import { QuestTeaser } from './QuestTeaser'
import { guestFrom, HARD, HUB, localFrom, NONE, questQuery } from './link'
import { useSpoiler } from './spoiler'
import { WishBar, type TagGroup } from './WishBar'
import { wishOf, wishQuery, type Wish } from './wish'
import { PartyBar, partyOf, QuestsHead, rememberParty, type Party } from './PartyBar'
import { Button, buttonClass, Segmented } from '../../ui/kit'

const KINDS = [
  { value: 'plain', label: 'Обычные' },
  { value: HARD, label: 'Сложные' },
] as const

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
  const wish = wishOf(params)
  const { foes, loot } = wish
  const tags = wish.tags.join(',')
  const seedRaw = params.get('s')
  const seed = seedRaw != null && /^\d+$/.test(seedRaw) ? Number(seedRaw) : undefined

  const [board, setBoard] = useState<QuestBoard | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [groups, setGroups] = useState<TagGroup[]>([])
  useEffect(() => {
    getQuestMeta().then(
      (m) => setGroups(m.tags ?? []),
      () => setGroups([]),
    )
  }, [])

  useEffect(() => {
    let live = true
    setBusy(true)
    setFailed(false)
    getQuestBoard({ level, size, theme, edition, seed, hard, tags: tags ? tags.split(',') : [], foes, loot }).then(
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
  }, [level, size, theme, edition, seed, hard, tags, foes, loot])

  const change = (next: Party) => {
    rememberParty(next, theme)
    setParams({ l: String(next.level), n: String(next.size), t: next.theme, ed: next.edition, ...(hard ? { k: HARD } : {}), ...wishQuery(wish) })
  }
  const filter = (next: Wish) => setParams({ l: String(level), n: String(size), t: theme, ed: edition, ...(hard ? { k: HARD } : {}), ...wishQuery(next) })

  const open = (n: QuestNotice) =>
    navigate(`${HUB}/${n.id}?${questQuery(n, board ? { seed: board.seed, theme, hard, tags: wish.tags } : undefined)}`, { viewTransition: true })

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
      {groups.length > 0 && <WishBar wish={wish} groups={groups} onChange={filter} />}

      <div className={`qb-board${busy ? ' is-busy' : ''}`}>
        {failed && !board ? (
          <p className="qb-board-msg">Не удалось связаться с сервером.</p>
        ) : !board ? (
          <p className="qb-board-msg">Собираем объявления…</p>
        ) : board.notices.length === 0 ? (
          <p className="qb-board-msg">Под этот отбор заданий нет.</p>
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
  const { tags, foes, loot } = wishOf(params)
  const localKey = ['h', 'ht', 'hs', 'hn', 'hw', 'as', 'npc'].map((k) => params.get(k) ?? '').join('\n')
  const [open, setOpen] = useSpoiler(questId)
  const { copied, copy } = useCopy()

  const [quest, setQuest] = useState<Quest | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!m) return
    let live = true
    setFailed(false)
    getQuest({ seed, trope, level, size, theme, edition, foes, loot, local: localFrom(params), guest: guestFrom(params) }).then(
      (q) => live && setQuest(q),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questId, level, size, theme, edition, foes, loot, localKey])

  const back = `${HUB}?${new URLSearchParams({ l: String(level), n: String(size), ed: edition, ...(boardSeed ? { s: boardSeed, t: params.get('bt') ?? theme } : {}), ...(params.get('k') === HARD ? { k: HARD } : {}), ...wishQuery({ tags, foes, loot }) })}`

  if (!m) return <p className="qb-board-msg">Такого задания нет.</p>
  if (!quest) return <p className="qb-board-msg">{failed ? 'Не удалось связаться с сервером.' : 'Разворачиваем задание…'}</p>
  // в ссылке — только само задание: чужие настройки доски мастеру не нужны
  const link = `${window.location.origin}${HUB}/${quest.id}?${questQuery({ ...quest, foes, loot }, { hard: !!quest.hard })}`
  const share = () => copy(link, 'Ссылка скопирована')
  if (open) return <Dossier quest={quest} back={back} link={link} onHide={() => setOpen(false)} />
  return (
    <div className="qb-dossier">
      <nav className="qb-nav">
        <Link to={back} viewTransition className={buttonClass({ variant: 'link' })}>
          <ArrowLeft aria-hidden="true" /> Доска
        </Link>
      </nav>
      {copied && (
        <p className="it-added" role="status">
          {copied}
        </p>
      )}
      <QuestTeaser quest={quest} onShare={share} onOpen={() => setOpen(true)} />
    </div>
  )
}
