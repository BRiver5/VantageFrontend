/**
 * Виджет «Область»: воксельный рисунок с подвешенной камеры.
 * Камера висит спереди-сверху и смотрит вниз под углом, оси сетки параллельны краям
 * картинки (никакого поворота сцены). Область — полупрозрачными кубиками: купол,
 * полуконус, столб цилиндра…; касание — серый человечек касается золотого;
 * дальняя цель — дуга от заклинателя к цели с расстоянием.
 */
import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { Spell } from '../../api'
import { areaTitle, spellAreaSpec, spellReach, type Reach } from './spellAreaGeometry'
import { areaHeightFt, voxelScene } from './spellAreaVoxels'
import { box, Canvas, DEFAULT_VIEW, figure, floor, PITCH, PITCH_MAX, PITCH_MIN, pts, type Face, type Pt, type View } from './spellAreaCanvas'
import { Button } from '../../ui/kit'

export type { View } from './spellAreaCanvas'

/* ---------- сцены ---------- */

function areaScene(spell: Pick<Spell, 'range' | 'description' | 'mechanics'>, view: View) {
  const spec = spellAreaSpec(spell)
  const heightFt = areaHeightFt(spec, spell)
  const scene = voxelScene(spec, heightFt)
  const maxH = Math.max(1.3, ...scene.columns.map((col) => col.h))

  // длинную линию/стену разрываем посередине: начало, разрыв с длиной, конец
  const xs = scene.columns.map((col) => col.x)
  const lx0 = Math.min(...xs)
  const len = Math.max(...xs) - lx0 + 1
  const broken = (spec.shape === 'line' || spec.shape === 'wall') && len > BREAK_OVER
  if (broken) {
    const cut = len - 2 * BREAK_KEEP
    scene.columns = scene.columns
      .filter((col) => col.x < lx0 + BREAK_KEEP || col.x >= lx0 + len - BREAK_KEEP)
      .map((col) => (col.x >= lx0 + len - BREAK_KEEP ? { ...col, x: col.x - cut + BREAK_GAP } : col))
    scene.cols = scene.cols - cut + BREAK_GAP
  }

  const c = new Canvas({ x0: 0, x1: scene.cols, y0: 0, y1: scene.rows, z1: maxH }, view)
  if (broken) {
    const gx0 = lx0 + BREAK_KEEP
    const gx1 = gx0 + BREAK_GAP
    floor(c, 0, 0, gx0, scene.rows)
    floor(c, gx1, 0, scene.cols - gx1, scene.rows)
    const cy = scene.rows / 2
    const [a, b] = [c.p(gx0 + 0.15, cy, 0), c.p(gx1 - 0.15, cy, 0)]
    c.add(Infinity, <line key="gapline" className="iso-gap" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />)
    const [mx, my] = c.p((gx0 + gx1) / 2, cy, maxH / 2)
    c.labels.push({ x: mx, y: my, text: `${spec.sizeFt} фт`, pill: true })
  } else floor(c, 0, 0, scene.cols, scene.rows)

  // воксели: рисуем только внешние грани объёма — иначе стекло мутнеет
  const height = new Map<string, number>()
  for (const col of scene.columns) height.set(`${col.x},${col.y}`, col.h)
  const filled = (x: number, y: number, z: number) => (height.get(`${x},${y}`) ?? 0) > z
  for (const col of scene.columns) {
    for (let z = 0; z < col.h; z++) {
      const top = Math.min(col.h, z + 1)
      const faces: Face[] = []
      if (!filled(col.x - 1, col.y, z)) faces.push('xn')
      if (!filled(col.x + 1, col.y, z)) faces.push('xp')
      if (!filled(col.x, col.y - 1, z)) faces.push('yn')
      if (!filled(col.x, col.y + 1, z)) faces.push('yp')
      if (top >= col.h) faces.push('zp')
      box(c, [col.x, col.y, z, col.x + 1, col.y + 1, top], 'vx', faces, false)
    }
  }

  if (scene.caster) {
    const [x, y] = scene.caster
    const directional = spec.shape !== 'sphere' && spec.shape !== 'emanation' && spec.shape !== 'cylinder'
    figure(c, x, y, directional ? 'x+' : 'y+', 'grey')
  }
  const showPoint = !!scene.point && (spec.shape === 'sphere' || spec.shape === 'emanation')
  if (scene.point && showPoint) {
    const [px, py] = scene.point
    const ring: Pt[] = []
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      ring.push(c.p(px + Math.cos(a) * 0.4, py + Math.sin(a) * 0.4, 0.01))
    }
    const [sx, sy] = c.p(px, py, 0)
    c.add(c.depth(px, py, 0), (
      <g key="pt" className="iso-point">
        <polygon points={pts(ring)} />
        <circle cx={sx} cy={sy} r={2.6} />
      </g>
    ))
  }

  return { c, caption: areaTitle(spec, heightFt) }
}

