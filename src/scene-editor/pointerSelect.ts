/**
 * Мышь в редакторе сцены, инструмент «Выбор»: рамка (Shift — добавить, Alt — убрать), кольца
 * выбранного света, точки сплайна (Ctrl — убрать, Alt — вставить), ручки поворота и размера,
 * дверь/окно вдоль стены, куски стен у пересечений (щелчок — вырез/возврат, протяжка — перенос),
 * выбор с группами и двойным кликом, перетаскивание выбранного.
 */
import type { PointerEvent } from 'react'
import { dist } from '../maps/geometry'
import type { Pt } from '../maps/types'
import { moveOpening, openingAt } from '../scene/openings'
import { applyPieces, pieceAt, plusAt, withTwins, type WallPiece } from '../scene/wallCuts'
import { hitAt } from './edit'
import type { EditorCtx } from './editorCtx'
import type { Drag } from './editorModel'
import { dragRing, ringAt } from './lightRings'
import { idsInBox, toggleId } from './placeables'
import type { PointerKind, PointerResult } from './pointerDraw'
import { cornerHandlesOf, resizeAt, rotateHandleOf, rotationAt } from './rotateHandle'
import {
  deletePoint,
  dragPoint,
  expandGroups,
  hitPoint,
  hitSpline,
  insertPoint,
  moveSelection,
  splineOf,
  splinesInBox,
  updateSpline,
  withScene,
} from './sceneOps'

