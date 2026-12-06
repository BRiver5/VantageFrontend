/**
 * Пересечения стен-сплайнов и вырезанные куски.
 *
 * Стены режутся точками пересечения (крест, Т-стык, наложение вдоль общего края) на куски.
 * Убрать можно только «внутренний» кусок: лежащий на другой стене (две стены на одной линии —
 * убираются обе) или внутри другой замкнутой стены (объект в объекте). Внешний контур не трогается.
 *
 * Убранный кусок — проём «пролом» (рендер и игровые стены его понимают, схема сервера та же)
 * с id «cut~on~<стена>~…» или «cut~in~<стена>~…»: это правило, а не место. При правке
 * геометрии resolveCuts пересчитывает проёмы по правилам: подвинул стену — общий край
 * убран на новом месте; увёл совсем — стена снова целая. Доли — от длины ломаной (flatten).
 */
import type { Pt } from '../maps/types'
import { cumulative, flatten, slice } from './spline'
import type { DoorSlot, SceneWall } from './types'

const TOL = 1.5

export const isCut = (d: DoorSlot) => d.kind === 'gap' && d.id.startsWith('cut')

interface Line {
  poly: Pt[]
  acc: number[]
  total: number
}

function lineOf(w: SceneWall): Line | null {
  const poly = flatten(w.points, w.closed)
  if (poly.length < 2) return null
  const acc = cumulative(poly)
  const total = acc[acc.length - 1]
  return total > 0 ? { poly, acc, total } : null
}

const cross = (ax: number, ay: number, bx: number, by: number) => ax * by - ay * bx

/** Пересечения двух ломаных: точки и где они на каждой (длина от начала). */
function crossLines(A: Line, B: Line, out: { p: Pt; sa: number; sb: number }[]) {
  for (let i = 0; i + 1 < A.poly.length; i++) {
    const a1 = A.poly[i]
    const a2 = A.poly[i + 1]
    const dx1 = a2.x - a1.x
    const dy1 = a2.y - a1.y
    const l1 = Math.hypot(dx1, dy1)
    if (l1 < 1e-9) continue
    for (let j = 0; j + 1 < B.poly.length; j++) {
      const b1 = B.poly[j]
      const b2 = B.poly[j + 1]
      const dx2 = b2.x - b1.x
      const dy2 = b2.y - b1.y
      const l2 = Math.hypot(dx2, dy2)
      if (l2 < 1e-9) continue
      const den = cross(dx1, dy1, dx2, dy2)
      const wx = b1.x - a1.x
      const wy = b1.y - a1.y
      if (Math.abs(den) > 1e-6 * l1 * l2) {
        const t = cross(wx, wy, dx2, dy2) / den
        const u = cross(wx, wy, dx1, dy1) / den
        const ea = TOL / l1
        const eb = TOL / l2
        if (t < -ea || t > 1 + ea || u < -eb || u > 1 + eb) continue
        const tc = Math.min(1, Math.max(0, t))
        const uc = Math.min(1, Math.max(0, u))
        out.push({ p: { x: a1.x + dx1 * tc, y: a1.y + dy1 * tc }, sa: A.acc[i] + tc * l1, sb: B.acc[j] + uc * l2 })
        continue
      }
      // параллельны: на одной прямой — общий отрезок, его концы — точки пересечения
      if (Math.abs(cross(dx1, dy1, wx, wy)) / l1 > TOL) continue
      const proj = (q: Pt) => ((q.x - a1.x) * dx1 + (q.y - a1.y) * dy1) / (l1 * l1)
      const t0 = Math.max(0, Math.min(proj(b1), proj(b2)))
      const t1 = Math.min(1, Math.max(proj(b1), proj(b2)))
      if ((t1 - t0) * l1 < TOL) continue
      for (const t of [t0, t1]) {
        const p = { x: a1.x + dx1 * t, y: a1.y + dy1 * t }
        const u = ((p.x - b1.x) * dx2 + (p.y - b1.y) * dy2) / (l2 * l2)
        out.push({ p, sa: A.acc[i] + t * l1, sb: B.acc[j] + Math.min(1, Math.max(0, u)) * l2 })
      }
    }
  }
}