/** линия длиннее — рвём посередине: по краям BREAK_KEEP кубиков, между ними разрыв */
const BREAK_OVER = 8
const BREAK_KEEP = 3
const BREAK_GAP = 2

/** ближе — рисуем в масштабе клеток, дальше — дугой с числом */
const NEAR_FT = 30

function reachScene(reach: Reach, view: View) {
  if (reach.kind === 'touch') {
    const c = new Canvas({ x0: 0, x1: 3, y0: 0, y1: 1, z1: 1.3 }, view)
    floor(c, 0, 0, 3, 1)
    figure(c, 0, 0, 'x+', 'grey', 0.62)
    figure(c, 1, 0, 'x-', 'gold')
    return { c, caption: 'Касание' }
  }

  const near = reach.kind === 'ranged' && reach.feet <= NEAR_FT
  const gap = near ? Math.max(1, Math.round(reach.feet / 5)) : 4
  const label = reach.kind === 'ranged' ? `${reach.feet.toLocaleString('ru-RU')} фт` : reach.kind === 'sight' ? 'в пределах видимости' : 'без ограничений'
  const tx = gap
  const c = new Canvas({ x0: 0, x1: tx + 1, y0: 0, y1: 1, z1: 1.3 + gap * 0.25 }, view)

  if (near) floor(c, 0, 0, gap + 1, 1)
  else {
    floor(c, 0, 0, 1, 1)
    floor(c, tx, 0, 1, 1)
    // пунктир по полу: «далеко»
    const [a, b] = [c.p(1, 0.5, 0), c.p(tx, 0.5, 0)]
    c.add(Infinity, <line key="gapline" className="iso-gap" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />)
  }
  figure(c, 0, 0, 'x+', 'grey', 0.34)
  figure(c, tx, 0, 'x-', 'gold')

  // дуга: от вытянутой руки к груди цели
  const fromX = 0.5 + 0.36
  const toX = tx + 0.5 - 0.14
  const z0 = 0.9
  const z1 = 0.85
  const peak = 1.25 + (toX - fromX) * (near ? 0.22 : 0.3)
  const path: Pt[] = []
  for (let i = 0; i <= 32; i++) {
    const t = i / 32
    const x = fromX + (toX - fromX) * t
    const z = z0 + (z1 - z0) * t + 4 * (peak - Math.max(z0, z1)) * t * (1 - t)
    path.push(c.p(x, 0.62, z))
  }
  const d = path.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')
  const end = path[path.length - 1]
  c.add(-Infinity, (
    <g key="arc" className="iso-arc">
      <path d={d} />
      <circle cx={end[0]} cy={end[1]} r={2.8} />
    </g>
  ))

  if (near) {
    // размерная линия у переднего края пола
    const [a, b] = [c.p(0.5, 1.35, 0), c.p(tx + 0.5, 1.35, 0)]
    const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    c.labels.push({ x: mx, y: my, text: label, pill: false })
    c.add(-Infinity, (
      <g key="dim" className="iso-dim">
        <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
        <line x1={a[0]} y1={a[1] - 4} x2={a[0]} y2={a[1] + 4} />
        <line x1={b[0]} y1={b[1] - 4} x2={b[0]} y2={b[1] + 4} />
      </g>
    ))
  } else {
    // число на дуге
    const [mx, my] = path[16]
    c.labels.push({ x: mx, y: my, text: label, pill: true })
  }

  const caption = reach.kind === 'ranged' ? `Дистанция ${label}` : reach.kind === 'sight' ? 'В пределах видимости' : 'Без ограничений'
  return { c, caption }
}

/* ---------- виджет ---------- */

const MAX_W = 380
const MAX_H = 300
const MAX_ZOOM = 2.6
/** у значков касания и дистанции подписи не должны раздуваться */
const MAX_ZOOM_REACH = 2.4
/** размер подписи на экране, px */
const LABEL_PX = 12

type SpellLike = Pick<Spell, 'range' | 'description' | 'mechanics'>

function buildScene(spell: SpellLike, view: View) {
  const spec = spellAreaSpec(spell)
  if (spec.shape !== 'single') return { kind: 'area' as const, ...areaScene(spell, view) }
  const reach = spellReach(spell)
  return reach ? { kind: 'reach' as const, ...reachScene(reach, view) } : null
}

interface Frame {
  x0: number
  y0: number
  x1: number
  y1: number
  zoom: number
}

