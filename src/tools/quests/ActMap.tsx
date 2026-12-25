/**
 * Ход акта схемой в узкой колонке: сцены рядами сверху вниз, стрелки показывают, что куда ведёт.
 * Щелчок переносит к сцене, наведение подсвечивает её входы и выходы. Подписи путей – на большой схеме и справа.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, Flag } from 'lucide-react'
import type { QuestGraph } from './NodeDetail'
import { KIND_ICON } from './Timeline'
import { layoutTimeline, type Pt } from './timelineLayout'

/** Две сцены в ряд и коридоры для длинных стрелок помещаются в колонку акта */
export const ACT_MAP = { nodeW: 120, nodeH: 52, gapX: 8, gapY: 30, maxRow: 2, laneW: 2, bundle: true }
const PAD = 3

/** Плавная линия: у каждой стрелки свой изгиб, поэтому в одном зазоре они не сливаются */
function curve(pts: Pt[]): string {
  let d = `M${pts[0].x},${pts[0].y}`
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    const mid = (a.y + b.y) / 2
    d += i % 2 ? ` C${a.x},${mid} ${b.x},${mid} ${b.x},${b.y}` : ` L${b.x},${b.y}`
  }
  return d
}

export function ActMap({ timeline, now, done, onGo }: { timeline: QuestGraph['timeline']; now: string; done: string[]; onGo: (id: string) => void }) {
  const { scenes, endings, edges, start } = timeline
  const [over, setOver] = useState('')
  const arrow = useId()
  const box = useRef<HTMLDivElement>(null)
  const map = useMemo(
    () =>
      layoutTimeline(
        start,
        scenes.map((s) => s.id),
        endings.map((e) => e.id),
        edges,
        ACT_MAP,
      ),
    [start, scenes, endings, edges],
  )
  const lit = over || now
  const width = map.width + PAD * 2
  const height = map.height + PAD * 2

  // длинная схема: сцена перед глазами не уходит за край колонки
  const y = map.nodes.get(now)?.y
  useEffect(() => {
    const e = box.current
    if (e && y != null) e.scrollTo({ top: y + ACT_MAP.nodeH / 2 - e.clientHeight / 2, behavior: 'smooth' })
  }, [y])

  const node = (id: string, title: string, kind: string, Icon: typeof Flag) => {
    const at = map.nodes.get(id)!
    const passed = done.includes(id)
    const Mark = passed ? Check : Icon
    return (
      <li key={id}>
        <button
          type="button"
          className={`qb-map-node is-${kind}${now === id ? ' is-on' : ''}${passed ? ' is-done' : ''}`}
          style={{ left: at.x + PAD, top: at.y + PAD, width: ACT_MAP.nodeW, height: ACT_MAP.nodeH }}
          aria-current={now === id ? 'step' : undefined}
          title={title}
          onClick={() => onGo(id)}
          onMouseEnter={() => setOver(id)}
          onMouseLeave={() => setOver('')}
          onFocus={() => setOver(id)}
          onBlur={() => setOver('')}
        >
          <Mark aria-hidden="true" />
          <span>{title}</span>
        </button>
      </li>
    )
  }

  return (
    <div className="qb-map" ref={box}>
      <div className="qb-map-canvas" style={{ width, height }}>
        <svg width={width} height={height} aria-hidden="true">
          <defs>
            {['', 'is-on'].map((k) => (
              <marker
                key={k}
                id={arrow + k}
                className={`qb-map-arrow ${k}`}
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="8"
                markerHeight="8"
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <path d="M0,0 L8,4 L0,8 Z" />
              </marker>
            ))}
          </defs>
          {/* подсвеченные рисуются последними, поверх остальных */}
          {edges
            .map((e, i) => ({ i, on: e.from === lit ? 'is-on' : '', near: e.to === lit }))
            .sort((a, b) => a.on.length - b.on.length)
            .map(({ i, on, near }) => (
              <path
                key={i}
                className={`qb-map-edge ${on || (near ? 'is-in' : '')}`}
                d={curve(map.routes[i].map((p) => ({ x: p.x + PAD, y: p.y + PAD })))}
                markerEnd={`url(#${arrow}${on})`}
              />
            ))}
        </svg>
        <ol>
          {scenes.map((s) => node(s.id, s.title, s.kind, KIND_ICON[s.kind]))}
          {endings.map((e) => node(e.id, e.title, `end is-${e.reward}`, Flag))}
        </ol>
      </div>
    </div>
  )
}
