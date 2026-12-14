/**
 * Грань крупным планом: здесь рисуют. Показывает грань с дизайном (как на кубике),
 * принимает мазки кисти, фигуры, выделение и перетаскивание слоёв.
 * Координаты слоёв — координаты грани (единица — вписанный радиус, y вверх).
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { polyPath, type P2 } from '../design/geom'
import { drawFace, hasEngraving, loadDesignFonts, paintCore, shapePath, type FaceLayout } from '../design/render'
import { numbersOf, uid, type Brush, type DiceDesign, type DieKind, type Layer, type Material, type ShapeLayer, type StrokeLayer } from '../design/types'
import type { LayerRef, Place } from './state'
import { findLayer, layersAt, updateLayer, withLayers } from './state'

export type Tool = 'select' | 'brush' | 'eraser' | 'shape' | 'glyph'
export type Symmetry = 'none' | 'mirror' | 'radial'

export interface ToolOpts {
  brush: Brush
  mode: Layer['mode']
  blend: Layer['blend']
  opacity: number
  /** материал новых слоёв: краска, металл, свечение */
  material: Material
  shape: ShapeLayer['shape']
  fill: ShapeLayer['fill']
  stroke: ShapeLayer['stroke']
  symmetry: Symmetry
}

interface Props {
  design: DiceDesign
  die: DieKind
  face: FaceLayout
  tool: Tool
  opts: ToolOpts
  place: Place
  selected: LayerRef | null
  onSelect: (ref: LayerRef | null) => void
  onChange: (d: DiceDesign, commit: boolean) => void
}

type Drag =
  | { kind: 'paint'; layer: StrokeLayer }
  | { kind: 'shape'; from: P2; layer: ShapeLayer }
  | { kind: 'move'; ref: LayerRef; from: P2; start: Layer }
  | { kind: 'scale'; ref: LayerRef; start: ShapeLayer }
  | { kind: 'rotate'; ref: LayerRef; start: ShapeLayer }

/** Сколько поворотов переводят грань саму в себя (для «симметрии по углам») */
function radialOrder(poly: P2[]): number {
  const fits = (n: number) => {
    const a = (Math.PI * 2) / n
    return poly.every(([x, y]) => {
      const rx = x * Math.cos(a) - y * Math.sin(a)
      const ry = x * Math.sin(a) + y * Math.cos(a)
      return poly.some(([px, py]) => Math.hypot(px - rx, py - ry) < 0.03)
    })
  }
  for (const n of [poly.length, 2]) if (n > 1 && fits(n)) return n
  return 1
}

function transformLayer(l: Layer, f: (p: P2) => P2, rotDeg: number, mirror: boolean): Layer {
  const id = uid()
  if (l.t === 'stroke') return { ...l, id, pts: l.pts.map(([x, y, p]) => [...f([x, y]), p] as [number, number, number]) }
  if (l.t === 'shape') {
    const [x, y] = f([l.x, l.y])
    return { ...l, id, x, y, rot: (mirror ? 180 - l.rot : l.rot) + rotDeg }
  }
  return { ...l, id, rot: (mirror ? -l.rot : l.rot) + rotDeg }
}