export interface WallPiece {
  wallId: string
  /** доли длины стены: обычно один отрезок, у замкнутой через начало — два */
  spans: { from: number; to: number }[]
  /** ломаная куска — для подсветки и попадания */
  polys: Pt[][]
  width: number
  /** кусок уже вырезан: id проёма */
  cutId: string | null
  /** стены, на которых кусок лежит (одна линия) */
  on: string[]
  /** замкнутые стены, внутри которых кусок */
  inside: string[]
}

export interface WallCuts {
  /** точки пересечения (ромбики) */
  points: Pt[]
  pieces: WallPiece[]
}

const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol

function distToPoly(p: Pt, poly: Pt[]): number {
  let best = Infinity
  for (let i = 0; i + 1 < poly.length; i++) {
    const a = poly[i]
    const b = poly[i + 1]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const l2 = dx * dx + dy * dy
    const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
    best = Math.min(best, Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t)))
  }
  return best
}

function inPolygon(p: Pt, poly: Pt[]): boolean {
  let ins = false
  for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
    const A = poly[a]
    const B = poly[b]
    if (A.y > p.y !== B.y > p.y && p.x < ((B.x - A.x) * (p.y - A.y)) / (B.y - A.y) + A.x) ins = !ins
  }
  return ins
}

/** точки ломаной через шаг step (с концами) — для сравнения формы кусков */
function samples(poly: Pt[], step: number): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i + 1 < poly.length; i++) {
    const a = poly[i]
    const b = poly[i + 1]
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step))
    for (let k = 0; k < n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })
  }
  if (poly.length) out.push(poly[poly.length - 1])
  return out
}

/** весь кусок лежит на ломаной line (в пределах tol) */
const lies = (pc: Pick<WallPiece, 'polys'>, line: Pt[], tol: number) => pc.polys.every((q) => samples(q, 8).every((p) => distToPoly(p, line) <= tol))

