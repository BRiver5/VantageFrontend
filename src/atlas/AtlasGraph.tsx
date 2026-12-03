/**
 * Связи мира — «одуванчик»: выбранная статья в центре, вокруг — статьи, с которыми она связана ссылками
 * (на что ссылается — золотом, кто ссылается на неё — серебром, взаимно — ярче), дальше — «пух»: связи
 * соседей. Клик по узлу переносит его в центр. Справа — карточка статьи и «где упоминается»: фразы
 * из текстов, где стоит ссылка. Граф считает сервер из собранного атласа (/atlas/{world}/graph).
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { BookOpen, Flower2, Hourglass, MapPin, Search, Share2 } from 'lucide-react'
import { getGraph } from '../api/atlas'
import type { AtlasGraph, GraphEdge, GraphNode } from '../api/atlas'
import { useAtlas, useWorldParams } from './AtlasContext'

const AtlasNetwork = lazy(() => import('./AtlasNetwork'))

const W = 1000
const H = 820
const CX = W / 2
const CY = H / 2
const RING1 = { rx: 320, ry: 280 }
const RING2 = { rx: 462, ry: 380 }
const MAX_RING1 = 30
const MAX_SEEDS = 80

const PALETTE = ['#e3c46e', '#d9822b', '#c0392b', '#9a7bc8', '#4f9a94', '#4a78b0', '#5c8a4a', '#c878dc', '#a8afba', '#d46458']

interface Link {
  node: GraphNode
  out?: GraphEdge
  in?: GraphEdge
  weight: number
}

interface Placed {
  node: GraphNode
  x: number
  y: number
  r: number
  ring: 0 | 1 | 2
  angle: number
  parent?: string
  link?: Link
  /** номер в первом кольце — для шахматных подписей у верхушки и низа */
  i?: number
}

