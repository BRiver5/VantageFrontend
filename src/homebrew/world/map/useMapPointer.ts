/** Редактор карты мира: мышь и пальцы. */
import { useRef, type Dispatch, type RefObject, type SetStateAction } from 'react'

import type { HomebrewMapLine, HomebrewMapPin } from '../../../api'
import { newPartId } from '../../model'
import { MaskSet, emptyRect, grow, isEmpty, MASK_SCALE, type Channel, type Rect } from './masks'
import { hitTest, simplify, type Selection } from './vectors'
import type { Pt } from './vectorBase'
import { cutCanyon, sculptDab, masksFromHeights } from './sculpt'
import { CANYON_HALF } from './canyon'
import { sketchHit } from './overlays'
import { filterVec, layerOfTool, open, type LayerId } from './layers'
import {
  MAX_Z,
  MIN_Z,
  isBrush,
  isLine,
  round4,
  type BrushTool,
  type HeightBase,
  type LineTool,
  type SketchColor,
  type Live,
  type Schedule,
  type Undo,
  type Vec,
} from './painterTools'

/** Мышь и пальцы: кисти, линии, подписи и метки, перенос выбранного, сдвиг карты и щипок двумя пальцами. */
export function useMapPointer({
  ready,
  W,
  H,
  stageRef,
  vecCanvas,
  cursorRef,
  masks,
  live,
  view,
  userMoved,
  applyView,
  setZoom,
  toMap,
  schedule,
  setIntro,
  setSel,
  setVec,
  setBlank,
  changeVec,
  pushUndo,
  markDirty,
  lastVecKey,
  focusDock,
  repaint,
  sculpt,
  onClick,
  onLabelAt,
  onBlocked,
  onPinPlaced,
  area,
}: {
  ready: boolean
  W: number
  H: number
  stageRef: RefObject<HTMLDivElement | null>
  vecCanvas: RefObject<HTMLCanvasElement | null>
  cursorRef: RefObject<HTMLDivElement | null>
  masks: RefObject<MaskSet | null>
  live: RefObject<Live>
  view: RefObject<{ x: number; y: number; z: number }>
  userMoved: RefObject<boolean>
  applyView: () => void
  setZoom: Dispatch<SetStateAction<number>>
  toMap: (e: { clientX: number; clientY: number }) => Pt
  schedule: Schedule
  setIntro: Dispatch<SetStateAction<boolean>>
  setSel: Dispatch<SetStateAction<Selection>>
  setVec: Dispatch<SetStateAction<Vec>>
  setBlank: Dispatch<SetStateAction<boolean>>
  changeVec: (fn: (v: Vec) => Vec, key?: string) => void
  pushUndo: (u: Undo) => void
  markDirty: () => void
  lastVecKey: RefObject<{ key: string; at: number } | null>
  focusDock: RefObject<boolean>
  /** перерисовать векторный слой (с черновиками линии и наброска) */
  repaint: () => void
  /** кисть рельефа правит высоты прямо в движке */
  sculpt: {
    begin: () => Float32Array | null
    show: (z: Float32Array) => void
    end: (z: Float32Array | null) => void
    base: () => HeightBase
  }
  /** щелчок инструментом без перетаскивания: исток, линейка (button 2 — правая) */
  onClick: (tool: 'spring' | 'lake' | 'measure' | 'travel', p: Pt, button: number) => void
  /** новая метка поставлена — ей можно придумать название */
  onPinPlaced?: (pin: HomebrewMapPin) => void
  /** щелчок инструментом «Подпись» по пустому месту: меню «что подписать» у курсора */
  onLabelAt: (p: Pt, e: { clientX: number; clientY: number }) => void
  /** инструмент работает в скрытом или запертом слое */
  onBlocked: (layer: LayerId) => void
  /** кисть области заселения */
  area: { paint: (from: Pt, to: Pt, erase: boolean) => void; end: () => void }
}) {
  const drag = useRef<
    | null
    | { t: 'pan'; sx: number; sy: number; vx: number; vy: number }
    | {
        t: 'brush'
        erase: boolean
        last: Pt
        before: [Uint8ClampedArray, Uint8ClampedArray]
        dirty: Rect
      }
    | { t: 'line'; kind: LineTool; pts: Pt[] }
    | {
        t: 'sculpt'
        z: Float32Array
        touched: Uint8Array
        last: Pt
        level: number
        invert: boolean
        n: number
        before: [Uint8ClampedArray, Uint8ClampedArray]
        base: HeightBase
        dirty: Rect
      }
    | { t: 'sketch'; color: SketchColor; pts: Pt[] }
    | { t: 'area'; erase: boolean; last: Pt }
    | {
        t: 'move'
        target: NonNullable<Selection>
        start: Pt
        orig: Vec
        moved: boolean
      }
  >(null)
  const draftRef = useRef<{
    id: string
    kind: LineTool
    width: number
    points: Pt[]
  } | null>(null)
  const sketchDraft = useRef<{ color: SketchColor; points: Pt[] } | null>(null)
  const spaceDown = useRef(false)
  const redrawVec = repaint

  /** Кисть рельефа от точки до точки: отпечатки по высотам, суша и горы в масках — по новым высотам */
  const sculptLine = (from: Pt, to: Pt) => {
    const d = drag.current
    const m = masks.current
    if (!m || d?.t !== 'sculpt') return
    const l = live.current
    const b = l.brushes.relief
    const r = b.size / 2 / MASK_SCALE
    const dist = Math.hypot(to[0] - from[0], to[1] - from[1]) / MASK_SCALE
    const n = Math.max(1, Math.ceil(dist / Math.max(1, r * 0.25)))
    let mode = l.sculptMode
    if (d.invert) mode = mode === 'raise' ? 'lower' : mode === 'lower' ? 'raise' : mode
    // вулкан — один на щелчок, по мазку не тянется
    if (mode === 'volcano' && d.n > 0) return
    const rect = emptyRect()
    for (let i = mode === 'volcano' ? n : 1; i <= n; i++) {
      const k = i / n
      d.n++
      sculptDab(
        d.z,
        m.w,
        m.h,
        {
          x: (from[0] + (to[0] - from[0]) * k) / MASK_SCALE,
          y: (from[1] + (to[1] - from[1]) * k) / MASK_SCALE,
          r,
          mode,
          strength: b.strength,
          level: d.level,
          // у хребта шум гребня от зерна мира, а не от отпечатка — иначе гребень дрожит по мазку
          seed: mode === 'ridge' ? l.seed : l.seed * 31 + d.n,
          limit: l.sculptLimit,
          invert: d.invert,
        },
        rect,
        d.touched,
      )
    }
    if (isEmpty(rect)) return
    masksFromHeights(d.z, m.data[0], m.w, rect, d.touched)
    grow(d.dirty, rect.x0, rect.y0, rect.x1, rect.y1)
    sculpt.show(d.z)
    schedule({ upload: rect, glyphs: { x0: rect.x0 * MASK_SCALE, y0: rect.y0 * MASK_SCALE, x1: rect.x1 * MASK_SCALE, y1: rect.y1 * MASK_SCALE } })
  }

  const stampLine = (from: Pt, to: Pt, erase: boolean, dirty: Rect) => {
    const m = masks.current!
    const l = live.current
    const t = l.tool as BrushTool
    const b = l.brushes[t]
    const dist0 = Math.hypot(to[0] - from[0], to[1] - from[1])
    if (t === 'smooth') {
      const r = emptyRect()
      const step = Math.max(2, b.size * 0.15)
      const n = Math.max(1, Math.ceil(dist0 / step))
      for (let i = 1; i <= n; i++) m.smooth(from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n, b.size / 2, b.strength, r)
      if (isEmpty(r)) return
      grow(dirty, r.x0, r.y0, r.x1, r.y1)
      schedule({
        upload: r,
        glyphs: {
          x0: r.x0 * MASK_SCALE,
          y0: r.y0 * MASK_SCALE,
          x1: r.x1 * MASK_SCALE,
          y1: r.y1 * MASK_SCALE,
        },
      })
      return
    }
    if (t === 'relief') return
    const channel: Channel = t === 'sea' ? 'land' : t
    const brush = {
      channel,
      radius: b.size / 2,
      strength: b.strength * 0.4,
      erase: t === 'sea' ? !erase : erase,
      noise: b.noise,
    }
    const dist = Math.hypot(to[0] - from[0], to[1] - from[1])
    const step = Math.max(2, brush.radius * 0.25)
    const n = Math.max(1, Math.ceil(dist / step))
    const r = emptyRect()
    for (let i = 1; i <= n; i++) {
      const k = i / n
      m.stamp(brush, from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, l.seed, r)
    }
    if (isEmpty(r)) return
    grow(dirty, r.x0, r.y0, r.x1, r.y1)
    schedule({
      upload: r,
      glyphs: {
        x0: r.x0 * MASK_SCALE,
        y0: r.y0 * MASK_SCALE,
        x1: r.x1 * MASK_SCALE,
        y1: r.y1 * MASK_SCALE,
      },
    })
  }

  const moveCursor = (p: Pt) => {
    const c = cursorRef.current
    if (!c) return
    const t = live.current.tool
    if (!isBrush(t) && t !== 'area') {
      c.style.display = 'none'
      return
    }
    const s = t === 'area' ? live.current.areaSize : live.current.brushes[t].size
    c.style.display = 'block'
    c.style.width = c.style.height = `${s}px`
    c.style.transform = `translate(${p[0] - s / 2}px, ${p[1] - s / 2}px)`
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if (!ready) return
    if (e.pointerType === 'touch') {
      touches.current.set(e.pointerId, [e.clientX, e.clientY])
      if (touches.current.size === 2) {
        finishDrag(false)
        stageRef.current!.setPointerCapture(e.pointerId)
        const { d, c } = pinchState()
        pinch.current = { d0: d, z0: view.current.z, c0: c, v0: { x: view.current.x, y: view.current.y } }
        return
      }
      if (touches.current.size > 2) return
    }
    if (drag.current) return
    // щелчок по карте снимает фокус с полей внизу — снова работают клавиши инструментов
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur()
    const st = stageRef.current!
    st.setPointerCapture(e.pointerId)
    const p = toMap(e)
    const l = live.current
    const pan = e.button === 1 || spaceDown.current
    if (pan) {
      drag.current = {
        t: 'pan',
        sx: e.clientX,
        sy: e.clientY,
        vx: view.current.x,
        vy: view.current.y,
      }
      return
    }
    if (e.button !== 0 && e.button !== 2) return
    setIntro(false)
    if (l.pick && e.button === 0) {
      l.pick(p)
      return
    }
    const tl = l.tool
    const layer = layerOfTool(tl)
    if (layer && !open(l.layers, layer)) {
      onBlocked(layer)
      return
    }
    if (tl === 'area') {
      drag.current = { t: 'area', erase: e.button === 2 || l.erase, last: p }
      area.paint(p, p, drag.current.erase)
      return
    }
    if (tl === 'relief') {
      const m = masks.current!
      const base = sculpt.base()
      const z = sculpt.begin()
      if (!z) return
      const cx = Math.min(m.w - 1, Math.max(0, Math.floor(p[0] / MASK_SCALE)))
      const cy = Math.min(m.h - 1, Math.max(0, Math.floor(p[1] / MASK_SCALE)))
      drag.current = {
        t: 'sculpt',
        z,
        touched: new Uint8Array(m.w * m.h),
        last: p,
        level: z[cy * m.w + cx],
        invert: e.button === 2 || l.erase,
        n: 0,
        before: m.snapshot(),
        base,
        dirty: emptyRect(),
      }
      sculptLine(p, p)
      return
    }
    if (tl === 'spring' || tl === 'lake' || tl === 'measure' || tl === 'travel') {
      onClick(tl, p, e.button)
      return
    }
    if (tl === 'sketch') {
      if (e.button === 2) {
        const c = vecCanvas.current!
        const id = sketchHit(l.vec.sketch, p[0], p[1], c.width, c.height, 6 / view.current.z)
        if (id) changeVec((v) => ({ ...v, sketch: v.sketch.filter((x) => x.id !== id) }))
        return
      }
      drag.current = { t: 'sketch', color: l.sketchColor, pts: [p] }
      sketchDraft.current = { color: l.sketchColor, points: [p] }
      return
    }
    if (isBrush(tl)) {
      const m = masks.current!
      drag.current = {
        t: 'brush',
        erase: e.button === 2 || l.erase,
        last: p,
        before: m.snapshot(),
        dirty: emptyRect(),
      }
      stampLine(p, p, drag.current.erase, drag.current.dirty)
      return
    }
    if (isLine(tl) && e.button === 0) {
      drag.current = { t: 'line', kind: tl, pts: [p] }
      draftRef.current = { id: newPartId(), kind: tl, width: l.lineWidth[tl], points: [p] }
      return
    }
    // выбор, подпись, метка: щелчок по существующему — выбрать и тащить
    const ctx = vecCanvas.current!.getContext('2d')!
    const hit = hitTest(ctx, filterVec(l.vec, l.layers, true), p[0], p[1], 6 / view.current.z)
    if (hit && (tl === 'select' || (tl === 'label' && hit.kind === 'label') || (tl === 'pin' && hit.kind === 'pin'))) {
      setSel(hit)
      drag.current = {
        t: 'move',
        target: hit,
        start: p,
        orig: l.vec,
        moved: false,
      }
      return
    }
    if (tl === 'label' && e.button === 0) {
      setSel(null)
      onLabelAt(p, e)
      return
    }
    if (tl === 'pin' && e.button === 0) {
      const pin: HomebrewMapPin = {
        id: newPartId(),
        x: round4(p[0] / W),
        y: round4(p[1] / H),
        label: '',
        icon: l.pinIcon,
        page_id: null,
      }
      changeVec((v) => ({ ...v, pins: [...v.pins, pin] }), `pin-name:${pin.id}`)
      setSel({ kind: 'pin', id: pin.id })
      focusDock.current = true
      onPinPlaced?.(pin)
      return
    }
    setSel(null)
    drag.current = {
      t: 'pan',
      sx: e.clientX,
      sy: e.clientY,
      vx: view.current.x,
      vy: view.current.y,
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' && touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, [e.clientX, e.clientY])
      const pc = pinch.current
      if (pc && touches.current.size >= 2) {
        const { d, c } = pinchState()
        const z = Math.min(MAX_Z, Math.max(MIN_Z, (pc.z0 * d) / Math.max(1, pc.d0)))
        // точка карты под серединой пальцев остаётся под ней
        const mx = (pc.c0[0] - pc.v0.x) / pc.z0
        const my = (pc.c0[1] - pc.v0.y) / pc.z0
        userMoved.current = true
        view.current = { z, x: c[0] - mx * z, y: c[1] - my * z }
        applyView()
        setZoom(z)
        return
      }
    }
    const p = toMap(e)
    moveCursor(p)
    const d = drag.current
    if (!d) return
    if (d.t === 'pan') {
      userMoved.current = true
      view.current = {
        ...view.current,
        x: d.vx + e.clientX - d.sx,
        y: d.vy + e.clientY - d.sy,
      }
      applyView()
    } else if (d.t === 'brush') {
      stampLine(d.last, p, d.erase, d.dirty)
      d.last = p
    } else if (d.t === 'sculpt') {
      sculptLine(d.last, p)
      d.last = p
    } else if (d.t === 'area') {
      area.paint(d.last, p, d.erase)
      d.last = p
    } else if (d.t === 'sketch') {
      const last = d.pts[d.pts.length - 1]
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 2 / Math.max(0.5, view.current.z)) {
        d.pts.push([Math.min(W, Math.max(0, p[0])), Math.min(H, Math.max(0, p[1]))])
        sketchDraft.current = { color: d.color, points: d.pts }
        redrawVec()
      }
    } else if (d.t === 'line') {
      const last = d.pts[d.pts.length - 1]
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 3 / Math.max(0.5, view.current.z)) {
        d.pts.push([Math.min(W, Math.max(0, p[0])), Math.min(H, Math.max(0, p[1]))])
        draftRef.current = { ...draftRef.current!, points: d.pts }
        redrawVec()
      }
    } else if (d.t === 'move') {
      // мост не двигается: он там, где дорога пересекает реку
      if (d.target.kind === 'bridge') return
      const dx = (p[0] - d.start[0]) / W
      const dy = (p[1] - d.start[1]) / H
      if (!d.moved && Math.hypot(p[0] - d.start[0], p[1] - d.start[1]) < 3 / view.current.z) return
      d.moved = true
      const id = d.target.id
      const o = d.orig
      const next: Vec =
        d.target.kind === 'pin'
          ? {
              ...o,
              pins: o.pins.map((x) => (x.id === id ? { ...x, x: round4(x.x + dx), y: round4(x.y + dy) } : x)),
            }
          : d.target.kind === 'label'
            ? {
                ...o,
                labels: o.labels.map((x) => (x.id === id ? { ...x, x: round4(x.x + dx), y: round4(x.y + dy) } : x)),
              }
            : {
                ...o,
                lines: o.lines.map((x) =>
                  x.id === id
                    ? {
                        ...x,
                        points: x.points.map(([a, b]) => [round4(a + dx), round4(b + dy)] as [number, number]),
                      }
                    : x,
                ),
              }
      live.current.vec = next
      setVec(next)
    }
  }

  /** Ущелье врезается в высоты; в отмену — маски, основа рельефа и векторы до него. false — высот ещё нет */
  const cutTerrain = (pts: Pt[], width: number): boolean => {
    const m = masks.current
    if (!m) return false
    const base = sculpt.base()
    const z = sculpt.begin()
    if (!z) return false
    const before = m.snapshot()
    const dirty = emptyRect()
    const touched = new Uint8Array(m.w * m.h)
    cutCanyon(
      z,
      m.w,
      m.h,
      pts.map(([x, y]) => [x / MASK_SCALE, y / MASK_SCALE]),
      (CANYON_HALF * width) / MASK_SCALE,
      700,
      dirty,
      touched,
    )
    if (isEmpty(dirty)) {
      sculpt.end(null)
      return false
    }
    masksFromHeights(z, m.data[0], m.w, dirty, touched)
    sculpt.show(z)
    sculpt.end(z)
    pushUndo({ t: 'gen', rect: dirty, parts: m.copyRect(dirty, before), vec: live.current.vec, base })
    schedule({ upload: dirty, glyphs: { x0: dirty.x0 * MASK_SCALE, y0: dirty.y0 * MASK_SCALE, x1: dirty.x1 * MASK_SCALE, y1: dirty.y1 * MASK_SCALE } })
    markDirty()
    return true
  }

  /** Закончить действие мышью/пальцем: мазок и перенос — в отмену, линию — на карту (или выбросить) */
  const finishDrag = (commit: boolean) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if ((d.t === 'line' || d.t === 'sketch') && !commit) {
      draftRef.current = null
      sketchDraft.current = null
      redrawVec()
      return
    }
    if (d.t === 'area') {
      area.end()
      return
    }
    if (d.t === 'sculpt') {
      const m = masks.current!
      sculpt.end(d.z)
      if (!isEmpty(d.dirty)) {
        pushUndo({ t: 'relief', rect: d.dirty, parts: m.copyRect(d.dirty, d.before), base: d.base })
        markDirty()
        setBlank(m.isBlank())
      }
      return
    }
    if (d.t === 'sketch') {
      sketchDraft.current = null
      const pts = simplify(d.pts, 0.8)
      if (pts.length >= 2) {
        const stroke = { id: newPartId(), color: d.color, points: pts.slice(0, 2000).map(([x, y]): [number, number] => [round4(x / W), round4(y / H)]) }
        changeVec((v) => ({ ...v, sketch: [...v.sketch, stroke] }))
      } else redrawVec()
      return
    }
    // второй палец коснулся — значит, это был не мазок, а начало щипка: стираем след первого
    if (d.t === 'brush' && !commit && !isEmpty(d.dirty)) {
      const m = masks.current!
      m.pasteRect(d.dirty, m.copyRect(d.dirty, d.before))
      const r = d.dirty
      schedule({ upload: r, glyphs: { x0: r.x0 * MASK_SCALE, y0: r.y0 * MASK_SCALE, x1: r.x1 * MASK_SCALE, y1: r.y1 * MASK_SCALE } })
      return
    }
    if (d.t === 'brush') {
      const m = masks.current!
      if (!isEmpty(d.dirty)) {
        pushUndo({
          t: 'mask',
          rect: d.dirty,
          parts: m.copyRect(d.dirty, d.before),
        })
        markDirty()
        setBlank(m.isBlank())
      }
    } else if (d.t === 'line') {
      // номер тот же, что у черновика: от него зависит форма ущелья
      const id = draftRef.current?.id ?? newPartId()
      draftRef.current = null
      const pts = simplify(d.pts, 1.2)
      if (pts.length >= 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) > 6) {
        const line: HomebrewMapLine = {
          id,
          kind: d.kind,
          width: live.current.lineWidth[d.kind],
          points: pts.map(([x, y]) => [round4(x / W), round4(y / H)]),
        }
        if (line.kind === 'canyon' && cutTerrain(pts, line.width)) {
          // ущелье и врезанный рельеф — одним шагом отмены
          const next = { ...live.current.vec, lines: [...live.current.vec.lines, line] }
          live.current.vec = next
          setVec(next)
        } else changeVec((v) => ({ ...v, lines: [...v.lines, line] }))
      } else redrawVec()
    } else if (d.t === 'move' && d.moved) {
      lastVecKey.current = null
      pushUndo({ t: 'vec', vec: d.orig })
      markDirty()
    }
  }

  // два пальца: приблизить и сдвинуть карту (начатый мазок завершается)
  const touches = useRef(new Map<number, Pt>())
  const pinch = useRef<{ d0: number; z0: number; c0: Pt; v0: { x: number; y: number } } | null>(null)
  const pinchState = () => {
    const [a, b] = [...touches.current.values()]
    const r = stageRef.current!.getBoundingClientRect()
    return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), c: [(a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top] as Pt }
  }

  const onPointerUp = (e: React.PointerEvent) => {
    stageRef.current?.releasePointerCapture(e.pointerId)
    if (e.pointerType === 'touch') {
      touches.current.delete(e.pointerId)
      if (pinch.current) {
        if (touches.current.size < 2) pinch.current = null
        return
      }
    }
    finishDrag(true)
  }

  return { onPointerDown, onPointerMove, onPointerUp, draftRef, sketchDraft, spaceDown }
}