/** Середина куска (по длине самой длинной части) — где плюс и где проверка «внутри». */
export function plusOf(pc: Pick<WallPiece, 'polys'>): Pt {
  const poly = pc.polys.reduce((a, b) => (cumulative(b).at(-1)! > cumulative(a).at(-1)! ? b : a), pc.polys[0])
  const acc = cumulative(poly)
  const half = acc[acc.length - 1] / 2
  let i = 0
  while (i + 2 < acc.length && acc[i + 1] < half) i++
  const a = poly[i]
  const b = poly[i + 1] ?? a
  const seg = acc[i + 1] - acc[i] || 1
  const t = (half - acc[i]) / seg
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

/** Пересечения и куски всех стен (стены без пересечений кусков не дают). */
export function wallCuts(walls: SceneWall[]): WallCuts {
  const lines = walls.map(lineOf)
  const marks = walls.map(() => [] as number[])
  const points: Pt[] = []
  for (let a = 0; a < walls.length; a++)
    for (let b = a + 1; b < walls.length; b++) {
      const A = lines[a]
      const B = lines[b]
      if (!A || !B || (walls[a].level_id ?? null) !== (walls[b].level_id ?? null)) continue
      const hits: { p: Pt; sa: number; sb: number }[] = []
      crossLines(A, B, hits)
      for (const h of hits) {
        marks[a].push(h.sa)
        marks[b].push(h.sb)
        if (!points.some((q) => Math.hypot(q.x - h.p.x, q.y - h.p.y) <= TOL * 2)) points.push(h.p)
      }
    }
  const pieces: WallPiece[] = []
  walls.forEach((w, i) => {
    const L = lines[i]
    if (!L || !marks[i].length) return
    // точки на стене по порядку, без повторов; у открытой — без самых концов
    const s = [...marks[i]].sort((x, y) => x - y).filter((v, k, arr) => !k || !near(v, arr[k - 1], TOL))
    const inner = w.closed ? s.filter((v) => !near(v, L.total, TOL)) : s.filter((v) => !near(v, 0, TOL) && !near(v, L.total, TOL))
    // стена лишь касается другой концом — резать нечего
    if (!inner.length) return
    const spansList: { from: number; to: number }[][] = []
    if (w.closed) {
      for (let k = 0; k + 1 < inner.length; k++) spansList.push([{ from: inner[k], to: inner[k + 1] }])
      const last = inner[inner.length - 1]
      const first = inner[0]
      spansList.push(near(first, 0, TOL) ? [{ from: last, to: L.total }] : [{ from: last, to: L.total }, { from: 0, to: first }])
    } else {
      const b = [0, ...inner, L.total]
      for (let k = 0; k + 1 < b.length; k++) spansList.push([{ from: b[k], to: b[k + 1] }])
    }
    for (const sp of spansList) {
      const spans = sp.filter((x) => x.to - x.from > TOL).map((x) => ({ from: x.from / L.total, to: x.to / L.total }))
      if (!spans.length) continue
      const cut = w.doors.find((d) => isCut(d) && spans.some((x) => near(d.from_t, x.from, 1e-4) && near(d.to_t, x.to, 1e-4)))
      const polys = spans.map((x) => slice(L.poly, L.acc, x.from * L.total, x.to * L.total))
      const on: string[] = []
      const inside: string[] = []
      const mid = plusOf({ polys })
      walls.forEach((o, j) => {
        const O = lines[j]
        if (j === i || !O || (o.level_id ?? null) !== (w.level_id ?? null)) return
        if (lies({ polys }, O.poly, TOL * 2)) on.push(o.id)
        else if (o.closed && inPolygon(mid, O.poly) && distToPoly(mid, O.poly) > o.width / 2 + TOL) inside.push(o.id)
      })
      pieces.push({ wallId: w.id, spans, polys, width: w.width, cutId: cut?.id ?? null, on, inside })
    }
  })
  return { points, pieces }
}

/** кусок можно убрать: лежит на другой стене или внутри другой замкнутой */
export const cuttable = (pc: WallPiece) => pc.on.length > 0 || pc.inside.length > 0

/** Целый «внутренний» кусок под курсором: ближайший, в пределах толщины стены + tol. */
export function pieceAt(cuts: WallCuts, p: Pt, tol: number): WallPiece | null {
  let best: WallPiece | null = null
  let bd = Infinity
  for (const pc of cuts.pieces) {
    if (pc.cutId || !cuttable(pc)) continue
    const d = Math.min(...pc.polys.map((q) => distToPoly(p, q)))
    if (d <= pc.width / 2 + tol && d < bd) {
      bd = d
      best = pc
    }
  }
  return best
}

/** Вырезанный кусок под курсором — по зелёному плюсу (радиус r). */
export function plusAt(cuts: WallCuts, p: Pt, r: number): WallPiece | null {
  for (const pc of cuts.pieces) {
    if (!pc.cutId) continue
    const q = plusOf(pc)
    if (Math.hypot(p.x - q.x, p.y - q.y) <= r) return pc
  }
  return null
}

/** правило куска: на какой стене или внутри какой он лежит */
const ruleOf = (pc: WallPiece): string | null => (pc.on.length ? `on~${pc.on[0]}` : pc.inside.length ? `in~${pc.inside[0]}` : null)
const ruleOfId = (id: string): string | null => {
  const m = /^cut~(on|in)~(.+)~[^~]+$/.exec(id)
  return m ? `${m[1]}~${m[2]}` : null
}

let seq = 0
function slotsFor(pc: WallPiece, rule: string): DoorSlot[] {
  const tag = `${Date.now().toString(36)}${(seq++).toString(36)}`
  return pc.spans.map((s, i) => ({ id: `cut~${rule}~${tag}${pc.spans.length > 1 ? `-${i}` : ''}`, from_t: s.from, to_t: s.to, kind: 'gap' as const }))
}

/** Убрать кусок: проёмы «пролом» по его долям, id — с правилом. */
export function cutPiece(w: SceneWall, pc: WallPiece): SceneWall {
  const rule = ruleOf(pc)
  if (!rule) return w
  return { ...w, doors: [...w.doors, ...slotsFor(pc, rule)] }
}

/** Вернуть кусок: убрать его проёмы (у замкнутой через начало их два). */
export function restorePiece(w: SceneWall, pc: WallPiece): SceneWall {
  const ids = new Set<string>()
  for (const d of w.doors) if (isCut(d) && pc.spans.some((x) => near(d.from_t, x.from, 1e-4) && near(d.to_t, x.to, 1e-4))) ids.add(d.id)
  return { ...w, doors: w.doors.filter((d) => !ids.has(d.id)) }
}

/**
 * Кусок и совпадающие с ним куски других стен (стены наложены на одной линии):
 * убирать и возвращать — вместе. cut — искать среди вырезанных (true) или целых (false).
 */
export function withTwins(cuts: WallCuts, pc: WallPiece, cut: boolean): WallPiece[] {
  if (!pc.on.length) return [pc]
  return [pc, ...cuts.pieces.filter((x) => x !== pc && pc.on.includes(x.wallId) && x.on.includes(pc.wallId) && !!x.cutId === cut && lies(x, pc.polys.flat(), TOL * 2) && lies(pc, x.polys.flat(), TOL * 2))]
}

/** Убрать или вернуть куски (с двойниками) в списке стен. */
export function applyPieces(walls: SceneWall[], pieces: WallPiece[], restore: boolean): SceneWall[] {
  return walls.map((w) => pieces.filter((pc) => pc.wallId === w.id).reduce((acc, pc) => (restore ? restorePiece(acc, pc) : cutPiece(acc, pc)), w))
}

/**
 * Пересчитать вырезки по правилам после правки геометрии (перенос, точки):
 * кусок, который снова лежит на той же стене / внутри неё, — убран; правила без кусков пропадают.
 * Стены без изменений возвращаются теми же объектами.
 */
export function resolveCuts(walls: SceneWall[]): SceneWall[] {
  if (!walls.some((w) => w.doors.some(isCut))) return walls
  const rules = new Map<string, Set<string>>()
  for (const w of walls) {
    const set = new Set<string>()
    for (const d of w.doors) {
      const r = isCut(d) ? ruleOfId(d.id) : null
      if (r) set.add(r)
    }
    if (set.size) rules.set(w.id, set)
  }
  const bare = walls.map((w) => (w.doors.some(isCut) ? { ...w, doors: w.doors.filter((d) => !isCut(d)) } : w))
  const c = wallCuts(bare)
  const add = new Map<string, DoorSlot[]>()
  for (const pc of c.pieces) {
    const want = rules.get(pc.wallId)
    if (!want) continue
    const rule = [...pc.on.map((id) => `on~${id}`), ...pc.inside.map((id) => `in~${id}`)].find((r) => want.has(r))
    if (rule) add.set(pc.wallId, [...(add.get(pc.wallId) ?? []), ...slotsFor(pc, rule)])
  }
  return walls.map((w, i) => {
    if (!w.doors.some(isCut)) return w
    const next = [...bare[i].doors, ...(add.get(w.id) ?? [])]
    const same = (a: DoorSlot[], b: DoorSlot[]) => a.length === b.length && a.every((d, k) => d.kind === b[k].kind && near(d.from_t, b[k].from_t, 1e-6) && near(d.to_t, b[k].to_t, 1e-6))
    return same(next, w.doors) ? w : { ...w, doors: next }
  })
}