export default function AtlasGraph() {
  const { world, pick } = useAtlas()
  const { params, set } = useWorldParams()
  const [graph, setGraph] = useState<AtlasGraph | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    let alive = true
    getGraph(world.world)
      .then((g) => alive && setGraph(g))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      alive = false
    }
  }, [world.world])

  const byId = useMemo(() => new Map((graph?.nodes ?? []).map((n) => [n.id, n])), [graph])
  const centerId = params.get('node') && byId.has(params.get('node')!) ? params.get('node')! : graph?.nodes[0]?.id ?? null
  const center = centerId ? byId.get(centerId) ?? null : null
  const label = (n: GraphNode) => pick(n.name_ru, n.name)

  const colors = useMemo(() => {
    const groups = [...new Set((graph?.nodes ?? []).map((n) => n.group ?? '—'))]
    return new Map(groups.map((g, i) => [g, PALETTE[i % PALETTE.length]]))
  }, [graph])
  const colorOf = useCallback((n: GraphNode) => colors.get(n.group ?? '—') ?? '#a8afba', [colors])
  // вид: «сеть» (все статьи, как граф Obsidian) или «одуванчик» вокруг одной статьи
  const view = params.get('view') === 'flower' ? 'flower' : 'web'

  // соседи узла: исходящие и входящие ссылки
  const neighbours = useMemo(() => {
    const out = new Map<string, Map<string, Link>>()
    if (!graph) return out
    const add = (from: string, to: string, edge: GraphEdge, dir: 'out' | 'in') => {
      const node = byId.get(to)
      if (!node) return
      const m = out.get(from) ?? new Map<string, Link>()
      const l = m.get(to) ?? { node, weight: 0 }
      l[dir] = edge
      l.weight += edge.weight
      m.set(to, l)
      out.set(from, m)
    }
    for (const e of graph.edges) {
      add(e.source, e.target, e, 'out')
      add(e.target, e.source, e, 'in')
    }
    return out
  }, [graph, byId])

  const maxDegree = useMemo(() => Math.max(1, ...(graph?.nodes ?? []).map((n) => n.degree)), [graph])

  const layout = useMemo(() => {
    if (!center) return { placed: [] as Placed[], hidden: 0 }
    const links = [...(neighbours.get(center.id)?.values() ?? [])]
    links.sort((a, b) => b.weight + b.node.degree / 10 - (a.weight + a.node.degree / 10))
    const ring1 = links.slice(0, MAX_RING1)
    // по кругу — группами (темы лора, слои карты), внутри группы — по весу
    ring1.sort((a, b) => (a.node.group ?? '').localeCompare(b.node.group ?? '') || b.weight - a.weight)
    const placed: Placed[] = [{ node: center, x: CX, y: CY, r: 50, ring: 0, angle: 0 }]
    const step = (Math.PI * 2) / Math.max(ring1.length, 1)
    const inRing = new Set([center.id, ...ring1.map((l) => l.node.id)])
    ring1.forEach((l, i) => {
      const angle = -Math.PI / 2 + i * step
      placed.push({
        node: l.node,
        link: l,
        i,
        ring: 1,
        angle,
        x: CX + Math.cos(angle) * RING1.rx,
        y: CY + Math.sin(angle) * RING1.ry,
        r: 8 + 13 * Math.sqrt(l.node.degree / maxDegree),
      })
    })
    // пух: соседи соседей — к самому сильному из родителей в первом кольце
    const seeds = new Map<string, { parent: Placed; weight: number }>()
    for (const p of placed.slice(1)) {
      for (const l of neighbours.get(p.node.id)?.values() ?? []) {
        if (inRing.has(l.node.id)) continue
        const prev = seeds.get(l.node.id)
        if (!prev || l.weight > prev.weight) seeds.set(l.node.id, { parent: p, weight: l.weight })
      }
    }
    const top = [...seeds].sort((a, b) => b[1].weight - a[1].weight).slice(0, MAX_SEEDS)
    const byParent = new Map<string, string[]>()
    for (const [id, s] of top) byParent.set(s.parent.node.id, [...(byParent.get(s.parent.node.id) ?? []), id])
    for (const p of placed.slice(1, ring1.length + 1)) {
      const ids = byParent.get(p.node.id) ?? []
      ids.forEach((id, j) => {
        const spread = step * 0.8
        const angle = p.angle + (ids.length === 1 ? 0 : -spread / 2 + (spread * j) / (ids.length - 1))
        const k = 1 + (j % 2) * 0.07
        placed.push({
          node: byId.get(id)!,
          parent: p.node.id,
          ring: 2,
          angle,
          x: CX + Math.cos(angle) * RING2.rx * k,
          y: CY + Math.sin(angle) * RING2.ry * k,
          r: 3.5,
        })
      })
    }
    return { placed, hidden: links.length - ring1.length }
  }, [center, neighbours, byId, maxDegree])

  const centerLinks = useMemo(() => {
    const all = [...(neighbours.get(center?.id ?? '')?.values() ?? [])]
    return {
      outgoing: all.filter((l) => l.out).sort((a, b) => b.out!.weight - a.out!.weight),
      incoming: all.filter((l) => l.in).sort((a, b) => b.in!.weight - a.in!.weight),
    }
  }, [neighbours, center])

  const found = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q || !graph) return []
    return graph.nodes.filter((n) => n.name.toLowerCase().includes(q) || (n.name_ru ?? '').toLowerCase().includes(q)).slice(0, 8)
  }, [query, graph])

  const focus = (id: string) => {
    setHover(null)
    setQuery('')
    set({ node: id })
  }

  if (error) return <p className="status-line is-error">Связи не загрузились: {error}</p>
  if (!graph || !center) return <p className="status-line">Сплетаем нити мультивселенной…</p>

  const pos = new Map(layout.placed.map((p) => [p.node.id, p]))
  const lit = hover ? new Set([hover, center.id, pos.get(hover)?.parent ?? '']) : null
  const dim = (id: string, parent?: string) => lit !== null && !lit.has(id) && !(parent && lit.has(parent) && hover === parent)
  const hovered = hover ? pos.get(hover) : null
  const quoteOf = (l?: Link) => (l?.in ? pick(l.in.quote_ru, l.in.quote ?? '') : l?.out ? pick(l.out.quote_ru, l.out.quote ?? '') : '')

  const viewSwitch = (
    <div className="atlas-graph-views" role="group" aria-label="Вид связей" data-tour="graph-views">
      <button type="button" className={view === 'web' ? 'is-on' : ''} data-tour="graph-view-web" onClick={() => set({ view: null })}>
        <Share2 aria-hidden="true" /> Сеть
      </button>
      <button type="button" className={view === 'flower' ? 'is-on' : ''} data-tour="graph-view-flower" onClick={() => set({ view: 'flower' })}>
        <Flower2 aria-hidden="true" /> Одуванчик
      </button>
    </div>
  )

  return (
    <div className="atlas-graph">
      {view === 'web' ? (
        <div className="atlas-graph-stage is-web">
          {viewSwitch}
          <Suspense fallback={<p className="status-line">Сплетаем нити мультивселенной…</p>}>
            <AtlasNetwork graph={graph} selected={params.get('node')} colorOf={colorOf} label={label} onPick={focus} />
          </Suspense>
        </div>
      ) : (
      <div className="atlas-graph-stage" data-tour="graph-flower">
        {viewSwitch}
        <svg viewBox={`0 0 ${W} ${H}`} className="atlas-graph-svg" role="img" aria-label={`Связи статьи «${label(center)}»`}>
          <defs>
            <radialGradient id="ag-bg" cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="rgb(var(--gold-2-rgb) / 0.16)" />
              <stop offset="45%" stopColor="rgb(var(--bg-2-rgb) / 0.35)" />
              <stop offset="100%" stopColor="rgb(var(--bg-0-rgb) / 0)" />
            </radialGradient>
            <radialGradient id="ag-core" cx="50%" cy="50%" r="50%">
              <stop offset="60%" stopColor="rgb(var(--gold-3-rgb) / 0.0)" />
              <stop offset="100%" stopColor="rgb(var(--gold-3-rgb) / 0.55)" />
            </radialGradient>
            <clipPath id="ag-clip">
              <circle r="46" />
            </clipPath>
            <filter id="ag-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="6" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <rect width={W} height={H} fill="url(#ag-bg)" />
          <ellipse cx={CX} cy={CY} rx={RING1.rx} ry={RING1.ry} className="atlas-graph-orbit" />
          <ellipse cx={CX} cy={CY} rx={RING2.rx} ry={RING2.ry} className="atlas-graph-orbit is-far" />

          {/* пух: от соседа к его соседям */}
          <g key={`seeds-${center.id}`} className="atlas-graph-seeds">
            {layout.placed
              .filter((p) => p.ring === 2)
              .map((p, i) => {
                const parent = pos.get(p.parent!)!
                return (
                  <path
                    key={p.node.id}
                    d={`M${parent.x},${parent.y} Q${(parent.x + p.x) / 2 + (p.y - parent.y) * 0.12},${(parent.y + p.y) / 2 - (p.x - parent.x) * 0.12} ${p.x},${p.y}`}
                    pathLength={1}
                    className={`atlas-graph-fluff${dim(p.node.id, p.parent) ? ' is-dim' : ''}`}
                    style={{ animationDelay: `${0.35 + i * 0.006}s` }}
                  />
                )
              })}
          </g>

          {/* стебли: от центра к соседям */}
          <g key={`stems-${center.id}`}>
            {layout.placed
              .filter((p) => p.ring === 1)
              .map((p, i) => {
                const l = p.link!
                const kind = l.in && l.out ? 'both' : l.out ? 'out' : 'in'
                const bend = 0.18
                return (
                  <path
                    key={p.node.id}
                    d={`M${CX},${CY} Q${(CX + p.x) / 2 + (p.y - CY) * bend},${(CY + p.y) / 2 - (p.x - CX) * bend} ${p.x},${p.y}`}
                    pathLength={1}
                    className={`atlas-graph-stem is-${kind}${dim(p.node.id) ? ' is-dim' : ''}${hover === p.node.id ? ' is-hot' : ''}`}
                    style={{ strokeWidth: 0.8 + Math.min(4, Math.sqrt(l.weight) * 1.2), animationDelay: `${i * 0.018}s` }}
                  />
                )
              })}
          </g>

          {/* узлы */}
          {layout.placed.map((p) => {
            const color = colorOf(p.node)
            const right = Math.cos(p.angle) >= 0
            return (
              <g
                key={p.node.id}
                className={`atlas-graph-node ring-${p.ring}${dim(p.node.id, p.parent) ? ' is-dim' : ''}`}
                style={{ transform: `translate(${p.x}px, ${p.y}px)` }}
                onMouseEnter={() => setHover(p.node.id)}
                onMouseLeave={() => setHover(null)}
                onClick={() => p.ring !== 0 && focus(p.node.id)}
                tabIndex={p.ring === 0 ? -1 : 0}
                onKeyDown={(e) => e.key === 'Enter' && p.ring !== 0 && focus(p.node.id)}
                role={p.ring === 0 ? undefined : 'button'}
                aria-label={label(p.node)}
              >
                {p.ring === 0 ? (
                  <>
                    <circle r="64" fill="url(#ag-core)" className="atlas-graph-halo" />
                    <circle r="48" fill="rgb(var(--bg-1-rgb))" stroke={color} strokeWidth="3" filter="url(#ag-glow)" />
                    {p.node.image ? (
                      <image href={p.node.image} x="-46" y="-46" width="92" height="92" preserveAspectRatio="xMidYMid slice" clipPath="url(#ag-clip)" />
                    ) : (
                      <text className="atlas-graph-initial" dy="0.35em">
                        {label(p.node).slice(0, 1)}
                      </text>
                    )}
                    <text className="atlas-graph-title" y="76">
                      {label(p.node)}
                    </text>
                  </>
                ) : p.ring === 1 ? (
                  <>
                    <circle r={p.r + 5} className="atlas-graph-ring" stroke={color} />
                    <circle r={p.r} fill={color} className="atlas-graph-dot" />
                    {Math.abs(Math.cos(p.angle)) < 0.36 ? (
                      // у верхушки и низа кольца подписи сбоку наезжают друг на друга — ставим над / под узлом
                      <text
                        className="atlas-graph-label"
                        y={(Math.sin(p.angle) < 0 ? -1 : 1) * (p.r + [10, 27, 44][(p.i ?? 0) % 3]) + (Math.sin(p.angle) < 0 ? 0 : 10)}
                        textAnchor="middle"
                      >
                        {label(p.node)}
                      </text>
                    ) : (
                      <text
                        className="atlas-graph-label"
                        x={right ? p.r + 9 : -(p.r + 9)}
                        dy="0.35em"
                        textAnchor={right ? 'start' : 'end'}
                      >
                        {label(p.node)}
                      </text>
                    )}
                  </>
                ) : (
                  <>
                    <circle r={p.r + 6} fill="transparent" />
                    <circle r={p.r} fill={color} className="atlas-graph-seed" />
                    {hover === p.node.id && (
                      <text className="atlas-graph-label is-seed" x={right ? 10 : -10} dy="0.35em" textAnchor={right ? 'start' : 'end'}>
                        {label(p.node)}
                      </text>
                    )}
                  </>
                )}
              </g>
            )
          })}
        </svg>

        {hovered && hovered.ring === 1 && quoteOf(hovered.link) && (
          <div className="atlas-graph-tip">
            <b>{label(hovered.node)}</b>
            <span>{quoteOf(hovered.link)}</span>
          </div>
        )}

        <div className="atlas-graph-legend">
          <span className="is-out">ссылается</span>
          <span className="is-in">упоминается в</span>
          <span className="is-both">взаимно</span>
          {layout.hidden > 0 && <em>ещё {layout.hidden} связей — в списке справа</em>}
        </div>
      </div>
      )}

      <aside className="atlas-graph-side" data-tour="graph-side">
        <label className="atlas-graph-search">
          <Search aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти статью…" />
          {found.length > 0 && (
            <ul>
              {found.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => focus(n.id)}>
                    <i style={{ background: colorOf(n) }} />
                    {label(n)}
                    <small>{n.degree}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </label>

        <article className="atlas-graph-card">
          {center.image && <img src={center.image} alt="" loading="lazy" />}
          <span className="atlas-graph-chip" style={{ borderColor: colorOf(center), color: colorOf(center) }}>
            {center.group ?? 'Статья'}
          </span>
          <h3 className="gold-text">{label(center)}</h3>
          {center.name_ru && <div className="atlas-graph-en">{center.name}</div>}
          {(center.summary || center.summary_ru) && <p>{pick(center.summary_ru, center.summary ?? '')}</p>}
          <div className="atlas-graph-actions">
            {(center.lore || center.place) && (
              <button
                type="button"
                className="atlas-btn"
                onClick={() => (center.lore ? set({ tab: 'lore', section: center.lore, node: null }) : set({ article: center.place! }))}
              >
                <BookOpen aria-hidden="true" /> Читать
              </button>
            )}
            {center.place && (
              <button type="button" className="atlas-btn is-ghost" onClick={() => set({ tab: 'map', place: center.place!, node: null })}>
                <MapPin aria-hidden="true" /> На карте
              </button>
            )}
            {center.events > 0 && (
              <button
                type="button"
                className="atlas-btn is-ghost"
                onClick={() => set({ tab: 'timeline', link: center.title, year: null, era: null, q: null, node: null })}
              >
                <Hourglass aria-hidden="true" /> {center.events} в хронологии
              </button>
            )}
          </div>
        </article>

        <MentionList title="Упоминается в" items={centerLinks.incoming} dir="in" pick={pick} label={label} colorOf={colorOf} onPick={focus} />
        <MentionList title="Ссылается на" items={centerLinks.outgoing} dir="out" pick={pick} label={label} colorOf={colorOf} onPick={focus} />
      </aside>
    </div>
  )
}

function MentionList({
  title,
  items,
  dir,
  pick,
  label,
  colorOf,
  onPick,
}: {
  title: string
  items: Link[]
  dir: 'in' | 'out'
  pick: <T>(ru: T | null | undefined, en: T) => T
  label: (n: GraphNode) => string
  colorOf: (n: GraphNode) => string
  onPick: (id: string) => void
}) {
  const [all, setAll] = useState(false)
  if (!items.length) return null
  const shown = all ? items : items.slice(0, 8)
  return (
    <section className="atlas-graph-list">
      <h4>
        {title} <small>{items.length}</small>
      </h4>
      <ul>
        {shown.map((l) => {
          const e = l[dir]!
          const quote = pick(e.quote_ru, e.quote ?? '')
          return (
            <li key={l.node.id}>
              <button type="button" onClick={() => onPick(l.node.id)}>
                <span className="atlas-graph-list-name">
                  <i style={{ background: colorOf(l.node) }} />
                  {label(l.node)}
                  {e.weight > 1 && <small>×{e.weight}</small>}
                </span>
                {quote && <span className="atlas-graph-quote">{quote}</span>}
              </button>
            </li>
          )
        })}
      </ul>
      {items.length > 8 && (
        <button type="button" className="atlas-graph-more" onClick={() => setAll((v) => !v)}>
          {all ? 'Свернуть' : `Показать все ${items.length}`}
        </button>
      )}
    </section>
  )
}
