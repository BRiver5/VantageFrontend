/**
 * Хронология квеста: граф сцен с развилками и финалами, как схема глав в Detroit.
 * Щелчок по сцене — её текст, люди и бой ниже графа; наведение на финал подсвечивает пути к нему.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Compass, Crown, Flag, MessageCircle, Swords } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { SceneKind, TimelineEnding, TimelineScene } from '../../api/quests'
import type { QuestGraph } from './NodeDetail'
import { ancestors, layoutTimeline, type Pt } from './timelineLayout'

const NODE_W = 172
const NODE_H = 58
const GAP_X = 28
const GAP_Y = 84

export const KIND_ICON: Record<SceneKind, LucideIcon> = { social: MessageCircle, explore: Compass, combat: Swords, finale: Crown }
export const KIND_LABEL: Record<SceneKind, string> = { social: 'Разговор', explore: 'Исследование', combat: 'Бой', finale: 'Развязка' }

/** Ломаная через зазор между слоями: вниз, скос 45°, по горизонтали посередине зазора, скос, вниз */
function gapLine(a: Pt, b: Pt): Pt[] {
  const mid = (a.y + b.y) / 2
  const dx = b.x - a.x
  if (Math.abs(dx) < 1) return [a, b]
  const s = Math.sign(dx)
  const h = Math.max(0, Math.min(10, Math.abs(dx) / 2, (b.y - a.y) / 2 - 2))
  return [a, { x: a.x, y: mid - h }, { x: a.x + s * h, y: mid }, { x: b.x - s * h, y: mid }, { x: b.x, y: mid + h }, b]
}

/** SVG-путь по маршруту: ломаные в зазорах, прямые сквозь опоры (верх и низ одного слоя) */
function routePath(pts: Pt[], pad: number): string {
  const p = pts.map((q) => ({ x: q.x + pad, y: q.y + pad }))
  let d = `M${p[0].x},${p[0].y}`
  for (let i = 1; i < p.length; i++) {
    const seg = i % 2 === 1 ? gapLine(p[i - 1], p[i]).slice(1) : [p[i]]
    for (const q of seg) d += ` L${q.x},${q.y}`
  }
  return d
}

/** Точка подписи — на горизонтали первого зазора, посередине между концами */
function labelPoint(pts: Pt[], pad: number): [number, number] {
  return [(pts[0].x + pts[1].x) / 2 + pad, (pts[0].y + pts[1].y) / 2 + pad]
}

type Node = { kind: 'scene'; s: TimelineScene } | { kind: 'end'; e: TimelineEnding }

