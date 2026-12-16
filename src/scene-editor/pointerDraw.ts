/**
 * Мышь в редакторе сцены: правая кнопка (колёса двери, объекта, стены, пространства, времени)
 * и рисующие инструменты — черновик по кликам (игровая стена, дверь, окно, зона, стена линией),
 * стена протяжкой, кисти рельефа и воды, помещения, пути.
 * Каждый обработчик получает d — протяжку на момент события — и возвращает то же, что onPointer холста.
 */
import type { PointerEvent } from 'react'
import { dist } from '../maps/geometry'
import { gridSize } from '../maps/hex'
import { overlayImage } from '../maps/render/sceneEdit'
import type { MapObject, Pt } from '../maps/types'
import { textureUrl } from '../scene/SceneRenderer'
import { blockersOf, enclosedArea, interiorAt } from '../scene/interiors'
import { openingAt } from '../scene/openings'
import type { ReliefStroke, SceneInterior, WaterStroke } from '../scene/types'
import { uid } from './batch'
import { hitAt } from './edit'
import type { EditorCtx } from './editorCtx'
import type { Drag } from './editorModel'
import { wallOf } from './geometry'
import { hitSpline, newPath, newWall, shapePoints, withScene } from './sceneOps'
import { spaceAt } from './spaces'
import type { WallMode } from './types'
import { SIZE as WHEEL_SIZE } from './wheelGeom'

export type PointerKind = 'down' | 'move' | 'up'
export type PointerResult = boolean | void

/** центр колеса объекта: справа от его рамки на экране, не влезает — слева */
function wheelBeside(E: EditorCtx, o: MapObject, e: { clientX: number; clientY: number }) {
  const cv = E.canvas.current
  if (!cv) return { x: e.clientX, y: e.clientY }
  const k = cv.zoom()
  const s = o.scale ?? 1
  const a = (o.rotation * Math.PI) / 180
  const hw = ((Math.abs(Math.cos(a)) * o.w + Math.abs(Math.sin(a)) * o.h) * s * k) / 2
  const c = cv.toClient(o)
  const half = WHEEL_SIZE / 2
  const right = c.x + hw + 14 + half
  const x = right + half <= window.innerWidth - 8 ? right : c.x - hw - 14 - half
  return { x, y: c.y }
}

/**
 * ПКМ — всегда к выбору; дверь/окно — его колесо, объект — его, стена — что встроить,
 * пространство в стенах — его, иначе время и погода
 */
export function menuPointer(E: EditorCtx, p: Pt, e: PointerEvent): PointerResult {
  const { tool, setTool, view, level, tol, setSel } = E
  if (tool !== 'select') setTool('select')
  const op = openingAt(view.scene, p, level, tol)
  if (op) {
    setSel(op.wall.id)
    E.setOpenMenu({ x: e.clientX, y: e.clientY, wallId: op.wall.id, slotId: op.slot.id })
    return true
  }
  const hitObj = hitAt({ ...view, walls: [], lights: [], tokens: [], items: [], zones: [] }, p)
  if (hitObj) {
    setSel(hitObj)
    const o = view.objects.find((x) => x.id === hitObj)!
    E.setObjMenu({ ...wheelBeside(E, o, e), id: hitObj })
    if (o.image_url) overlayImage(textureUrl(o.image_url), () => E.setOutlineReady((n) => n + 1))
    return true
  }
  const wallHit = hitSpline(view.scene, p, tol, level)
  if (wallHit?.kind === 'wall') {
    setSel(wallHit.id)
    E.setWallMenu({ x: e.clientX, y: e.clientY, wallId: wallHit.id, p })
    return true
  }
  const t = spaceAt(E, p)
  if (t) E.setSpaceMenu({ x: e.clientX, y: e.clientY, t })
  else E.setRadial({ x: e.clientX, y: e.clientY })
  return true
}

/** ломаные по кликам: игровая стена, зона, стена линией; дверь и окно — двумя точками */
export function draftPointer(E: EditorCtx, kind: PointerKind, p: Pt, e: PointerEvent): PointerResult {
  const { snap, lastClick, finishDraft, tool, draft, change, setDraft } = E
  const free = e.shiftKey
  if (kind === 'down') return e.button === 0
  if (kind === 'up' && e.button === 0) {
    const q = snap(p, free)
    const now = performance.now()
    const dbl = now - lastClick.current < 320
    lastClick.current = now
    if (dbl) return finishDraft()
    if (tool === 'door' || tool === 'window') {
      if (draft.length === 1) {
        if (dist(draft[0], q) > 1) change((m) => ({ ...m, walls: [...m.walls, wallOf(tool, draft[0], q)] }))
        setDraft([])
      } else setDraft([q])
      return
    }
    setDraft((dr) => (dr.length && dist(dr[dr.length - 1], q) < 1 ? dr : [...dr, q]))
  }
}

/** стена от руки, прямоугольником, кругом — протяжкой */
export function wallPointer(E: EditorCtx, kind: PointerKind, p: Pt, e: PointerEvent, d: Drag | null): PointerResult {
  const { drag, wallMode, snap, setHover, k, wallDef, level, change, setSel } = E
  const free = e.shiftKey
  if (kind === 'down') {
    if (e.button !== 0) return false
    drag.current = { kind: 'shape', raw: [wallMode === 'free' ? p : snap(p, free)] }
    return true
  }
  if (d?.kind !== 'shape') return
  const q = wallMode === 'free' ? p : snap(p, free)
  if (kind === 'move') {
    d.raw = wallMode === 'free' ? [...d.raw, q] : [d.raw[0], q]
    setHover(q)
    return
  }
  drag.current = null
  if (d.raw.length < 2 || dist(d.raw[0], d.raw[d.raw.length - 1]) < 4) return
  const sp = shapePoints(wallMode as Exclude<WallMode, 'game' | 'line'>, d.raw, 4 / k)
  const w = newWall(wallDef, wallMode as Exclude<WallMode, 'game'>, sp.points, sp.closed, level)
  change((m) => withScene(m, (s) => ({ ...s, walls_art: [...s.walls_art, w] })))
  setSel(w.id)
}

