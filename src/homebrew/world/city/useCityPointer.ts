/** Карта города: мышь и пальцы — сдвиг, щипок, выбор, перетаскивание, кисть кварталов, снос, места и подписи. */
import { useRef, type PointerEvent as RPointerEvent, type RefObject } from 'react'

import type { HomebrewMapLabel } from '../../../api'
import type { CityPlace } from '../../../api/worldCities'
import { labelFrame } from '../map/vectors'
import { MIN_Z } from '../map/painterTools'
import { cityHit, type CityPlan, type Pt } from './cityGen'
import { placeAt } from './cityDraw'
import type { CitySel, CityShow, CityTool } from './cityTools'

export const CITY_MAX_Z = 12

/** Что сейчас ведут мышью: холст рисует это поверх плана */
export interface CityDraft {
  /** кварталы под кистью; back — «как было» */
  wards: { ids: Set<string>; back: boolean } | null
  houses: { ids: Set<string>; restore: boolean } | null
  place: { id: string; at: Pt } | null
  label: { id: string; x: number; y: number } | null
}
export const NO_DRAFT: CityDraft = { wards: null, houses: null, place: null, label: null }

type Drag =
  | { t: 'pan'; sx: number; sy: number; vx: number; vy: number; click: Pt | null }
  | { t: 'wards' | 'houses'; last: Pt }
  | { t: 'place' | 'label'; id: string; sx: number; sy: number; dx: number; dy: number; moved: boolean }

