/**
 * Глобус: где карта на планете и какого она размера. Карту тянут вверх и вниз — меняется широта, за край — размер;
 * вбок и мимо карты — шар крутится. Меняется на лету только шар, наверх уходит итог — когда отпустили.
 */
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

import { latitudeRange, latWord } from './climate'
import { edges, fitSpan, halfLon, kmOfShare, project, pullEdge, tiltOf, unproject, type Edge, type Span, type View } from './globe'
import { GlobeGL } from './globeGL'
import { fmtKm } from './relief'
import { canvas2d, screenDpr } from '../../../lib/canvas'

/** Картина карты из движка: нарисовать в холст и узнать, что она поменялась */
export interface MapPicture {
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
  subscribe: (fn: () => void) => () => void
}

type Drag =
  // off — насколько ручка в стороне от края: край не прыгает к мыши
  | { t: 'edge'; edge: Edge; off: { lat: number; lon: number } }
  // any — взяли карту, но ещё не ясно, вверх её тянут или вбок
  | { t: 'any' | 'spin' | 'move'; x: number; y: number; lat: number; spin: number; center: number }

/** половина ручки и сколько вокруг неё ловит мышь, px */
const KNOB = 5
const GRAB = 14
/** ручки мелкой карты стоят не ближе этого к её середине, px */
const APART = 20
const CURSOR: Record<Edge, string> = { top: 'ns-resize', bottom: 'ns-resize', left: 'ew-resize', right: 'ew-resize' }