export function Timeline({ quest, selected, onSelect }: { quest: Pick<QuestGraph, 'timeline' | 'places'>; selected: string; onSelect: (id: string) => void }) {
  const { scenes, endings, edges, start } = quest.timeline
  const [hover, setHover] = useState<string | null>(null)
  const layout = useMemo(
    () =>
      layoutTimeline(
        start,
        scenes.map((s) => s.id),
        endings.map((e) => e.id),
        edges,
        { nodeW: NODE_W, nodeH: NODE_H, gapX: GAP_X, gapY: GAP_Y },
      ),
    [start, scenes, endings, edges],
  )
  const byId = useMemo(() => {
    const m = new Map<string, Node>()
    for (const s of scenes) m.set(s.id, { kind: 'scene', s })
    for (const e of endings) m.set(e.id, { kind: 'end', e })
    return m
  }, [scenes, endings])
  const lit = useMemo(() => (hover && byId.get(hover)?.kind === 'end' ? ancestors(hover, edges) : null), [hover, edges, byId])
  const place = (key: string) => quest.places.find((p) => p.key === key)?.name ?? ''

  const pad = 12
  const labels = useMemo(() => {
    // подписи одного зазора — по x слева направо, раздвинуты на свою ширину и снова отцентрованы
    const all = edges.flatMap((e, i) => {
      const route = layout.routes[i]
      if (!e.choice || !route || route.length < 2) return []
      const [x, y] = labelPoint(route, pad)
      return [{ i, x, y, w: Math.min(132, e.choice.length * 6) + 12 }]
    })
    const rows = new Map<number, typeof all>()
    for (const l of all) rows.set(Math.round(l.y), [...(rows.get(Math.round(l.y)) ?? []), l])
    for (const row of rows.values()) {
      row.sort((a, b) => a.x - b.x)
      const before = row.reduce((s, l) => s + l.x, 0)
      for (let k = 1; k < row.length; k++) row[k].x = Math.max(row[k].x, row[k - 1].x + (row[k - 1].w + row[k].w) / 2 + 4)
      const shift = (before - row.reduce((s, l) => s + l.x, 0)) / row.length
      for (const l of row) l.x += shift
    }
    return new Map(all.map((l) => [l.i, l]))
  }, [edges, layout])
  // схема шире экрана: выбранная сцена посередине
  const box = useRef<HTMLDivElement>(null)
  const at = layout.nodes.get(selected)?.x
  useEffect(() => {
    if (box.current && at != null) box.current.scrollLeft = pad + at + NODE_W / 2 - box.current.clientWidth / 2
  }, [at])
  return (
    <div className="qb-tl" ref={box} role="group" aria-label="Хронология квеста">
      <div className="qb-tl-canvas" style={{ width: layout.width + pad * 2, height: layout.height + pad * 2 }}>
        <svg className="qb-tl-edges" width={layout.width + pad * 2} height={layout.height + pad * 2} aria-hidden="true">
          {edges.map((e, i) => {
            const route = layout.routes[i]
            if (!route || route.length < 2) return null
            const d = routePath(route, pad)
            const on = lit ? lit.has(e.from) && lit.has(e.to) : selected === e.from || selected === e.to
            const dim = lit && !on
            return (
              <path
                key={i}
                d={d}
                className={`qb-tl-edge${e.requires.length ? ' is-cond' : ''}${e.twist ? ' is-twist' : ''}${on ? ' is-on' : ''}${dim ? ' is-dim' : ''}`}
              />
            )
          })}
        </svg>
        {edges.map((e, i) => {
          if (!e.choice) return null
          const label = labels.get(i)
          if (!label) return null
          const { x, y } = label
          const on = lit ? lit.has(e.from) && lit.has(e.to) : selected === e.from
          return (
            <span
              key={i}
              className={`qb-tl-choice${e.twist ? ' is-twist' : ''}${on ? ' is-on' : ''}${lit && !on ? ' is-dim' : ''}`}
              style={{ left: x, top: y }}
              title={e.requires.length ? `Только если раньше: ${(e.needs?.length ? e.needs.map((n) => n.label) : e.requires).join(', ')}` : undefined}
            >
              {e.choice}
            </span>
          )
        })}
        {[...layout.nodes.values()].map((n) => {
          const node = byId.get(n.id)
          if (!node) return null
          const isEnd = node.kind === 'end'
          const Icon = isEnd ? Flag : KIND_ICON[node.s.kind]
          const twist = isEnd ? node.e.twist : node.s.twist
          const cls = [
            'qb-tl-node',
            isEnd ? `is-end is-${node.e.reward}` : `is-${node.s.kind}`,
            twist ? 'is-twist' : '',
            selected === n.id ? 'is-sel' : '',
            lit && !lit.has(n.id) ? 'is-dim' : '',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <button
              key={n.id}
              type="button"
              className={cls}
              style={{ left: pad + n.x, top: pad + n.y, width: NODE_W, height: NODE_H }}
              onClick={() => onSelect(n.id)}
              onMouseEnter={() => setHover(n.id)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(n.id)}
              onBlur={() => setHover(null)}
              aria-pressed={selected === n.id}
            >
              <Icon aria-hidden="true" />
              <span className="qb-tl-node-text">
                <b>{isEnd ? node.e.title : node.s.title}</b>
                <small>{isEnd ? node.e.reward_label : place(node.s.at)}</small>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
