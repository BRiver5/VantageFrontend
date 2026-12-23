/**
 * Отрисовка плана сервера (генератор версии 3) текстурами боевых карт: трава, поля, мостовая, вода моря и
 * реки одним цветом без шва в устье, набережные, причалы, лодки, мосты, дома с черепицей вдоль длинной
 * стороны, деревья с тенями, стены и башни.
 *
 * План рисуется один раз: сразу целиком в 1024 px, потом в фоне плитками 3×3 по 2048 px; приближение и
 * сдвиг только масштабируют готовые картинки (CityPainter.draw). Нет текстур — те же формы цветом.
 */
import type { Pt } from './cityGen'
import type { ServerPlan, ServerWard } from './serverPlan'
import type { CityTex, Img } from './cityTex'

type BB = [number, number, number, number]
interface Tree {
  p: Pt
  img: number
  bush: boolean
  s: number
  a: number
}

const ROW_M = 1.7 // ряд черепицы, м

function bbox(p: Pt[]): BB {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const [x, y] of p) {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  return [x0, y0, x1, y1]
}

/** Число 0…1 по строке: облик дома и поля не меняется от перерисовки */
export function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}

function rngOf(seed: number) {
  let a = seed >>> 0 || 1
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function inside([x, y]: Pt, p: Pt[]): boolean {
  let c = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i]
    const [xj, yj] = p[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

function segDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const l = dx * dx + dy * dy
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
}

const poly = (c: CanvasRenderingContext2D, p: Pt[]) => {
  c.beginPath()
  p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.closePath()
}
const line = (c: CanvasRenderingContext2D, p: Pt[]) => {
  c.beginPath()
  p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
}

/** Силуэт картинки чёрным — тень дерева */
const shadows = new WeakMap<Img, HTMLCanvasElement>()
function shadowOf(im: Img): HTMLCanvasElement {
  let s = shadows.get(im)
  if (!s) {
    s = document.createElement('canvas')
    s.width = im.width
    s.height = im.height
    const x = s.getContext('2d')!
    x.drawImage(im, 0, 0)
    x.globalCompositeOperation = 'source-in'
    x.fillStyle = '#000'
    x.fillRect(0, 0, s.width, s.height)
    shadows.set(im, s)
  }
  return s
}

/** Узор картинки шириной metres метров, повёрнутый на angle, со сдвигом (ox, oy) */
function pat(c: CanvasRenderingContext2D, im: Img, metres: number, angle = 0, ox = 0, oy = 0): CanvasPattern | string {
  const p = c.createPattern(im, 'repeat')
  if (!p) return '#888'
  const k = metres / im.width
  p.setTransform(new DOMMatrix().translate(ox, oy).rotate((angle * 180) / Math.PI).scale(k))
  return p
}

/** Русло переменной ширины: трапеции между точками и круги в точках, все одного обхода — заливка без дыр */
function riverPath(r: Pt[], w: number[], extra: number): Path2D {
  const P = new Path2D()
  const nrm = (i: number): Pt => {
    const a = r[Math.max(0, i - 1)]
    const b = r[Math.min(r.length - 1, i + 1)]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const l = Math.hypot(dx, dy) || 1
    return [-dy / l, dx / l]
  }
  for (let i = 0; i < r.length; i++) {
    const h = (w[i] ?? w[w.length - 1] ?? 20) / 2 + extra
    P.moveTo(r[i][0] + h, r[i][1])
    P.arc(r[i][0], r[i][1], h, 0, Math.PI * 2)
    if (!i) continue
    const n0 = nrm(i - 1)
    const n1 = nrm(i)
    const h0 = (w[i - 1] ?? 20) / 2 + extra
    const a = r[i - 1]
    const b = r[i]
    const q: Pt[] = [
      [a[0] + n0[0] * h0, a[1] + n0[1] * h0],
      [b[0] + n1[0] * h, b[1] + n1[1] * h],
      [b[0] - n1[0] * h, b[1] - n1[1] * h],
      [a[0] - n0[0] * h0, a[1] - n0[1] * h0],
    ]
    let s = 0
    for (let k = 0; k < 4; k++) {
      const u = q[k]
      const v = q[(k + 1) % 4]
      s += u[0] * v[1] - v[0] * u[1]
    }
    if (s < 0) q.reverse()
    P.moveTo(q[0][0], q[0][1])
    for (let k = 1; k < 4; k++) P.lineTo(q[k][0], q[k][1])
    P.closePath()
  }
  return P
}

interface Prepared {
  wardBB: Map<ServerWard, BB>
  houseBB: Map<string, BB>
  trees: Tree[]
}

/** Деревья по кварталам: густоту задаёт сервер (w.trees), здесь только раскладка — от id квартала */
function prepare(plan: ServerPlan): Prepared {
  const wardBB = new Map<ServerWard, BB>()
  const houseBB = new Map<string, BB>()
  const trees: Tree[] = []
  const river = plan.river
  const rw = plan.river_width ?? []
  const nearRiver = (p: Pt) => {
    if (!river) return Infinity
    let best = Infinity
    for (let i = 1; i < river.length; i++) best = Math.min(best, segDist(p, river[i - 1], river[i]) - (rw[i] ?? 20) / 2)
    return best
  }
  const nearRoad = (p: Pt) => plan.streets.some((l) => l.some((_, i) => i > 0 && segDist(p, l[i - 1], l[i]) < 7))
  for (const w of plan.wards) {
    const bb = bbox(w.poly)
    wardBB.set(w, bb)
    for (const b of w.buildings) houseBB.set(b.id, bbox(b.poly))
    const dense = w.trees ?? 0
    if (!dense) continue
    const r = rngOf(Math.floor(hash(w.id + plan.size) * 1e9))
    const step = 8.5
    for (let y = bb[1]; y < bb[3]; y += step)
      for (let x = bb[0]; x < bb[2]; x += step) {
        const p: Pt = [x + (r() - 0.5) * step * 0.9, y + (r() - 0.5) * step * 0.9]
        if (r() > dense) continue
        if (!inside(p, w.poly) || nearRoad(p) || nearRiver(p) < 6) continue
        if (
          w.buildings.some((b) => {
            const h = houseBB.get(b.id)!
            return p[0] > h[0] - 3 && p[0] < h[2] + 3 && p[1] > h[1] - 3 && p[1] < h[3] + 3
          })
        )
          continue
        const bush = w.kind === 'farm' || r() < 0.15
        trees.push({ p, img: Math.floor(r() * 1000), bush, s: bush ? 3 + r() * 2 : 6 + r() * 6, a: r() * Math.PI * 2 })
      }
  }
  trees.sort((a, b) => a.p[1] - b.p[1])
  return { wardBB, houseBB, trees }
}

/** План целиком в системе координат плана (метры), с отсечением по рамке vb */
function render(c: CanvasRenderingContext2D, plan: ServerPlan, prep: Prepared, tex: CityTex | null, culture: string | null, vb: BB) {
  const S = plan.size
  const vis = (bb: BB | undefined) => !bb || !(bb[2] < vb[0] || bb[0] > vb[2] || bb[3] < vb[1] || bb[1] > vb[3])
  const fill = (im: Img | null | undefined, metres: number, color: string, angle = 0) => (im ? pat(c, im, metres, angle) : color)
  c.save()
  c.beginPath()
  c.rect(0, 0, S, S)
  c.clip()
  c.lineJoin = 'round'
  c.lineCap = 'round'
  // земля
  c.fillStyle = fill(tex?.grass, 36, '#cfd7a4')
  c.fillRect(0, 0, S, S)
  for (const w of plan.wards) {
    if (!vis(prep.wardBB.get(w))) continue
    if (w.kind === 'wild' || w.kind === 'park') {
      poly(c, w.poly)
      c.globalAlpha = 0.55
      c.fillStyle = fill(tex?.grass2, 40, '#a9bf86')
      c.fill()
      c.globalAlpha = 1
    } else if (w.kind === 'farm' && w.fields) {
      w.fields.forEach((f, i) => {
        const h = hash(w.id + i)
        poly(c, f)
        if (tex) {
          c.fillStyle = fill(h < 0.4 ? tex.dirt : h < 0.7 ? tex.dirty : tex.grass2, 30, '#d6cda0', h * 6.28)
          c.globalAlpha = h < 0.7 ? 0.85 : 0.6
          c.fill()
          c.globalAlpha = 1
          if (h < 0.7) {
            c.fillStyle = h < 0.4 ? 'rgba(214,190,90,.25)' : 'rgba(120,150,60,.22)'
            c.fill()
          }
        } else {
          c.fillStyle = i % 2 ? '#d6cda0' : '#c8c496'
          c.fill()
        }
        c.strokeStyle = 'rgba(70,90,40,.55)'
        c.lineWidth = 1.2
        c.stroke()
      })
    } else if (w.inner || w.kind === 'suburb' || w.kind === 'harbour' || w.kind === 'fishing') {
      // редкая застройка — дворы в траве, плотная — мостовая; улицы — зазоры между кварталами
      const sparse = (w.density ?? 1) < 0.85 && w.kind !== 'market'
      poly(c, w.poly)
      c.fillStyle = sparse ? fill(tex?.grass2, 40, '#c9cf9a') : w.inner ? fill(tex?.pebbles, 14, '#d9caa8') : fill(tex?.dirty, 30, '#d9caa8')
      c.globalAlpha = sparse ? 0.5 : 1
      c.fill()
      c.globalAlpha = 1
      if (w.kind === 'market') {
        poly(c, w.poly)
        c.fillStyle = '#b9b3a6'
        c.fill()
        if (tex?.stone) {
          c.fillStyle = pat(c, tex.stone, 12)
          c.fill()
        }
      }
    }
  }
  for (const l of plan.lanes) {
    if (l.length < 2) continue
    line(c, [l[0], l[1]])
    c.strokeStyle = 'rgba(80,60,40,.35)'
    c.lineWidth = 5.5
    c.stroke()
    c.strokeStyle = fill(tex?.dirty, 20, '#d7c8aa')
    c.lineWidth = 4
    c.stroke()
  }
  for (const st of plan.streets) {
    line(c, st)
    c.strokeStyle = 'rgba(80,60,40,.45)'
    c.lineWidth = 9
    c.stroke()
    c.strokeStyle = fill(tex?.dirty, 20, '#d7c8aa')
    c.lineWidth = 7
    c.stroke()
  }
  // море и река — одна вода; река рисуется только на суше, чтобы в устье не было шва
  const water = () => (c.fillStyle = fill(tex?.water, 60, '#96b4c3'))
  let sea: Path2D | null = null
  if (plan.water) {
    sea = new Path2D()
    plan.water.forEach((p, i) => (i ? sea!.lineTo(p[0], p[1]) : sea!.moveTo(p[0], p[1])))
    sea.closePath()
    c.strokeStyle = 'rgba(60,80,60,.5)'
    c.lineWidth = 5
    c.stroke(sea)
    water()
    c.fill(sea)
    c.fillStyle = 'rgba(60,120,160,.35)'
    c.fill(sea)
  }
  if (plan.river) {
    const rw = plan.river_width ?? plan.river.map(() => 20)
    const bank = riverPath(plan.river, rw, 2)
    const bed = riverPath(plan.river, rw, 0)
    c.save()
    if (sea) {
      const m = new Path2D()
      m.rect(-S, -S, 3 * S, 3 * S)
      m.addPath(sea)
      c.clip(m, 'evenodd')
    }
    c.fillStyle = 'rgba(70,80,50,.55)'
    c.fill(bank)
    water()
    c.fill(bed)
    c.fillStyle = 'rgba(60,120,160,.35)'
    c.fill(bed)
    c.restore()
  }
  // набережные: сплошная лента — тёмный край, потом камень
  for (const q of plan.quays) {
    line(c, q.line)
    c.strokeStyle = '#4a443c'
    c.lineWidth = q.width + 1.2
    c.stroke()
  }
  for (const q of plan.quays) {
    line(c, q.line)
    c.strokeStyle = '#a39c90'
    c.lineWidth = q.width
    c.stroke()
    if (tex?.stone) {
      c.strokeStyle = pat(c, tex.stone, 10)
      c.stroke()
    }
  }
  c.lineJoin = 'miter'
  c.lineCap = 'butt'
  for (const p of plan.piers) {
    const q = p.poly
    const ang = Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0])
    poly(c, q)
    c.fillStyle = 'rgba(0,0,0,.3)'
    c.save()
    c.translate(1.2, 1.6)
    c.fill()
    c.restore()
    poly(c, q)
    c.fillStyle = fill(p.kind === 'pier' ? tex?.woodDark : tex?.wood, 8, '#9c7a4e', ang + Math.PI / 2)
    c.fill()
    c.strokeStyle = '#3e2c1e'
    c.lineWidth = 0.7
    c.stroke()
  }
  for (const b of plan.boats) {
    const [x, y] = b.at
    const [dx, dy] = b.dir
    const L = b.len / 2
    const W = b.len * 0.17
    const n: Pt = [-dy, dx]
    const hull: Pt[] = [
      [x + dx * L, y + dy * L],
      [x + dx * L * 0.4 + n[0] * W, y + dy * L * 0.4 + n[1] * W],
      [x - dx * L + n[0] * W * 0.8, y - dy * L + n[1] * W * 0.8],
      [x - dx * L - n[0] * W * 0.8, y - dy * L - n[1] * W * 0.8],
      [x + dx * L * 0.4 - n[0] * W, y + dy * L * 0.4 - n[1] * W],
    ]
    poly(c, hull)
    c.fillStyle = 'rgba(0,0,0,.3)'
    c.save()
    c.translate(0.8, 1.1)
    c.fill()
    c.restore()
    poly(c, hull)
    c.fillStyle = '#6b4a2e'
    c.fill()
    c.strokeStyle = '#2e1f14'
    c.lineWidth = 0.6
    c.stroke()
    poly(
      c,
      hull.map((p): Pt => [x + (p[0] - x) * 0.7, y + (p[1] - y) * 0.7]),
    )
    c.fillStyle = '#a07a52'
    c.fill()
    if (b.len > 14) {
      c.beginPath()
      c.arc(x, y, W * 0.35, 0, Math.PI * 2)
      c.fillStyle = '#3a2a1c'
      c.fill()
    }
  }
  for (const b of plan.bridges) {
    const n: Pt = [-b.dir[1], b.dir[0]]
    const h = (b.len ?? 30) / 2
    const d = 4
    const [x, y] = b.at
    const q: Pt[] = [
      [x - b.dir[0] * h + n[0] * d, y - b.dir[1] * h + n[1] * d],
      [x + b.dir[0] * h + n[0] * d, y + b.dir[1] * h + n[1] * d],
      [x + b.dir[0] * h - n[0] * d, y + b.dir[1] * h - n[1] * d],
      [x - b.dir[0] * h - n[0] * d, y - b.dir[1] * h - n[1] * d],
    ]
    poly(c, q)
    c.fillStyle = 'rgba(0,0,0,.3)'
    c.save()
    c.translate(1.5, 1.5)
    c.fill()
    c.restore()
    poly(c, q)
    c.fillStyle = fill(tex?.wood, 12, '#b08a5a', Math.atan2(b.dir[1], b.dir[0]) + Math.PI / 2)
    c.fill()
    c.strokeStyle = '#4a3424'
    c.lineWidth = 1
    c.stroke()
  }
  // тени домов
  c.fillStyle = 'rgba(30,20,10,.35)'
  for (const w of plan.wards)
    for (const b of w.buildings) {
      if (b.removed || !vis(prep.houseBB.get(b.id))) continue
      c.save()
      c.translate(1.6, 2.2)
      poly(c, b.poly)
      c.fill()
      c.restore()
    }
  // дома: черепица вдоль длинной стороны, тёмный скат и конёк
  const roofs = tex?.roofs ?? []
  const hay = roofs.length > 2 ? roofs[2] : null
  for (const w of plan.wards) {
    if (!vis(prep.wardBB.get(w))) continue
    for (const b of w.buildings) {
      if (!vis(prep.houseBB.get(b.id))) continue
      const p = b.poly
      // место снесённого дома в редакторе обводит drawOverlay
      if (b.removed) continue
      let li = 0
      let ll = 0
      for (let i = 0; i < p.length; i++) {
        const q = p[(i + 1) % p.length]
        const l = Math.hypot(q[0] - p[i][0], q[1] - p[i][1])
        if (l > ll) {
          ll = l
          li = i
        }
      }
      const a = p[li]
      const q = p[(li + 1) % p.length]
      const ang = Math.atan2(q[1] - a[1], q[0] - a[0])
      let cx = 0
      let cy = 0
      for (const v of p) {
        cx += v[0]
        cy += v[1]
      }
      cx /= p.length
      cy /= p.length
      const big = !!b.big || w.kind === 'castle'
      const poor = w.kind === 'slum' || w.kind === 'farm' || w.kind === 'suburb' || w.kind === 'fishing'
      const im = big ? tex?.roofBig : poor && hay && culture !== 'settlements-dwarf' ? hay : roofs[Math.floor(hash(b.id) * roofs.length)]
      poly(c, p)
      if (im) {
        c.fillStyle = '#7a5a44'
        c.fill()
        const k = (ROW_M / im.height) * (big ? 1.3 : 1)
        c.fillStyle = pat(c, im, im.width * k, ang, cx, cy)
        c.fill()
        const v = hash(b.id + 't')
        c.fillStyle = v < 0.5 ? `rgba(0,0,0,${(0.5 - v) * 0.35})` : `rgba(255,240,220,${(v - 0.5) * 0.22})`
        c.fill()
      } else {
        c.fillStyle = big ? '#8c5a46' : '#af785f'
        c.fill()
      }
      const u: Pt = [Math.cos(ang), Math.sin(ang)]
      const n: Pt = [-u[1], u[0]]
      const L = ll + 20
      c.save()
      poly(c, p)
      c.clip()
      c.beginPath()
      c.moveTo(cx - u[0] * L, cy - u[1] * L)
      c.lineTo(cx + u[0] * L, cy + u[1] * L)
      c.lineTo(cx + u[0] * L + n[0] * L, cy + u[1] * L + n[1] * L)
      c.lineTo(cx - u[0] * L + n[0] * L, cy - u[1] * L + n[1] * L)
      c.closePath()
      c.fillStyle = 'rgba(20,10,0,.22)'
      c.fill()
      c.beginPath()
      c.moveTo(cx - u[0] * L, cy - u[1] * L)
      c.lineTo(cx + u[0] * L, cy + u[1] * L)
      c.strokeStyle = 'rgba(40,20,10,.55)'
      c.lineWidth = 0.6
      c.stroke()
      c.restore()
      poly(c, p)
      c.strokeStyle = '#2e1f16'
      c.lineWidth = big ? 0.9 : 0.6
      c.stroke()
    }
  }
  // деревья с тенями
  const trees = tex?.trees ?? []
  const bushes = tex?.bushes.length ? tex.bushes : trees
  for (const t of prep.trees) {
    const [x, y] = t.p
    if (x < vb[0] - 15 || x > vb[2] + 15 || y < vb[1] - 15 || y > vb[3] + 15) continue
    const set = t.bush ? bushes : trees
    if (!set.length) {
      c.beginPath()
      c.arc(x, y, t.s * 0.8, 0, Math.PI * 2)
      c.fillStyle = 'rgba(80,110,60,.7)'
      c.fill()
      continue
    }
    const im = set[t.img % set.length]
    c.save()
    c.translate(x + t.s * 0.25, y + t.s * 0.35)
    c.rotate(t.a)
    c.globalAlpha = 0.32
    c.drawImage(shadowOf(im), -t.s, -t.s, t.s * 2, t.s * 2)
    c.restore()
    c.save()
    c.translate(x, y)
    c.rotate(t.a)
    c.drawImage(im, -t.s, -t.s, t.s * 2, t.s * 2)
    c.restore()
  }
  // стены, башни, ворота
  c.lineJoin = 'round'
  c.lineCap = 'round'
  for (const wl of plan.walls) {
    line(c, wl)
    c.strokeStyle = '#2f2b28'
    c.lineWidth = 7
    c.stroke()
    c.strokeStyle = fill(tex?.stone, 8, '#8a8580')
    c.lineWidth = 4.6
    c.stroke()
  }
  for (const [x, y] of plan.towers) {
    c.beginPath()
    c.arc(x, y, 5.5, 0, Math.PI * 2)
    c.fillStyle = '#2f2b28'
    c.fill()
    c.beginPath()
    c.arc(x, y, 4.2, 0, Math.PI * 2)
    c.fillStyle = fill(tex?.stone, 8, '#8a8580')
    c.fill()
  }
  for (const [x, y] of plan.gates) {
    c.beginPath()
    c.arc(x, y, 7.5, 0, Math.PI * 2)
    c.fillStyle = '#2f2b28'
    c.fill()
    c.beginPath()
    c.arc(x, y, 5, 0, Math.PI * 2)
    c.fillStyle = fill(tex?.woodDark, 10, '#6b4f33')
    c.fill()
  }
  c.restore()
}