export function PlanetGlobe({
  value,
  aspect,
  picture,
  onChange,
}: {
  value: Span
  aspect: number
  picture: MapPicture
  onChange: (s: Span, resized: boolean) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const ball = useRef<HTMLCanvasElement>(null)
  const over = useRef<HTMLCanvasElement>(null)
  const gl = useRef<GlobeGL | null>(null)
  const [draft, setDraft] = useState<Span | null>(null)
  const { share, center } = value
  const now = useRef<Span>(value)
  const view = useRef<View>({ spin: -0.9, tilt: tiltOf(value) })
  /** куда шар доезжает сам; пока тянут — стоит */
  const goal = useRef({ spin: 0 })
  const drag = useRef<Drag | null>(null)
  const raf = useRef(0)

  /** радиус шара в css-пикселях */
  const radius = () => box.current!.clientWidth / 2 - 10

  const frame = useRef<() => void>(() => {})
  frame.current = () => {
    raf.current = 0
    const el = box.current
    const c = over.current
    if (!el || !c || !gl.current) return
    const v = view.current
    const s = now.current
    if (!drag.current) {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const aim = { spin: goal.current.spin, tilt: tiltOf(s) }
      let far = false
      for (const k of ['spin', 'tilt'] as const) {
        const d = aim[k] - v[k]
        if (calm || Math.abs(d) < 0.002) v[k] = aim[k]
        else {
          v[k] += d * 0.14
          far = true
        }
      }
      if (far) wake()
    }
    const dpr = screenDpr()
    const size = Math.round(el.clientWidth * dpr)
    for (const x of [ball.current!, c]) if (x.width !== size) x.width = x.height = size
    const r = radius()
    gl.current.draw(s, v, aspect, r * dpr)
    const ctx = c.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, size, size)
    const mid = el.clientWidth / 2
    const css = getComputedStyle(el)
    ctx.strokeStyle = ctx.fillStyle = css.getPropertyValue('--gold-4').trim() || '#f0d68a'
    ctx.lineWidth = 1.5
    // рамка карты: только видимая сторона шара
    const w = halfLon(s.share, aspect)
    const [top, bottom] = [(s.center + s.share) * (Math.PI / 2), (s.center - s.share) * (Math.PI / 2)]
    const N = 48
    ctx.beginPath()
    for (const at of [
      (t: number) => [top, -w + 2 * w * t],
      (t: number) => [bottom, -w + 2 * w * t],
      (t: number) => [bottom + (top - bottom) * t, -w],
      (t: number) => [bottom + (top - bottom) * t, w],
    ]) {
      let pen = false
      for (let i = 0; i <= N; i++) {
        const [lat, lon] = at(i / N)
        const [x, y, z] = project(lat, lon, v)
        if (z < 0) pen = false
        else {
          if (pen) ctx.lineTo(mid + x * r, mid - y * r)
          else ctx.moveTo(mid + x * r, mid - y * r)
          pen = true
        }
      }
    }
    ctx.stroke()
    for (const [x, y] of Object.values(knobs())) ctx.fillRect(x - KNOB, y - KNOB, KNOB * 2, KNOB * 2)
  }
  const wake = useCallback(() => {
    if (!raf.current) raf.current = requestAnimationFrame(() => frame.current())
  }, [])

  /** видимые ручки, px от угла холста */
  const knobs = () => {
    const mid = box.current!.clientWidth / 2
    const r = radius()
    const out: Partial<Record<Edge, [number, number]>> = {}
    const [mx, my] = project(now.current.center * (Math.PI / 2), 0, view.current)
    for (const [k, [lat, lon]] of Object.entries(edges(now.current, aspect)) as [Edge, [number, number]][]) {
      const [x, y, z] = project(lat, lon, view.current)
      if (z <= -0.05) continue
      const [dx, dy] = [(x - mx) * r, (my - y) * r]
      const far = Math.max(1, APART / Math.max(1, Math.hypot(dx, dy)))
      out[k] = [mid + mx * r + dx * far, mid - my * r + dy * far]
    }
    return out
  }

  useEffect(() => {
    try {
      gl.current = new GlobeGL(ball.current!)
    } catch {
      return
    }
    const [pic, ctx] = canvas2d(1024, Math.round(1024 / aspect))
    const snap = () => {
      picture.draw(ctx, pic.width, pic.height)
      gl.current?.setMap(pic)
      wake()
    }
    snap()
    const off = picture.subscribe(snap)
    const ro = new ResizeObserver(wake)
    ro.observe(box.current!)
    return () => {
      off()
      ro.disconnect()
      cancelAnimationFrame(raf.current)
      raf.current = 0
      gl.current?.dispose()
      gl.current = null
    }
  }, [picture, aspect, wake])

  // место поменяли снаружи (бросок, ширина в км) — шар поворачивается к карте
  useEffect(() => {
    if (drag.current) return
    now.current = { share, center }
    goal.current.spin = 0
    wake()
  }, [share, center, wake])

  const show = (s: Span) => {
    now.current = s
    setDraft(s)
    wake()
  }
  const commit = () => {
    const s = now.current
    setDraft(null)
    if (s.share !== share || s.center !== center) onChange(s, s.share !== share)
  }

  const at = (e: PointerEvent) => {
    const b = box.current!.getBoundingClientRect()
    const [x, y] = [e.clientX - b.left, e.clientY - b.top]
    const mid = b.width / 2
    const r = radius()
    const p = unproject((x - mid) / r, (mid - y) / r, view.current)
    const near = (Object.entries(knobs()) as [Edge, [number, number]][])
      .map(([k, [kx, ky]]) => ({ k, d: Math.hypot(kx - x, ky - y) }))
      .filter((n) => n.d <= GRAB)
      .sort((a, b) => a.d - b.d)[0]
    const s = now.current
    const inside = p.hit && Math.abs(p.lat / (Math.PI / 2) - s.center) <= s.share && Math.abs(p.lon) <= halfLon(s.share, aspect)
    return { ...p, x, y, r, edge: near?.k ?? null, inside }
  }

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || drag.current) return
    const p = at(e)
    e.currentTarget.setPointerCapture(e.pointerId)
    if (p.edge) {
      const [lat, lon] = edges(now.current, aspect)[p.edge]
      drag.current = { t: 'edge', edge: p.edge, off: { lat: lat - p.lat, lon: lon - p.lon } }
    } else drag.current = { t: p.inside ? 'any' : 'spin', x: p.x, y: p.y, lat: p.lat, spin: view.current.spin, center: now.current.center }
  }
  const onPointerMove = (e: PointerEvent) => {
    const p = at(e)
    const d = drag.current
    if (!d) {
      box.current!.style.cursor = p.edge ? CURSOR[p.edge] : p.inside ? 'move' : 'grab'
      return
    }
    if (d.t === 'edge') return show(pullEdge(d.edge, now.current, { lat: p.lat + d.off.lat, lon: p.lon + d.off.lon }, aspect))
    if (d.t === 'any') {
      const [dx, dy] = [Math.abs(p.x - d.x), Math.abs(p.y - d.y)]
      if (Math.max(dx, dy) < 4) return
      d.t = dy >= dx ? 'move' : 'spin'
    }
    if (d.t === 'move') show(fitSpan({ share: now.current.share, center: d.center + (p.lat - d.lat) / (Math.PI / 2) }))
    else {
      view.current.spin = goal.current.spin = d.spin + (p.x - d.x) / p.r
      wake()
    }
  }
  const onPointerUp = () => {
    if (!drag.current) return
    drag.current = null
    // полный оборот — не наматываем
    const turn = Math.round(goal.current.spin / (2 * Math.PI)) * 2 * Math.PI
    goal.current.spin -= turn
    view.current.spin -= turn
    commit()
    wake()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const s = now.current
    const step: Record<string, () => void> = {
      ArrowUp: () => show(fitSpan({ ...s, center: s.center + 0.05 })),
      ArrowDown: () => show(fitSpan({ ...s, center: s.center - 0.05 })),
      ArrowLeft: () => (goal.current.spin -= 0.3),
      ArrowRight: () => (goal.current.spin += 0.3),
      '+': () => show(fitSpan({ ...s, share: s.share + 0.05 })),
      '=': () => show(fitSpan({ ...s, share: s.share + 0.05 })),
      '-': () => show(fitSpan({ ...s, share: s.share - 0.05 })),
    }
    if (!step[e.key] || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    e.stopPropagation()
    step[e.key]()
    commit()
    wake()
  }

  const s = draft ?? value
  const [north, south] = latitudeRange({ latitude: 'globe', ...s })
  const range = s.share >= 1 ? 'от полюса до полюса' : `${latWord(north)} — ${latWord(south)}`
  return (
    <div className="wm-globe">
      <div
        ref={box}
        className="wm-globe-ball"
        role="slider"
        tabIndex={0}
        aria-label="Широта карты на планете"
        aria-orientation="vertical"
        aria-valuemin={-90}
        aria-valuemax={90}
        aria-valuenow={Math.round(s.center * 90)}
        aria-valuetext={range}
        title="Тяните карту вверх и вниз, за край — размер, вбок — крутить"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <canvas ref={ball} />
        <canvas ref={over} />
      </div>
      <p>
        <span>{range}</span>
        {s.share !== share && <span>{fmtKm(kmOfShare(s.share, aspect))}</span>}
      </p>
    </div>
  )
}