/** кисть высот: мазок протяжкой, на отпускании — в рельеф сцены */
export function reliefPointer(E: EditorCtx, kind: PointerKind, p: Pt, e: PointerEvent, d: Drag | null): PointerResult {
  const { drag, setHover, reliefBrush, level, onScene } = E
  if (kind === 'down') {
    if (e.button !== 0) return false
    drag.current = { kind: 'relief', raw: [p], erase: e.shiftKey }
    setHover(p)
    return true
  }
  if (d?.kind !== 'relief') return
  if (kind === 'move') {
    if (dist(d.raw[d.raw.length - 1], p) >= Math.max(2, reliefBrush.radius * 0.25)) d.raw.push({ x: Math.round(p.x), y: Math.round(p.y) })
    return
  }
  drag.current = null
  const b = reliefBrush
  const stroke: ReliefStroke = {
    id: uid('rl'),
    points: d.raw.map((q) => ({ x: Math.round(q.x), y: Math.round(q.y) })),
    radius: b.radius,
    height_ft: d.erase ? 0 : b.height_ft,
    mode: d.erase ? 'set' : b.mode,
    level_id: level,
  }
  onScene((s) => ({ ...s, relief: { ...(s.relief ?? {}), strokes: [...(s.relief?.strokes ?? []), stroke] } }))
}

/** кисть воды: мазок протяжкой, на отпускании — в воду сцены (Shift или «Суша» — стереть) */
export function waterPointer(E: EditorCtx, kind: PointerKind, p: Pt, e: PointerEvent, d: Drag | null): PointerResult {
  const { drag, setHover, waterBrush, scene, onScene } = E
  if (kind === 'down') {
    if (e.button !== 0) return false
    drag.current = { kind: 'water', raw: [p], erase: e.shiftKey || waterBrush.erase }
    setHover(p)
    return true
  }
  if (d?.kind !== 'water') return
  if (kind === 'move') {
    if (dist(d.raw[d.raw.length - 1], p) >= Math.max(2, waterBrush.radius * 0.25)) d.raw.push({ x: Math.round(p.x), y: Math.round(p.y) })
    return
  }
  drag.current = null
  const stroke: WaterStroke = {
    id: uid('wt'),
    points: d.raw.map((q) => ({ x: Math.round(q.x), y: Math.round(q.y) })),
    radius: waterBrush.radius,
    ...(d.erase ? { erase: true } : {}),
  }
  // стирать нечего — мазок суши не храним
  if (d.erase && !scene.water?.strokes?.length) return
  onScene((sc) => ({ ...sc, water: { style: 'lake', waves: 1, ...(sc.water ?? {}), strokes: [...(sc.water?.strokes ?? []), stroke] } }))
}

/** помещения: клик по помещению — выбрать, по замкнутому стенами месту — сделать помещение */
export function roomPointer(E: EditorCtx, kind: PointerKind, p: Pt, e: PointerEvent): PointerResult {
  const { scene, level, selRoom, setSelRoom, g, map, flash, roomLight, onScene } = E
  if (kind === 'down') return e.button === 0
  if (kind !== 'up' || e.button !== 0) return
  const have = interiorAt(scene, p, level)
  if (have) {
    setSelRoom(have.id === selRoom ? null : have.id)
    return
  }
  const size = gridSize(g)
  const poly = enclosedArea(blockersOf(scene, map.walls, level), size.w + g.offset_x, size.h + g.offset_y, p)
  if (!poly) {
    setSelRoom(null)
    flash('Здесь нет замкнутого пространства: стены должны сомкнуться (двери и окна не мешают, пролом — мешает)')
    return
  }
  const room: SceneInterior = { id: uid('room'), points: poly, light: roomLight, level_id: level }
  onScene((sc) => ({ ...sc, interiors: [...(sc.interiors ?? []), room] }))
  setSelRoom(room.id)
}

/** путь: клики (сглаживается) или протяжка от руки */
export function pathPointer(E: EditorCtx, kind: PointerKind, p: Pt, e: PointerEvent, d: Drag | null): PointerResult {
  const { drag, k, pathDef, level, change, setSel, setDraft, lastClick, finishDraft } = E
  if (kind === 'down') {
    if (e.button !== 0) return false
    drag.current = { kind: 'path', raw: [p], down: p, free: false }
    return true
  }
  if (d?.kind !== 'path') return
  if (kind === 'move') {
    if (!d.free && dist(d.down, p) * k > 8) d.free = true
    if (d.free) d.raw.push(p)
    return
  }
  drag.current = null
  if (d.free && d.raw.length > 2) {
    const pts = shapePoints('free', d.raw, 6 / k).points
    const np = newPath(pathDef, pts, level)
    change((m) => withScene(m, (s) => ({ ...s, paths: [...s.paths, np] })))
    setSel(np.id)
    setDraft([])
    return
  }
  const now = performance.now()
  const dbl = now - lastClick.current < 320
  lastClick.current = now
  if (dbl) return finishDraft()
  const q = { x: Math.round(p.x), y: Math.round(p.y) }
  setDraft((dr) => (dr.length && dist(dr[dr.length - 1], q) < 2 ? dr : [...dr, q]))
}