export function selectPointer(E: EditorCtx, kind: PointerKind, p: Pt, e: PointerEvent, d: Drag | null): PointerResult {
  const { box, setBox, map, view, scene, g, k, zoomK, tol, plusR, level, cuts, sel, selSpline, picked, setPicked, drag, toggle, lastPick } = E
  const { change, live, setSel, setInspect } = E
  const free = e.shiftKey
  if (box) {
    if (kind === 'move') setBox({ ...box, b: p })
    if (kind === 'up') {
      // стены, собранные сервером из стен-сплайнов, выбираются через свой сплайн
      const ids = expandGroups(map, [...idsInBox({ ...view, walls: view.walls.filter((w) => !w.source_id) }, box.a, p), ...splinesInBox(view.scene, box.a, p)])
      // щелчок без протяжки по пустому — просто снять выбор
      const tiny = dist(box.a, p) * k < 4
      setPicked((cur) =>
        tiny
          ? box.mode === 'set'
            ? []
            : cur
          : box.mode === 'set'
            ? ids
            : box.mode === 'add'
              ? [...new Set([...cur, ...ids])]
              : cur.filter((x) => !ids.includes(x)),
      )
      setBox(null)
    }
    return
  }
  if (kind === 'down') {
    if (e.button !== 0) return false
    // кольца выбранного света: тянуть яркий и тусклый радиус
    const lit = sel ? view.lights.find((l) => l.id === sel) : undefined
    const ring = lit ? ringAt(lit, p, map.grid.cell_px / map.grid.feet_per_cell, tol * 1.5) : null
    if (lit && ring) {
      drag.current = { kind: 'ring', id: lit.id, ring, moved: false }
      return true
    }
    // точки выбранного сплайна
    if (selSpline) {
      const x = splineOf(scene, selSpline)
      const hit = x ? hitPoint(x.points, p, tol) : null
      if (x && hit && hit.part === 'pt' && (e.ctrlKey || e.metaKey)) {
        if (x.points.length > 2) change((m) => updateSpline(m, selSpline, (y) => ({ ...y, points: deletePoint(y.points, hit.i) })))
        return true
      }
      if (x && hit) {
        drag.current = { kind: 'point', ref: selSpline, hit, moved: false }
        return true
      }
      if (x && e.altKey) {
        const ins = insertPoint(x.points, x.closed, p)
        change((m) => updateSpline(m, selSpline, (y) => ({ ...y, points: ins.points })))
        drag.current = { kind: 'point', ref: selSpline, hit: { i: ins.index, part: 'pt' }, moved: true }
        return true
      }
    }
    // ручка поворота выбранного объекта
    const ob = sel ? view.objects.find((o) => o.id === sel) : undefined
    if (ob && dist(rotateHandleOf(ob, 24 / zoomK).handle, p) <= 10 / zoomK) {
      drag.current = { kind: 'rotate', id: ob.id, moved: false }
      return true
    }
    // ручки размера по углам: пропорционально, с Alt — ширина и высота отдельно
    if (ob && picked.length === 1 && cornerHandlesOf(ob).some((c) => dist(c, p) <= 9 / zoomK)) {
      drag.current = { kind: 'resize', id: ob.id, moved: false, start: ob, from: p }
      return true
    }
    // дверь или окно: держать и тянуть — вдоль стены, щелчок — выбрать стену
    const op = openingAt(view.scene, p, level, tol)
    if (op) {
      drag.current = { kind: 'opening', wallId: op.wall.id, slotId: op.slot.id, moved: false, from: p }
      return true
    }
    // пересечения стен: плюс — вернуть вырезанный кусок, красный кусок — убрать
    const piece: WallPiece | null = cuts ? (plusAt(cuts, p, plusR) ?? pieceAt(cuts, p, 4 / zoomK)) : null
    if (cuts && piece) {
      const restore = !!piece.cutId
      // наложенные стены на одной линии — вместе
      drag.current = { kind: 'cut', pieces: withTwins(cuts, piece, restore), restore, wallId: piece.wallId, from: p }
      return true
    }
    // стены из сплайнов выбираются через свою стену-сплайн; зоны — последними, после путей и стен
    const things = { ...view, walls: view.walls.filter((w) => !w.source_id), zones: [] }
    const id = hitAt(things, p) ?? hitSpline(view.scene, p, tol, level)?.id ?? hitAt({ ...view, walls: [], objects: [], lights: [], tokens: [], items: [] }, p)
    // пусто под курсором — рамка выбора: Shift добавляет, Alt убирает
    if (!id) {
      setBox({ a: p, b: p, mode: e.shiftKey ? 'add' : e.altKey ? 'sub' : 'set' })
      return true
    }
    // двойной клик по выбранному — окно свойств
    const now = performance.now()
    if (lastPick.current?.id === id && now - lastPick.current.t < 350) setInspect(true)
    lastPick.current = { id, t: now }
    toggle.current = e.shiftKey ? { id, from: p } : null
    const already = picked.includes(id)
    const next = e.shiftKey || already ? picked : expandGroups(map, [id])
    if (!e.shiftKey && !already) setPicked(next)
    const moving = (e.shiftKey ? [...new Set([...next, id])] : next).filter((x) => !map.walls.some((w) => w.id === x) && !map.zones.some((z) => z.id === x))
    drag.current = moving.length ? { kind: 'move', ids: moving, last: p, from: p, moved: false } : null
    return true
  }
  if (kind === 'move' && d?.kind === 'opening') {
    if (!d.moved && dist(d.from, p) * k < 3) return
    const first = !d.moved
    d.moved = true
    const reach = g ? g.cell_px * 1.5 : 60
    live(
      (m) =>
        withScene(m, (sc) => {
          const r = moveOpening(sc, d.wallId, d.slotId, p, level, reach)
          d.wallId = r.wallId
          return r.scene
        }),
      first,
    )
    return
  }
  if (kind === 'up' && d?.kind === 'opening') {
    drag.current = null
    if (!d.moved) {
      setSel(d.wallId)
      setPicked([d.wallId])
    }
    return
  }
  if (kind === 'move' && d?.kind === 'ring') {
    const first = !d.moved
    d.moved = true
    const ppf = map.grid.cell_px / map.grid.feet_per_cell
    live((m) => ({ ...m, lights: m.lights.map((l) => (l.id === d.id ? { ...l, ...dragRing(l, d.ring, dist(l, p) / ppf, !free) } : l)) }), first)
    return
  }
  if (kind === 'move' && d?.kind === 'cut') {
    // потянули кусок — это не вырезание, а перенос стены
    if (d.restore || dist(d.from, p) * k < 3) return
    const ids = expandGroups(map, [d.wallId])
    setPicked(ids)
    drag.current = { kind: 'move', ids, last: d.from, from: d.from, moved: false }
    return
  }
  if (kind === 'up' && d?.kind === 'cut') {
    drag.current = null
    if (dist(d.from, p) * k < 3) change((m) => withScene(m, (s) => ({ ...s, walls_art: applyPieces(s.walls_art, d.pieces, d.restore) })))
    return
  }
  if (kind === 'move' && d?.kind === 'resize') {
    const first = !d.moved
    d.moved = true
    live((m) => ({ ...m, objects: m.objects.map((o) => (o.id === d.id ? { ...o, ...resizeAt(o, d.start, d.from, p, e.altKey, free ? 0 : 0.05) } : o)) }), first)
    return
  }
  if (kind === 'move' && d?.kind === 'rotate') {
    const first = !d.moved
    d.moved = true
    live((m) => ({ ...m, objects: m.objects.map((o) => (o.id === d.id ? { ...o, rotation: rotationAt(o, p, free ? 0 : 15) } : o)) }), first)
    return
  }
  if (kind === 'move' && d?.kind === 'point') {
    const first = !d.moved
    d.moved = true
    const q = free ? p : { x: Math.round(p.x), y: Math.round(p.y) }
    live((m) => updateSpline(m, d.ref, (y) => ({ ...y, points: dragPoint(y.points, d.hit, q, !e.altKey) })), first)
    return
  }
  if (kind === 'move' && d?.kind === 'move') {
    if (!d.moved && dist(d.from, p) * k < 3) return
    const first = !d.moved
    d.moved = true
    const dx = Math.round(p.x - d.last.x)
    const dy = Math.round(p.y - d.last.y)
    if (!dx && !dy) return
    d.last = { x: d.last.x + dx, y: d.last.y + dy }
    live((m) => moveSelection(m, d.ids, dx, dy), first)
    return
  }
  if (kind === 'up') {
    if (toggle.current && dist(toggle.current.from, p) * k < 3) {
      const tg = toggle.current
      setPicked((cur) => expandGroups(map, toggleId(cur, tg.id)))
    }
    toggle.current = null
    drag.current = null
  }
}
