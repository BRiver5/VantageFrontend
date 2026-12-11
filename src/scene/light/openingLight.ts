/**
 * Свет снаружи через двери и окна в помещения под крышей: пятно на полу.
 *
 * Дверь (и проём без двери) — пятно от самого порога внутрь, чуть расходится. Окно не от пола:
 * пятно начинается на расстоянии от стены (подоконник) и сдвинуто по ходу солнца. Солнце светит
 * внутрь — пятно длиннее и ярче; с другой стороны — только рассеянный свет неба, коротко и слабо.
 * Цвет — окружение снаружи (ночью тёмное — пятна не видно), рисуется в карте освещённости.
 */
import type { Pt } from '../../maps/types'
import { DOOR_TOP, isOwn, SILL, slotGeom, WINDOW_TOP } from '../openings'
import type { DoorSlot, MapScene, SceneInterior } from '../types'

export interface OpeningPatch {
  /** четырёхугольник пятна: ближний край (0, 1), дальний (2, 3) */
  poly: Pt[]
  near: Pt
  far: Pt
  /** 0..1 — сколько света снаружи */
  strength: number
  /** насколько гаснет к дальнему краю: 1 — до нуля (рассеянный), меньше — чёткое солнечное пятно */
  fade: number
  room: SceneInterior
}

/** сколько света пропускает проём; 0 — закрыт */
export function openingPass(d: DoorSlot): number {
  if (d.kind === 'gap') return 0.95
  if (d.kind === 'door') {
    if (d.style === 'bars') return d.open ? 0.95 : 0.7
    return d.open ? 0.95 : 0
  }
  const style = d.style ?? 'glass'
  if (style === 'shutters') return d.open ? 0.85 : 0
  if (style === 'slit') return 0.5
  if (style === 'bars') return 0.8
  return d.open ? 0.85 : 0.55
}

function inside(poly: readonly Pt[], p: Pt): boolean {
  let r = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) r = !r
  }
  return r
}

/**
 * Пятна света для помещений rooms (под крышей).
 * sunAngle — куда падают тени (градусы), sunUp — 0..1, насколько солнце сейчас светит,
 * shadowLen — длина теней сцены (world.shadow_length: низкое солнце — длинные), ppf — пикселей на фут.
 *
 * Солнце светит в проём — пятно = проём, спроецированный лучом на пол: у двери от порога до
 * проекции её верха, у окна — от проекции подоконника до проекции верха (поодаль от стены).
 * Длина — как у теней стен, с усилением к закату: вечером низкое солнце — длинное пятно.
 * Солнце с другой стороны (или его нет) — только рассеянный свет неба: короткое бледное пятно у проёма.
 */
export function openingPatches(
  scene: MapScene | null | undefined,
  rooms: readonly SceneInterior[],
  sunAngle: number,
  sunUp: number,
  shadowLen: number,
  ppf: number,
): OpeningPatch[] {
  if (!scene || !rooms.length) return []
  const out: OpeningPatch[] = []
  const sa = (sunAngle * Math.PI) / 180
  const sun = { x: Math.cos(sa), y: Math.sin(sa) }
  // как тени стен (высота × ppf × shadowLen × 0.5), но с усилением к закату: у пола свет от низкого
  // солнца тянется намного дальше, чем стилизованные короткие тени (полдень ×1.35, закат ×~2.8)
  const sl = Math.max(0, shadowLen)
  const k = ppf * sl * 0.5 * (1 + sl)
  for (const w of scene.walls_art) {
    for (const d of w.doors) {
      if (!isOwn(d)) continue
      const pass = openingPass(d)
      if (pass <= 0) continue
      const { a, b, mid } = slotGeom(w, d)
      let L = Math.hypot(b.x - a.x, b.y - a.y)
      if (L < 2) continue
      const u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L }
      let A = a
      let B = b
      // бойница — узкая щель посередине
      if (d.kind === 'window' && d.style === 'slit') {
        L *= 0.3
        A = { x: mid.x - (u.x * L) / 2, y: mid.y - (u.y * L) / 2 }
        B = { x: mid.x + (u.x * L) / 2, y: mid.y + (u.y * L) / 2 }
      }
      const probe = Math.max(4, w.width)
      for (const room of rooms) {
        if (room.roof === false || room.points.length < 3) continue
        if ((room.level_id ?? null) !== (w.level_id ?? null) && room.level_id != null && w.level_id != null) continue
        // внутрь — та сторона, где помещение
        let n = { x: -u.y, y: u.x }
        if (!inside(room.points, { x: mid.x + n.x * probe, y: mid.y + n.y * probe })) {
          n = { x: -n.x, y: -n.y }
          if (!inside(room.points, { x: mid.x + n.x * probe, y: mid.y + n.y * probe })) continue
        }
        const half = w.width / 2
        const quad = (dir: Pt, d0: number, d1: number, spread = 0) => {
          const at = (p: Pt, dist: number, sp: number) => ({ x: p.x + n.x * half + dir.x * dist + u.x * sp, y: p.y + n.y * half + dir.y * dist + u.y * sp })
          const c = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }
          return { poly: [at(A, d0, 0), at(B, d0, 0), at(B, d1, spread), at(A, d1, -spread)], near: at(c, d0, 0), far: at(c, d1, 0) }
        }
        const window = d.kind === 'window'
        // рассеянный свет неба — всегда днём, коротко и бледно
        const sky = quad(n, 0, L * (window ? 0.35 : 0.55), L * 0.12)
        out.push({ ...sky, strength: pass * 0.35, fade: 1, room })
        // прямое солнце — если светит внутрь
        const into = sun.x * n.x + sun.y * n.y
        if (sunUp > 0.02 && into > 0.05 && k > 0) {
          // луч на полу: по ходу солнца, на фут высоты — k пикселей вдоль, делённых на «внутрь»
          const dir = { x: sun.x / into, y: sun.y / into }
          const d0 = window ? SILL * k * into : 0
          const d1 = (window ? WINDOW_TOP : DOOR_TOP) * k * into
          const beam = quad(dir, d0, Math.max(d0 + 2, d1))
          out.push({ ...beam, strength: pass * Math.min(1, sunUp) * Math.min(1, 0.55 + into * 0.6), fade: 0.35, room })
        }
        break
      }
    }
  }
  return out
}