/** Копии слоя для симметрии внутри грани */
function symmetric(l: Layer, sym: Symmetry, poly: P2[], order?: number): Layer[] {
  if (sym === 'mirror') return [l, transformLayer(l, ([x, y]) => [-x, y], 0, true)]
  if (sym === 'radial') {
    // круглый медальон полой формы сам себе не подсказка: порядок берём из раскладки
    const n = order ?? radialOrder(poly)
    const out: Layer[] = [l]
    for (let k = 1; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      out.push(transformLayer(l, ([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], (a * 180) / Math.PI, false))
    }
    return out
  }
  return [l]
}

/** Попадание в слой: фигуры — по контуру/заливке, мазки — по точкам */
function hitLayer(g: CanvasRenderingContext2D, l: Layer, x: number, y: number, tol: number): boolean {
  if (l.hidden) return false
  if (l.t === 'stroke') return l.pts.some(([px, py]) => Math.hypot(px - x, py - y) < l.brush.size / 2 + tol)
  if (l.t !== 'shape') return false
  const a = (-l.rot * Math.PI) / 180
  const lx = (x - l.x) * Math.cos(a) - (y - l.y) * Math.sin(a)
  const ly = (x - l.x) * Math.sin(a) + (y - l.y) * Math.cos(a)
  const p = shapePath(l)
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.lineWidth = (l.stroke?.width ?? 0.06) + tol * 2
  const hit = (l.fill && g.isPointInPath(p, lx, ly, 'evenodd')) || g.isPointInStroke(p, lx, ly)
  g.restore()
  return hit
}

/** Углы рамки выделения фигуры (в координатах грани) */
function handles(l: ShapeLayer) {
  const a = (l.rot * Math.PI) / 180
  const rot = ([x, y]: P2): P2 => [l.x + x * Math.cos(a) - y * Math.sin(a), l.y + x * Math.sin(a) + y * Math.cos(a)]
  const w = l.w / 2
  const h = Math.max(l.h / 2, 0.05)
  return {
    box: [rot([-w, -h]), rot([w, -h]), rot([w, h]), rot([-w, h])] as P2[],
    scale: rot([w, -h]),
    rotate: rot([0, h + 0.28]),
  }
}

export default function FaceCanvas({ design, die, face, tool, opts, place, selected, onSelect, onChange }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ w: 600, h: 600 })
  const [drag, setDrag] = useState<Drag | null>(null)
  const [fontsTick, setFontsTick] = useState(0)
  const dpr = typeof window === 'undefined' ? 1 : Math.min(2, window.devicePixelRatio || 1)

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // шрифты: после загрузки перерисовать
  useEffect(() => {
    void loadDesignFonts(design).then(() => setFontsTick((t) => t + 1))
  }, [design.numbers.font, design.numbers.system, design]) // eslint-disable-line react-hooks/exhaustive-deps

  // грань лежит на круглой доске: вписываем по самому дальнему углу
  const kv = (Math.min(size.w, size.h) * 0.41) / Math.max(...face.poly.map(([x, y]) => Math.hypot(x, y)))

  /** Что показывать: дизайн + незавершённый мазок или фигура */
  const shown = useMemo(() => {
    if (!drag) return design
    if (drag.kind === 'paint' && tool === 'glyph') return withGlyph(design, die, face, drag.layer)
    if (drag.kind === 'paint' || drag.kind === 'shape')
      return withLayers(design, place, [...layersAt(design, place), ...symmetric(drag.layer, opts.symmetry, face.poly, face.sym)])
    return design
  }, [design, drag, place, opts.symmetry, face, tool, die])

  // рисование
  useEffect(() => {
    const c = canvasRef.current
    const g = c?.getContext('2d')
    // до первого замера размер нулевой: рисовать некуда (drawImage с пустого холста падает)
    if (!c || !g || size.w < 1 || size.h < 1) return
    c.width = size.w * dpr
    c.height = size.h * dpr
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, size.w, size.h)
    g.save()
    g.translate(size.w / 2, size.h / 2)
    g.scale(kv, -kv)
    // тень грани на пергаменте
    g.save()
    g.shadowColor = 'rgba(0, 0, 0, 0.7)'
    g.shadowBlur = 28
    g.shadowOffsetY = 10
    g.fillStyle = '#000'
    g.beginPath()
    polyPath(g, face.poly)
    g.fill()
    g.restore()
    const core = place.scope === 'core'
    if (core) {
      // картинка внутри хрусталя: тёмное стекло, на нём — рисунок (ластик вырезает его до прозрачности,
      // поэтому рисунок — на отдельном холсте); круг — та часть, что видна в кубике
      g.fillStyle = '#16141c'
      g.beginPath()
      polyPath(g, face.poly)
      g.fill()
      const off = document.createElement('canvas')
      off.width = c.width
      off.height = c.height
      const o = off.getContext('2d')
      if (o) {
        o.setTransform(dpr, 0, 0, dpr, 0, 0)
        o.translate(size.w / 2, size.h / 2)
        o.scale(kv, -kv)
        o.beginPath()
        polyPath(o, face.poly)
        o.clip()
        paintCore(o, shown)
        g.save()
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.drawImage(off, 0, 0)
        g.restore()
      }
    } else drawFace(g, shown, die, face, { pass: 'color', k: kv * dpr, editor: true })
    if (!core && hasEngraving(shown)) {
      // впадины в 2D: затеняем по карте высот
      const off = document.createElement('canvas')
      off.width = c.width
      off.height = c.height
      const o = off.getContext('2d')
      if (o) {
        o.setTransform(dpr, 0, 0, dpr, 0, 0)
        o.fillStyle = '#fff'
        o.fillRect(0, 0, size.w, size.h)
        o.translate(size.w / 2, size.h / 2)
        o.scale(kv, -kv)
        drawFace(o, shown, die, face, { pass: 'height', k: kv * dpr })
        g.save()
        // только внутри грани: умножение на прозрачном фоне побелило бы пергамент
        g.beginPath()
        polyPath(g, face.poly)
        g.clip()
        g.setTransform(1, 0, 0, 1, 0, 0)
        // дно впадины темнее
        g.globalCompositeOperation = 'multiply'
        g.globalAlpha = 0.3
        g.drawImage(off, 0, 0)
        // стенки: свет сверху слева — верхняя стенка в тени, нижняя в блике
        const wall = Math.max(2, Math.round(0.035 * kv * dpr))
        const band = (dx: number) => {
          const t = document.createElement('canvas')
          t.width = c.width
          t.height = c.height
          const tg = t.getContext('2d')
          if (!tg) return t
          // (1 - A) ∧ A(x - d): внутри впадины, где рядом (со стороны d) — поверхность
          tg.fillStyle = '#fff'
          tg.fillRect(0, 0, t.width, t.height)
          tg.globalCompositeOperation = 'difference'
          tg.drawImage(off, 0, 0)
          tg.globalCompositeOperation = 'darken'
          tg.drawImage(off, dx, dx)
          return t
        }
        const shadow = band(wall)
        const light = band(-wall)
        // тень: умножаем на (1 - полоса)
        const inv = document.createElement('canvas')
        inv.width = c.width
        inv.height = c.height
        const ig = inv.getContext('2d')
        if (ig) {
          ig.fillStyle = '#fff'
          ig.fillRect(0, 0, inv.width, inv.height)
          ig.globalCompositeOperation = 'difference'
          ig.filter = 'blur(1px)'
          ig.drawImage(shadow, 0, 0)
          g.globalCompositeOperation = 'multiply'
          g.globalAlpha = 0.75
          g.drawImage(inv, 0, 0)
        }
        g.globalCompositeOperation = 'screen'
        g.globalAlpha = 0.22
        g.filter = 'blur(1px)'
        g.drawImage(light, 0, 0)
        g.filter = 'none'
        g.restore()
      }
    }
    // контур грани
    g.lineWidth = 1.5 / kv
    g.strokeStyle = 'rgba(255, 214, 150, 0.22)'
    g.beginPath()
    polyPath(g, face.poly)
    g.stroke()
    // выделение
    const sel = findLayer(shown, selected)
    if (sel && sel.t === 'shape' && tool === 'select') {
      const h = handles(sel)
      g.setLineDash([6 / kv, 4 / kv])
      g.strokeStyle = '#ffd27a'
      g.lineWidth = 1.2 / kv
      g.beginPath()
      polyPath(g, h.box)
      g.stroke()
      g.setLineDash([])
      g.fillStyle = '#fff'
      g.beginPath()
      g.rect(h.scale[0] - 5 / kv, h.scale[1] - 5 / kv, 10 / kv, 10 / kv)
      g.fill()
      g.stroke()
      g.beginPath()
      g.arc(h.rotate[0], h.rotate[1], 6 / kv, 0, Math.PI * 2)
      g.fill()
      g.stroke()
    } else if (sel && sel.t === 'stroke' && tool === 'select') {
      const xs = sel.pts.map((p) => p[0])
      const ys = sel.pts.map((p) => p[1])
      const r = sel.brush.size / 2
      g.setLineDash([6 / kv, 4 / kv])
      g.strokeStyle = '#ffd27a'
      g.lineWidth = 1.2 / kv
      g.strokeRect(Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) - Math.min(...xs) + 2 * r, Math.max(...ys) - Math.min(...ys) + 2 * r)
      g.setLineDash([])
    }
    g.restore()
  }, [shown, size, kv, dpr, die, face, selected, tool, fontsTick, place.scope])

  const toFace = (e: ReactPointerEvent): P2 => {
    const r = canvasRef.current!.getBoundingClientRect()
    return [(e.clientX - r.left - size.w / 2) / kv, -(e.clientY - r.top - size.h / 2) / kv]
  }
  const pressure = (e: ReactPointerEvent) => (e.pointerType === 'pen' ? Math.max(0.1, e.pressure) : 1)

  const onDown = (e: ReactPointerEvent) => {
    if (e.button !== 0) return
    ;(e.target as Element).setPointerCapture(e.pointerId)
    const [x, y] = toFace(e)
    if (tool === 'brush' || tool === 'eraser' || tool === 'glyph') {
      const brush = tool === 'glyph' ? { ...opts.brush, noise: 0, mix: null } : { ...opts.brush, seed: Math.floor(Math.random() * 1e9) }
      setDrag({
        kind: 'paint',
        layer: {
          id: uid(),
          t: 'stroke',
          mode: tool === 'eraser' ? 'paint' : opts.mode,
          blend: opts.blend,
          opacity: tool === 'eraser' ? 1 : opts.opacity,
          ...(tool === 'brush' && opts.material !== 'paint' ? { material: opts.material } : {}),
          brush,
          pts: [[x, y, pressure(e)]],
          ...(tool === 'eraser' ? { erase: true } : {}),
        },
      })
      return
    }
    if (tool === 'shape') {
      setDrag({
        kind: 'shape',
        from: [x, y],
        layer: {
          id: uid(),
          t: 'shape',
          shape: opts.shape,
          x,
          y,
          w: 0.01,
          h: 0.01,
          rot: 0,
          fill: opts.fill,
          stroke: opts.stroke,
          mode: opts.mode,
          blend: opts.blend,
          opacity: opts.opacity,
          ...(opts.material !== 'paint' ? { material: opts.material } : {}),
          param: defaultParam(opts.shape),
        },
      })
      return
    }
    // выделение: сначала ручки выбранной фигуры
    const sel = findLayer(design, selected)
    if (sel && sel.t === 'shape' && selected) {
      const h = handles(sel)
      const near = (p: P2) => Math.hypot(p[0] - x, p[1] - y) < 12 / kv
      if (near(h.scale)) return setDrag({ kind: 'scale', ref: selected, start: sel })
      if (near(h.rotate)) return setDrag({ kind: 'rotate', ref: selected, start: sel })
    }
    const g = canvasRef.current!.getContext('2d')!
    const places: Place[] = [
      { ...place, scope: 'face' },
      { ...place, scope: 'die' },
      { ...place, scope: 'set' },
    ]
    for (const p of places) {
      const list = layersAt(design, p)
      for (let i = list.length - 1; i >= 0; i--) {
        if (hitLayer(g, list[i], x, y, 6 / kv)) {
          const ref = { place: p, id: list[i].id }
          onSelect(ref)
          setDrag({ kind: 'move', ref, from: [x, y], start: list[i] })
          return
        }
      }
    }
    onSelect(null)
  }

  const onMove = (e: ReactPointerEvent) => {
    if (!drag) return
    const [x, y] = toFace(e)
    if (drag.kind === 'paint') {
      const last = drag.layer.pts[drag.layer.pts.length - 1]
      if (Math.hypot(last[0] - x, last[1] - y) < Math.max(0.01, drag.layer.brush.size * 0.12)) return
      setDrag({ ...drag, layer: { ...drag.layer, pts: [...drag.layer.pts, [x, y, pressure(e)]] } })
    } else if (drag.kind === 'shape') {
      const [fx, fy] = drag.from
      let w = Math.abs(x - fx)
      let h = Math.abs(y - fy)
      if (e.shiftKey) w = h = Math.max(w, h)
      const line = drag.layer.shape === 'line'
      setDrag({
        ...drag,
        layer: line
          ? { ...drag.layer, x: (fx + x) / 2, y: (fy + y) / 2, w: Math.hypot(x - fx, y - fy), h: 0.02, rot: (Math.atan2(y - fy, x - fx) * 180) / Math.PI }
          : { ...drag.layer, x: (fx + x) / 2, y: (fy + y) / 2, w, h },
      })
    } else if (drag.kind === 'move') {
      const dx = x - drag.from[0]
      const dy = y - drag.from[1]
      const s = drag.start
      const moved: Layer =
        s.t === 'shape'
          ? { ...s, x: s.x + dx, y: s.y + dy }
          : s.t === 'stroke'
            ? { ...s, pts: s.pts.map(([px, py, p]) => [px + dx, py + dy, p] as [number, number, number]) }
            : s
      onChange(
        updateLayer(design, drag.ref, () => moved),
        false,
      )
    } else if (drag.kind === 'scale') {
      const s = drag.start
      const a = (-s.rot * Math.PI) / 180
      const lx = (x - s.x) * Math.cos(a) - (y - s.y) * Math.sin(a)
      const ly = (x - s.x) * Math.sin(a) + (y - s.y) * Math.cos(a)
      let w = Math.max(0.04, Math.abs(lx) * 2)
      let h = s.shape === 'line' ? s.h : Math.max(0.04, Math.abs(ly) * 2)
      if (e.shiftKey && s.shape !== 'line') w = h = Math.max(w, h)
      onChange(
        updateLayer(design, drag.ref, (l) => ({ ...(l as ShapeLayer), w, h })),
        false,
      )
    } else if (drag.kind === 'rotate') {
      const s = drag.start
      let rot = (Math.atan2(y - s.y, x - s.x) * 180) / Math.PI - 90
      if (e.shiftKey) rot = Math.round(rot / 15) * 15
      onChange(
        updateLayer(design, drag.ref, (l) => ({ ...(l as ShapeLayer), rot })),
        false,
      )
    }
  }

  const onUp = () => {
    if (!drag) return
    if (drag.kind === 'paint') {
      if (tool === 'glyph') onChange(withGlyph(design, die, face, drag.layer), true)
      else onChange(withLayers(design, place, [...layersAt(design, place), ...symmetric(drag.layer, opts.symmetry, face.poly, face.sym)]), true)
    } else if (drag.kind === 'shape') {
      const l = drag.layer
      if (l.w > 0.03 || l.h > 0.03) {
        const copies = symmetric(l, opts.symmetry, face.poly, face.sym)
        onChange(withLayers(design, place, [...layersAt(design, place), ...copies]), true)
        onSelect({ place, id: l.id })
      }
    } else onChange(design, true)
    setDrag(null)
  }

  return (
    <div ref={wrapRef} className={`dw-face-wrap is-${tool}`}>
      <canvas
        ref={canvasRef}
        style={{ width: size.w, height: size.h }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
    </div>
  )
}