const TILES = 3
const TILE_PX = 2048
const QUICK_PX = 1024

/**
 * Готовые картинки плана: грубая целиком сразу, плитки — в фоне по одной за кадр. onUpdate — плитка
 * готова (перерисовать холст). dispose — бросить недорисованное (план сменился).
 */
export class CityPainter {
  private plan: ServerPlan
  private prep: Prepared
  private tex: CityTex | null
  private culture: string | null
  private onUpdate: () => void
  private quick: HTMLCanvasElement
  private tiles: { c: HTMLCanvasElement; x: number; y: number; s: number }[] = []
  private alive = true
  private timer: ReturnType<typeof setTimeout> | null = null

  constructor(plan: ServerPlan, tex: CityTex | null, culture: string | null, onUpdate: () => void) {
    this.plan = plan
    this.tex = tex
    this.culture = culture
    this.onUpdate = onUpdate
    const S = plan.size
    const prep = prepare(plan)
    this.prep = prep
    this.quick = document.createElement('canvas')
    this.quick.width = this.quick.height = QUICK_PX
    const k0 = QUICK_PX / S
    const q = this.quick.getContext('2d')!
    q.setTransform(k0, 0, 0, k0, 0, 0)
    render(q, plan, prep, tex, culture, [0, 0, S, S])
    const step = S / TILES
    const k = TILE_PX / step
    // запас по 4 px с каждой стороны: соседние плитки перекрываются, швов нет
    const P = 4
    const jobs: [number, number][] = []
    for (let ty = 0; ty < TILES; ty++) for (let tx = 0; tx < TILES; tx++) jobs.push([tx, ty])
    const next = () => {
      const j = jobs.shift()
      if (!j || !this.alive) return
      const [tx, ty] = j
      const x0 = tx * step - P / k
      const y0 = ty * step - P / k
      const t = document.createElement('canvas')
      t.width = t.height = TILE_PX + 2 * P
      const tc = t.getContext('2d')!
      tc.setTransform(k, 0, 0, k, -x0 * k, -y0 * k)
      render(tc, this.plan, prep, tex, culture, [x0 - 20, y0 - 20, x0 + step + 20, y0 + step + 20])
      this.tiles.push({ c: t, x: x0, y: y0, s: step + (2 * P) / k })
      onUpdate()
      this.timer = setTimeout(next, 0)
    }
    this.timer = setTimeout(next, 0)
  }

