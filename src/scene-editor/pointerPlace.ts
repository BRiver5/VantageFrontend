/**
 * Мышь в редакторе сцены, ставящие инструменты: обставить помещение пресетом, объекты (ассет
 * или россыпь), кисть правил местности, свет, находка, жетон.
 */
import type { PointerEvent } from 'react'
import { cellOf, dist } from '../maps/geometry'
import type { MapItem, MapLight, Pt } from '../maps/types'
import { pointInPolygon } from '../scene/interiors'
import { uid } from './batch'
import type { EditorCtx } from './editorCtx'
import type { Drag } from './editorModel'
import { paintCell, placePick, placeToken, scatterAt } from './placing'
import type { PointerKind, PointerResult } from './pointerDraw'
import { runFill, spaceAt } from './spaces'

/** «Объекты» с пресетом помещения: подсветка помещения под курсором, клик — обставить */
export function roomFillPointer(E: EditorCtx, kind: PointerKind, p: Pt, e: PointerEvent): PointerResult {
  const { roomHover, roomProbe, g, setRoomHover, flash } = E
  if (kind === 'move') {
    // помещение под курсором: заливку считаем не на каждое движение (дорого на больших картах)
    if (roomHover && pointInPolygon(p, roomHover)) return
    const now = performance.now()
    const pr = roomProbe.current
    if (pr && now - pr.t < 90 && dist(pr.p, p) < g.cell_px * 0.5) return
    roomProbe.current = { p, t: now }
    setRoomHover(spaceAt(E, p)?.poly ?? null)
    return
  }
  if (kind === 'down') return e.button === 0
  if (kind === 'up' && e.button === 0) {
    const t = spaceAt(E, p)
    if (!t) return flash('Здесь нет помещения: наведите внутрь замкнутых стен')
    void runFill(E, t.poly, Math.floor(Math.random() * 1e9), [])
  }
}

/** «Объекты»: клик — выбранный ассет, с россыпью — протяжка кистью */
export function objectPointer(E: EditorCtx, kind: PointerKind, p: Pt, e: PointerEvent, d: Drag | null): PointerResult {
  const { drag, obj, pick, flash } = E
  const free = e.shiftKey
  if (kind === 'down') {
    if (e.button !== 0) return false
    if (obj.scatter) {
      drag.current = { kind: 'scatter', last: p }
      scatterAt(E, p, true)
      return true
    }
    if (!pick) {
      flash('Выберите ассет в панели снизу')
      return true
    }
    placePick(E, pick, p, obj.snap !== free)
    return true
  }
  if (d?.kind === 'scatter') {
    if (kind === 'move' && dist(d.last, p) >= obj.radius * (obj.preset ? 0.5 : 1)) {
      d.last = p
      scatterAt(E, p, false)
    }
    if (kind === 'up') drag.current = null
  }
}

/** правила местности: кисть по клеткам (первая клетка решает — ставить или снимать) */
export function rulesPointer(E: EditorCtx, kind: PointerKind, p: Pt, e: PointerEvent, d: Drag | null): PointerResult {
  const { drag, g, brush, map } = E
  if (kind === 'down') {
    if (e.button !== 0) return false
    const [c, r] = cellOf(g, p)
    const dd: Drag = {
      kind: 'paint',
      painted: new Set(),
      add: brush === 'up' || brush === 'down' ? true : !(map.terrain?.[brush] ?? []).includes(`${c},${r}`),
    }
    drag.current = dd
    paintCell(E, p, dd, true)
    return true
  }
  if (d?.kind === 'paint' && kind === 'move') paintCell(E, p, d, false)
  if (kind === 'up') drag.current = null
}

/** свет, находка, жетон — по клику; свет и находка сразу открывают свойства */
export function dropPointer(E: EditorCtx, kind: PointerKind, p: Pt, e: PointerEvent): PointerResult {
  const { tool, change, setSel, view, setTool, setInspect } = E
  if (kind === 'down') return e.button === 0
  if (kind !== 'up' || e.button !== 0) return
  if (tool === 'token') return placeToken(E, p)
  if (tool === 'light') {
    const l: MapLight = {
      id: uid('l'),
      x: Math.round(p.x),
      y: Math.round(p.y),
      elevation_ft: 5,
      bright_ft: 20,
      dim_ft: 20,
      color: '#ffd27a',
      angle: 360,
      rotation: 0,
      flicker: true,
      enabled: true,
    }
    change((m) => ({ ...m, lights: [...m.lights, l] }))
    setSel(l.id)
  } else {
    const chest = view.objects.find((o) => o.container && Math.abs(p.x - o.x) <= o.w / 2 && Math.abs(p.y - o.y) <= o.h / 2)
    const it: MapItem = {
      id: uid('i'),
      name: 'Находка',
      x: Math.round(p.x),
      y: Math.round(p.y),
      hidden: false,
      ...(chest ? { container_object_id: chest.id } : {}),
    }
    change((m) => ({ ...m, items: [...m.items, it] }))
    setSel(it.id)
  }
  setTool('select')
  setInspect(true)
}