export function useCityPointer({
  stageRef,
  view,
  userMoved,
  applyView,
  setZoom,
  toPlan,
  spaceDown,
  plan,
  places,
  labels,
  show,
  tool,
  restore,
  editable,
  ready,
  brushReady,
  sel,
  setSel,
  draft,
  redraw,
  onWards,
  onHouses,
  onPlace,
  onLabel,
  onMovePlace,
  onMoveLabel,
}: {
  stageRef: RefObject<HTMLDivElement | null>
  view: RefObject<{ x: number; y: number; z: number }>
  userMoved: RefObject<boolean>
  applyView: () => void
  setZoom: (z: number) => void
  toPlan: (e: { clientX: number; clientY: number }) => Pt
  spaceDown: RefObject<boolean>
  plan: CityPlan
  places: CityPlace[]
  labels: HomebrewMapLabel[]
  show: CityShow
  tool: CityTool
  /** инструмент «Дома» возвращает, а не сносит */
  restore: boolean
  editable: boolean
  /** план построен и правки к нему можно привязывать */
  ready: boolean
  brushReady: boolean
  sel: CitySel
  setSel: (s: CitySel) => void
  draft: RefObject<CityDraft>
  redraw: () => void
  onWards: (ids: Set<string>, back: boolean) => void
  onHouses: (ids: Set<string>, restore: boolean) => void
  onPlace: (at: Pt) => void
  onLabel: (at: Pt) => void
  onMovePlace: (id: string, at: Pt) => void
  onMoveLabel: (id: string, at: Pt) => void
}) {
  const drag = useRef<Drag | null>(null)
  const touches = useRef(new Map<number, Pt>())
  const pinch = useRef<{ d0: number; z0: number; at: Pt } | null>(null)
  const fingers = () => {
    const [a, b] = [...touches.current.values()]
    const r = stageRef.current!.getBoundingClientRect()
    return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), c: [(a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top] as Pt }
  }
  const setDraft = (p: Partial<CityDraft>) => {
    draft.current = { ...draft.current, ...p }
    redraw()
  }

  const placeUnder = (p: Pt) => {
    if (!show.places) return undefined
    const r = 12 / Math.sqrt(view.current.z)
    return [...places].reverse().find((pl) => {
      const at = placeAt(plan, pl)
      return at && Math.hypot(at[0] - p[0], at[1] - p[1]) <= r
    })
  }
  const labelUnder = (p: Pt) => {
    if (!show.labels) return undefined
    const tol = 4 / view.current.z
    return [...labels].reverse().find((lb) => {
      const f = labelFrame(lb, plan.size, plan.size)
      const dx = p[0] - f.cx
      const dy = p[1] - f.cy
      const c = Math.cos(-f.angle)
      const s = Math.sin(-f.angle)
      return Math.abs(dx * c - dy * s) <= f.w / 2 + tol && Math.abs(dx * s + dy * c) <= f.h / 2 + tol
    })
  }

  /** собрать кварталы или дома вдоль отрезка */
  const sweep = (from: Pt, to: Pt) => {
    const d = draft.current
    const n = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 4))
    for (let i = 0; i <= n; i++) {
      const p: Pt = [from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n]
      const hit = cityHit(plan, p)
      if (!hit) continue
      if (d.wards && hit.ward.kind !== 'water') d.wards.ids.add(hit.ward.id)
      // снести можно стоящий дом, вернуть — снесённый
      if (d.houses && hit.building && !!hit.building.removed === d.houses.restore) d.houses.ids.add(hit.building.id)
    }
    redraw()
  }

  const click = (p: Pt) => {
    const place = placeUnder(p)
    if (place) return setSel({ kind: 'place', id: place.id })
    const label = labelUnder(p)
    if (label) return setSel({ kind: 'label', id: label.id })
    const hit = cityHit(plan, p)
    if (!hit) return setSel(null)
    const b = hit.building
    // первый щелчок — квартал, второй — дом в нём
    const inside = (sel?.kind === 'ward' && sel.id === hit.ward.id) || (sel?.kind === 'house' && sel.ward === hit.ward.id)
    if (b && inside && !(sel?.kind === 'house' && sel.id === b.id)) return setSel({ kind: 'house', id: b.id, ward: hit.ward.id })
    setSel({ kind: 'ward', id: hit.ward.id })
  }

  const cancel = () => {
    drag.current = null
    setDraft(NO_DRAFT)
  }

  const onPointerDown = (e: RPointerEvent) => {
    const st = stageRef.current!
    if (e.pointerType === 'touch') {
      touches.current.set(e.pointerId, [e.clientX, e.clientY])
      if (touches.current.size === 2) {
        cancel()
        st.setPointerCapture(e.pointerId)
        const { d, c } = fingers()
        const v = view.current
        pinch.current = { d0: d, z0: v.z, at: [(c[0] - v.x) / v.z, (c[1] - v.y) / v.z] }
      }
      if (touches.current.size > 1) return
    }
    if (drag.current) return
    // щелчок по плану снимает фокус с полей: снова работают клавиши инструментов
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur()
    st.setPointerCapture(e.pointerId)
    const p = toPlan(e)
    const pan = (c: Pt | null) => (drag.current = { t: 'pan', sx: e.clientX, sy: e.clientY, vx: view.current.x, vy: view.current.y, click: c })
    if (e.button === 1 || spaceDown.current) return void pan(null)
    if (e.button !== 0 && e.button !== 2) return
    if (editable && (tool === 'wards' ? brushReady : tool === 'houses' && ready)) {
      const back = e.button === 2
      draft.current = {
        ...NO_DRAFT,
        ...(tool === 'wards' ? { wards: { ids: new Set(), back } } : { houses: { ids: new Set(), restore: restore !== back } }),
      }
      drag.current = { t: tool === 'wards' ? 'wards' : 'houses', last: p }
      sweep(p, p)
      return
    }
    if (e.button !== 0) return
    if (editable) {
      const place = placeUnder(p)
      const label = place ? undefined : labelUnder(p)
      const at = place ? placeAt(plan, place)! : label ? ([label.x * plan.size, label.y * plan.size] as Pt) : null
      if (at) {
        drag.current = {
          t: place ? 'place' : 'label',
          id: (place ?? label)!.id,
          sx: e.clientX,
          sy: e.clientY,
          dx: at[0] - p[0],
          dy: at[1] - p[1],
          moved: false,
        }
        return
      }
      if (ready && p[0] >= 0 && p[1] >= 0 && p[0] <= plan.size && p[1] <= plan.size) {
        if (tool === 'places') return onPlace(p)
        if (tool === 'label') return onLabel(p)
      }
    }
    pan(p)
  }

  const onPointerMove = (e: RPointerEvent) => {
    if (e.pointerType === 'touch' && touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, [e.clientX, e.clientY])
      const pc = pinch.current
      if (pc && touches.current.size >= 2) {
        const { d, c } = fingers()
        const z = Math.min(CITY_MAX_Z, Math.max(MIN_Z, (pc.z0 * d) / Math.max(1, pc.d0)))
        userMoved.current = true
        view.current = { z, x: c[0] - pc.at[0] * z, y: c[1] - pc.at[1] * z }
        applyView()
        setZoom(z)
        return
      }
    }
    const d = drag.current
    if (!d) return
    const p = toPlan(e)
    if (d.t === 'pan') {
      if (d.click && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return
      d.click = null
      userMoved.current = true
      view.current = { ...view.current, x: d.vx + e.clientX - d.sx, y: d.vy + e.clientY - d.sy }
      applyView()
    } else if ('last' in d) {
      sweep(d.last, p)
      d.last = p
    } else {
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return
      if (!ready) return
      d.moved = true
      const S = plan.size
      const at: Pt = [Math.min(S, Math.max(0, p[0] + d.dx)), Math.min(S, Math.max(0, p[1] + d.dy))]
      setDraft(d.t === 'place' ? { place: { id: d.id, at } } : { label: { id: d.id, x: at[0] / S, y: at[1] / S } })
    }
  }

  const onPointerUp = (e: RPointerEvent) => {
    if (stageRef.current?.hasPointerCapture(e.pointerId)) stageRef.current.releasePointerCapture(e.pointerId)
    touches.current.delete(e.pointerId)
    if (pinch.current) {
      if (touches.current.size < 2) pinch.current = null
      return
    }
    const d = drag.current
    drag.current = null
    if (!d) return
    if (e.type === 'pointercancel') return cancel()
    const dr = draft.current
    if (d.t === 'pan') {
      if (d.click) click(d.click)
    } else if (d.t === 'wards') {
      // подсветка мазка остаётся, пока строится план: её снимет вызывающий
      if (dr.wards?.ids.size) onWards(dr.wards.ids, dr.wards.back)
      else setDraft({ wards: null })
    } else if ('last' in d) {
      setDraft({ houses: null })
      if (dr.houses?.ids.size) onHouses(dr.houses.ids, dr.houses.restore)
    } else {
      const { place, label } = dr
      setDraft({ place: null, label: null })
      if (place) onMovePlace(d.id, place.at)
      else if (label) onMoveLabel(d.id, [label.x, label.y])
      setSel({ kind: d.t, id: d.id })
    }
  }

  return { onPointerDown, onPointerMove, onPointerUp, labelUnder }
}
