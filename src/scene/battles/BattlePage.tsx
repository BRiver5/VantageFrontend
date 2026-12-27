/**
 * Боевая карта сцены (/tools/quests/campaigns/:campaignId/map/:battleId). Расстановка не сохраняется: жетоны тянутся
 * мышью, двери открываются щелчком, на лестнице спрашивают, переходить ли бойцу на другой этаж. Себе и в комнату карту отдаёт BattleTake.
 * Рисунки карт видны только вошедшим. Адрес: ?floor= — этаж, ?sc= — сцена, куда вернуться, ?dark=0…1, ?eyes=1 — глазами игрока.
 */
import { useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { MapCanvas } from '../../maps/MapCanvas'
import { LevelSwitcher } from '../../maps/LevelSwitcher'
import { groundLevel, mapOnLevel, othersInView, stairsAt } from '../../maps/levels'
import { StairsAsk } from '../../maps/StairsAsk'
import type { BattleMap, MapToken, Pt, StairsOffer } from '../../maps/types'
import { Button, buttonClass, Checkbox, Slider } from '../../ui/kit'
import { defaultBiome, listBiomes, loadBiome } from '../biome'
import { BATTLES } from './index'
import { BattleTake } from './BattleTake'
import { loadPackAssets } from './packAssets'
import { battleMap, exitMarks, portraitsOf, refsOf, secretStairs, stairMarks, toggleDoor, type BattlePlan } from './plan'

type Loaded = { plan: BattlePlan; map: BattleMap; art: Record<string, string>; missing: string[]; empty: boolean }

async function loadBattle(id: string): Promise<Loaded> {
  const plan = (await BATTLES[id]()).default
  const refs = refsOf(plan)
  const [set, found] = await Promise.all([
    listBiomes().then((all) => {
      const b = defaultBiome(all)
      return b ? loadBiome(b.id) : null
    }),
    loadPackAssets(refs),
  ])
  return { plan, map: battleMap(plan, set, found.assets), art: portraitsOf(plan), missing: found.missing, empty: !found.assets.size }
}

export default function BattlePage() {
  const { campaignId = '', battleId = '' } = useParams()
  const { user } = useAuth()
  const [query] = useSearchParams()
  const [data, setData] = useState<Loaded | null>(null)
  const [full, setFull] = useState<BattleMap | null>(null)
  const [failed, setFailed] = useState(false)
  const [picked, setPicked] = useState<string | null>(query.get('floor'))
  const [asPlayer, setAsPlayer] = useState(query.get('eyes') === '1')
  const [dark, setDark] = useState<number | null>(query.has('dark') ? Number(query.get('dark')) : null)
  const [ask, setAsk] = useState<{ id: string; offer: StairsOffer } | null>(null)
  const drag = useRef<string | null>(null)

  useAsync(
    [battleId, user?.id],
    () => {
      setData(null)
      setFull(null)
      setFailed(false)
      return BATTLES[battleId] ? loadBattle(battleId) : undefined
    },
    (r) => {
      setData(r)
      setFull(r.map)
    },
    () => setFailed(true),
  )

  const level = full && (full.levels?.some((l) => l.id === picked) ? picked : groundLevel(full))
  const map = useMemo(() => {
    if (!full) return null
    const all = mapOnLevel(full, level)
    const m = asPlayer ? { ...all, tokens: all.tokens.filter((t) => !t.hidden) } : all
    return dark == null ? m : { ...m, ambient: { ...m.ambient, darkness: dark } }
  }, [full, level, dark, asPlayer])
  const overlays = useMemo(
    () =>
      map && full && data
        ? {
            stairs: [...stairMarks(map, asPlayer ? secretStairs(data.plan) : undefined), ...exitMarks(data.plan, level, asPlayer)],
            others: othersInView(full, level).filter((t) => !asPlayer || !t.hidden),
          }
        : undefined,
    [map, full, data, level, asPlayer],
  )
  const party = useMemo(() => (full?.tokens ?? []).filter((t) => t.side === 'party').map((t) => t.id), [full?.tokens])
  const viewer = useMemo(() => ({ isDm: true, asPlayer, eyes: asPlayer ? party : [] }), [asPlayer, party])
  const unseen = asPlayer && !!map && !map.tokens.some((t) => t.side === 'party')
  const scene = query.get('sc')
  const back = `/tools/quests/campaigns/${campaignId}${data ? `?a=${data.plan.scene.act}${scene ? `&sc=${encodeURIComponent(scene)}` : ''}` : ''}`

  if (!BATTLES[battleId]) return <p className="status-line is-error">Такой карты нет.</p>
  if (failed) return <p className="status-line is-error">Не удалось загрузить карту.</p>
  if (!map || !full || !data) return <p className="status-line">Собираем карту…</p>
  if (data.empty)
    return (
      <p className="status-line">
        {user ? 'В библиотеке нет рисунков для этой карты. ' : 'Рисунки карты видны только вошедшим. Войдите на сайт. '}
        <Link to={back}>Вернуться к сцене</Link>
      </p>
    )

  const tokenAt = (p: Pt): MapToken | undefined => map.tokens.find((t) => Math.hypot(t.x - p.x, t.y - p.y) <= (map.grid.cell_px * t.size) / 2)
  const moveTo = (id: string, to: Partial<MapToken>) => setFull((m) => m && { ...m, tokens: m.tokens.map((t) => (t.id === id ? { ...t, ...to } : t)) })
  const onPointer = (kind: 'down' | 'move' | 'up', p: Pt) => {
    if (kind === 'down') {
      drag.current = tokenAt(p)?.id ?? null
      if (drag.current) setAsk(null)
      return !!drag.current
    }
    const id = drag.current
    if (!id) return
    if (kind === 'up') {
      drag.current = null
      const offer = stairsAt(map, level, p)
      setAsk(offer && { id, offer })
    }
    moveTo(id, { x: Math.round(p.x), y: Math.round(p.y) })
    return true
  }
  const climb = () => {
    if (!ask) return
    const to = full.levels?.find((l) => l.id === ask.offer.level_id)
    setAsk(null)
    if (!to) return
    moveTo(ask.id, { elevation_ft: to.bottom_ft })
    setPicked(to.id)
  }

  return (
    <section className="bm-page">
      <MapCanvas
        map={map}
        viewer={viewer}
        overlays={overlays}
        artOf={(t) => data.art[t.id] ?? null}
        onPointer={onPointer}
        onDoor={(id) => setFull((m) => m && toggleDoor(m, id))}
      />
      {(full.levels?.length ?? 0) > 1 && (
        <LevelSwitcher
          levels={full.levels ?? []}
          level={level}
          onLevel={(l) => {
            setAsk(null)
            setPicked(l)
          }}
        />
      )}
      {ask && <StairsAsk offer={ask.offer} onGo={climb} onStay={() => setAsk(null)} />}
      <aside className="bm-panel" aria-label="Боевая карта">
        <Link to={back} className={buttonClass({ variant: 'link' })}>
          <ArrowLeft aria-hidden="true" /> К сцене
        </Link>
        <h1>{data.plan.title}</h1>
        <Slider
          label="Темнота"
          showLabel
          min={0}
          max={1}
          step={0.01}
          value={map.ambient.darkness ?? 0}
          format={(v) => `${Math.round(v * 100)} %`}
          onChange={setDark}
        />
        <Checkbox checked={asPlayer} onChange={setAsPlayer}>
          Глазами игрока
        </Checkbox>
        {unseen && <small>На этом этаже никого из героев нет. Проведите героя по лестнице.</small>}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setAsk(null)
            setFull(data.map)
          }}
        >
          Расставить заново
        </Button>
        {user && <BattleTake id={battleId} plan={data.plan} map={data.map} />}
        {data.missing.length > 0 && <small>Нет в библиотеке: {data.missing.join(', ')}</small>}
      </aside>
    </section>
  )
}