  /** Тот же план, снесены или возвращены дома: перерисовать только место вокруг них */
  update(plan: ServerPlan) {
    const was = this.plan
    if (plan === was) return
    this.plan = plan
    const boxes: BB[] = []
    plan.wards.forEach((w, i) => {
      const old = was.wards[i]
      if (old === w) return
      this.prep.wardBB.set(w, bbox(w.poly))
      if (old.buildings === w.buildings) return
      w.buildings.forEach((b, j) => {
        if (!!b.removed === !!old.buildings[j]?.removed) return
        const h = this.prep.houseBB.get(b.id)!
        // с запасом на тень и обводку
        boxes.push([h[0] - 4, h[1] - 4, h[2] + 6, h[3] + 6])
      })
    })
    if (!boxes.length) return
    const all: BB = [
      Math.min(...boxes.map((b) => b[0])),
      Math.min(...boxes.map((b) => b[1])),
      Math.max(...boxes.map((b) => b[2])),
      Math.max(...boxes.map((b) => b[3])),
    ]
    const redraw = (el: HTMLCanvasElement, area: BB) => {
      const vb: BB = [Math.max(all[0], area[0]), Math.max(all[1], area[1]), Math.min(all[2], area[2]), Math.min(all[3], area[3])]
      if (vb[0] >= vb[2] || vb[1] >= vb[3]) return
      const c = el.getContext('2d')!
      c.save()
      c.beginPath()
      // границы — ровно по пикселям холста: иначе по краю остаётся светлый шов
      const m = c.getTransform()
      const px = (v: number, off: number, up: boolean) => ((up ? Math.ceil(v * m.a + off) : Math.floor(v * m.a + off)) - off) / m.a
      for (const b of boxes) {
        const x = px(b[0], m.e, false)
        const y = px(b[1], m.f, false)
        c.rect(x, y, px(b[2], m.e, true) - x, px(b[3], m.f, true) - y)
      }
      c.clip()
      render(c, plan, this.prep, this.tex, this.culture, [vb[0] - 20, vb[1] - 20, vb[2] + 20, vb[3] + 20])
      c.restore()
    }
    redraw(this.quick, [0, 0, plan.size, plan.size])
    for (const t of this.tiles) redraw(t.c, [t.x, t.y, t.x + t.s, t.y + t.s])
    this.onUpdate()
  }

  /** Нарисовать в координатах плана: преобразование вида задаёт вызывающий */
  draw(ctx: CanvasRenderingContext2D) {
    const S = this.plan.size
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.quick, 0, 0, S, S)
    for (const t of this.tiles) ctx.drawImage(t.c, t.x, t.y, t.s, t.s)
  }

  get ready() {
    return this.tiles.length === TILES * TILES
  }

  dispose() {
    this.alive = false
    if (this.timer) clearTimeout(this.timer)
    this.tiles = []
  }
}