/** рамка кадра с подписями: по одной сцене или по объединению нескольких ракурсов */
function frameOf(scenes: { c: Canvas }[], cap: number, maxW: number, maxH: number): Frame {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const { c } of scenes) {
    x0 = Math.min(x0, c.minX)
    y0 = Math.min(y0, c.minY)
    x1 = Math.max(x1, c.maxX)
    y1 = Math.max(y1, c.maxY)
  }
  const pad = 8
  ;[x0, y0, x1, y1] = [x0 - pad, y0 - pad, x1 + pad, y1 + pad]
  const fit = (w: number, h: number) => Math.min(cap, maxW / w, maxH / h)
  // подписи в экранных px: прикидываем масштаб без них, расширяем рамку и пересчитываем
  const z0 = fit(x1 - x0, y1 - y0)
  for (const { c } of scenes) {
    for (const l of c.labels) {
      const fs = LABEL_PX / z0
      const w = (l.text.length * 0.56 + 1.2) * fs
      const h = fs * 1.5
      const cy = l.pill ? l.y : l.y + fs * 1.3
      x0 = Math.min(x0, l.x - w / 2 - 2)
      x1 = Math.max(x1, l.x + w / 2 + 2)
      y0 = Math.min(y0, cy - h / 2 - 2)
      y1 = Math.max(y1, cy + h / 2 + 2)
    }
  }
  return { x0, y0, x1, y1, zoom: fit(x1 - x0, y1 - y0) }
}

/** ракурсы, по которым считается общий кадр вращаемой сцены — чтобы она не прыгала в размере */
const SAMPLE_VIEWS: View[] = [PITCH_MIN, PITCH, PITCH_MAX].flatMap((pitch) =>
  Array.from({ length: 8 }, (_, i) => ({ yaw: (i / 8) * Math.PI * 2, pitch })),
)

/**
 * compact — для боковой колонки статьи; size — явный размер (крупный просмотр).
 * Сцену можно вращать: тянуть мышью/пальцем — поворот и наклон, двойной клик — исходный ракурс.
 */
export function SpellArea({ spell, compact, size }: { spell: SpellLike; compact?: boolean; size?: [number, number] }) {
  const [view, setView] = useState<View>(DEFAULT_VIEW)
  const drag = useRef<{ x: number; y: number; v: View } | null>(null)
  const [maxW, maxH] = size ?? (compact ? [252, 190] : [MAX_W, MAX_H])

  const frame = useMemo(() => {
    const scenes = SAMPLE_VIEWS.map((v) => buildScene(spell, v)).filter((x): x is NonNullable<typeof x> => !!x)
    if (!scenes.length) return null
    return frameOf(scenes, scenes[0].kind === 'reach' ? MAX_ZOOM_REACH : MAX_ZOOM, maxW, maxH)
  }, [spell, maxW, maxH])
  const drawn = useMemo(() => buildScene(spell, view), [spell, view])
  if (!drawn || !frame) return null

  const { c, caption } = drawn
  const nodes = c.nodes()
  const { x0, y0, x1, y1, zoom } = frame
  const fs = LABEL_PX / zoom

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    // без этого перетаскивание выделяет текст страницы
    e.preventDefault()
    window.getSelection()?.removeAllRanges()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, v: view }
  }
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current
    if (!d) return
    // тянем вправо — передний край сцены уходит вправо
    const yaw = d.v.yaw - (e.clientX - d.x) * 0.012
    const pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, d.v.pitch + (e.clientY - d.y) * 0.008))
    setView({ yaw, pitch })
  }
  const onUp = () => {
    drag.current = null
  }
  const turned = view.yaw !== 0 || view.pitch !== PITCH

  return (
    <figure className={`spell-area${compact ? ' spell-area--compact' : ''}${size ? ' spell-area--large' : ''}`}>
      <svg
        className="spell-area-iso is-rotatable"
        viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`}
        width={Math.round((x1 - x0) * zoom)}
        height={Math.round((y1 - y0) * zoom)}
        role="img"
        aria-label={`${caption}. Потяните, чтобы повернуть`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onDoubleClick={() => setView(DEFAULT_VIEW)}
      >
        {nodes}
        {c.labels.map((l, i) => {
          const w = (l.text.length * 0.56 + 1.2) * fs
          const h = fs * 1.5
          const cy = l.pill ? l.y : l.y + fs * 1.3
          return (
            <g key={`lbl${i}`} className={l.pill ? 'iso-label' : 'iso-dim'}>
              {l.pill && <rect x={l.x - w / 2} y={cy - h / 2} width={w} height={h} rx={h / 2} />}
              <text x={l.x} y={cy} fontSize={fs} dominantBaseline="central">{l.text}</text>
            </g>
          )
        })}
      </svg>
      <figcaption>
        {caption}
        <small className="spell-area-hint">
          {turned ? (
            <Button variant="link" onClick={() => setView(DEFAULT_VIEW)}>
              вернуть ракурс
            </Button>
          ) : (
            'потяните, чтобы повернуть'
          )}
        </small>
      </figcaption>
    </figure>
  )
}