function defaultParam(shape: ShapeLayer['shape']): number | undefined {
  return { star: 5, ring: 0.62, cross: 0.3, crescent: 0.35, arc: 180 }[shape as string]
}

/** Свой знак числа: мазок в координатах знака (центр числа, единица — его размер) */
function withGlyph(design: DiceDesign, die: DieKind, face: FaceLayout, stroke: StrokeLayer): DiceDesign {
  const label = face.labels[0]
  if (!label) return design
  const own = design.dice[die].numbers
  const style = numbersOf(design, die)
  const size = label.s * style.size
  const m = new DOMMatrix()
    .translate(label.x, label.y)
    .scale(1, -1)
    .rotate((label.a * 180) / Math.PI)
    .scale(size, -size)
    .inverse()
  const pts = stroke.pts.map(([x, y, p]) => {
    const q = m.transformPoint({ x, y })
    return [q.x, q.y, p] as [number, number, number]
  })
  const local: StrokeLayer = { ...stroke, pts, brush: { ...stroke.brush, size: stroke.brush.size / size, paint: style.paint } }
  const custom = { ...style.custom, [label.text]: [...(style.custom[label.text] ?? []), local] }
  const numbers = { ...style, system: 'custom' as const, custom }
  return own ? { ...design, dice: { ...design.dice, [die]: { ...design.dice[die], numbers } } } : { ...design, numbers }
}
