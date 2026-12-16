/**
 * Крупные рисунки на всю грань: феникс (перья, крылья, хвост) и глаз дракона.
 */
import type { P2 } from '../geom'
import type { PatternLayer } from '../types'
import type { Ctx } from './draw'

/* ---------- феникс ---------- */
interface PhoenixPart {
  /** контур: заливка цветом слоя */
  o: P2[]
  /** прожилки и чешуя — тёмными линиями */
  d: P2[][]
  /** глаз, точки — тёмной заливкой */
  dots?: P2[][]
}

/** Тёмная «тушь» под цвет слоя: тот же оттенок, почти чёрный */
function inkOf(layer: PatternLayer, style: unknown): string {
  if (style === '#000' || style === '#000000') return '#000'
  const c = layer.paint.kind === 'solid' ? layer.paint.color : (layer.paint.stops.at(-1)?.color ?? '#000000')
  const m = /^#?([0-9a-f]{6})/i.exec(c)
  if (!m) return '#1a0302'
  const n = parseInt(m[1], 16)
  const ch = (sh: number) => Math.round(((n >> sh) & 255) * 0.16 + 10)
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`
}

/** Перо: стержень с изгибом, опахало шире к середине, острый кончик; прожилка и бородки */
function phoenixFeather(x: number, y: number, ang: number, len: number, wid: number, curl: number, barbs = 2, wave = 0): PhoenixPart {
  const n = 30
  const L: P2[] = []
  const R: P2[] = []
  const spine: P2[] = []
  let px = x
  let py = y
  const heads: { p: P2; a: number; hw: number }[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const a = ang + curl * t * t + wave * Math.sin(t * Math.PI * 1.6)
    const hw = wid * (0.4 + 0.6 * Math.sin((Math.PI / 2) * Math.min(1, t / 0.35))) * (t > 0.55 ? ((1 - t) / 0.45) ** 0.85 : 1)
    const nx = -Math.sin(a)
    const ny = Math.cos(a)
    L.push([px + nx * hw, py + ny * hw])
    R.push([px - nx * hw, py - ny * hw])
    spine.push([px, py])
    heads.push({ p: [px, py], a, hw })
    px += (Math.cos(a) * len) / n
    py += (Math.sin(a) * len) / n
  }
  const d: P2[][] = [spine.slice(2, Math.round(n * 0.86))]
  // бородки: косые штрихи от стержня назад-наружу
  for (let k = 0; k < barbs; k++) {
    const i = Math.round(n * (0.3 + (k * 0.45) / Math.max(1, barbs)))
    const { p, a, hw } = heads[i]
    for (const sd of [1, -1]) {
      const back = a + sd * 2.4
      d.push([p, [p[0] + Math.cos(back) * hw * 0.85, p[1] + Math.sin(back) * hw * 0.85]])
    }
  }
  return { o: [...L, ...R.reverse()], d }
}

/** Лента по точкам с толщиной в каждой (шея, рука крыла) */
function ribbon(pts: P2[], ws: number[]): P2[] {
  const L: P2[] = []
  const R: P2[] = []
  pts.forEach((p, i) => {
    const q = pts[Math.min(pts.length - 1, i + 1)]
    const o = pts[Math.max(0, i - 1)]
    const dx = q[0] - o[0]
    const dy = q[1] - o[1]
    const l = Math.hypot(dx, dy) || 1
    L.push([p[0] - (dy / l) * ws[i], p[1] + (dx / l) * ws[i]])
    R.push([p[0] + (dy / l) * ws[i], p[1] - (dx / l) * ws[i]])
  })
  return [...L, ...R.reverse()]
}

const quad = (a: P2, c: P2, b: P2, n: number): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    return [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]]
  })

/**
 * Феникс-эмблема: восходящая птица, крылья вскинуты (маховые, кроющие, рука крыла),
 * голова в профиль с крючковатым клювом и хохолком, чешуя на груди, хвост — завитки пламени
 * с «глазками». Всё в круге радиуса r. Заливка — цветом слоя, обводка и прожилки — тёмной тушью
 * того же оттенка, ореол-контур толщиной в width.
 */
export function drawPhoenix(g: Ctx, layer: PatternLayer, r: number, w: number) {
  const ink = inkOf(layer, g.fillStyle)
  const parts: PhoenixPart[] = []
  const deg = Math.PI / 180
  const S = (x: number, y: number): P2 => [x * r, y * r]
  const mirror = (p: PhoenixPart): PhoenixPart => ({
    o: p.o.map(([x, y]) => [-x, y]),
    d: p.d.map((l) => l.map(([x, y]) => [-x, y] as P2)),
    dots: p.dots?.map((l) => l.map(([x, y]) => [-x, y] as P2)),
  })

  // хвост: длинные огненные ленты волной вниз и в стороны, крайние закручиваются кверху
  const tail: PhoenixPart[] = []
  const tailSpec: [number, number, number, number, number][] = [
    // угол, длина, ширина, закрутка, волна
    [-90, 0.8, 0.06, 0, 0.35],
    [-104, 0.78, 0.055, -1.2, -0.3],
    [-76, 0.78, 0.055, 1.2, 0.3],
    [-122, 0.68, 0.05, -2.9, 0],
    [-58, 0.68, 0.05, 2.9, 0],
    [-140, 0.5, 0.045, -3.2, 0],
    [-40, 0.5, 0.045, 3.2, 0],
  ]
  for (const [a, l, wd, c, wv] of tailSpec) {
    const f = phoenixFeather(0, -0.2 * r, a * deg, l * r, wd * r, c, 3, wv)
    // «глазок» у кончика
    const sp = f.d[0]
    const e = sp[Math.round(sp.length * 0.8)]
    if (e) {
      const ring: P2[] = []
      for (let i = 0; i <= 16; i++)
        ring.push([e[0] + Math.cos((i / 16) * 2 * Math.PI) * wd * r * 0.45, e[1] + Math.sin((i / 16) * 2 * Math.PI) * wd * r * 0.45])
      f.d.push(ring)
    }
    tail.push(f)
  }
  parts.push(...tail.reverse())

  // крылья: маховые (длинные), второй ряд, кроющие и рука крыла по передней кромке
  const wing: PhoenixPart[] = []
  const sh = S(0.1, 0.1)
  const arm = quad(sh, S(0.5, 0.08), S(0.6, 0.56), 20)
  const at = (t: number) => arm[Math.round(t * 20)]
  for (let i = 0; i < 10; i++) {
    const t = 1 - i * 0.075
    const [x, y] = at(t)
    const a = (84 - i * 12) * deg
    const len = (0.4 - Math.abs(i - 3) * 0.014) * r
    wing.push(phoenixFeather(x, y, a, len, 0.07 * r, 0.5, 2))
  }
  for (let i = 0; i < 8; i++) {
    const t = 0.95 - i * 0.09
    const [x, y] = at(t)
    const a = (70 - i * 13) * deg
    wing.push(phoenixFeather(x, y, a, 0.25 * r, 0.06 * r, 0.4, 1))
  }
  for (let i = 0; i < 7; i++) {
    const t = 0.9 - i * 0.11
    const [x, y] = at(t)
    const a = (55 - i * 14) * deg
    wing.push(phoenixFeather(x, y, a, 0.13 * r, 0.05 * r, 0.3, 0))
  }
  wing.push({
    o: ribbon(
      arm,
      arm.map((_, i) => r * (0.055 - i * 0.002)),
    ),
    d: [],
  })
  parts.push(...wing.map(mirror), ...wing)

  // тело — капля с чешуёй на груди
  const body = phoenixFeather(0, -0.3 * r, 90 * deg, 0.6 * r, 0.15 * r, 0, 0)
  body.d = []
  for (let row = 0; row < 4; row++) {
    const y = (0.12 - row * 0.1) * r
    const cols = row === 0 || row === 3 ? 2 : 3
    for (let c = 0; c < cols; c++) {
      const x = (c - (cols - 1) / 2) * 0.085 * r
      const arc: P2[] = []
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI + (i / 8) * Math.PI
        arc.push([x + Math.cos(a) * 0.042 * r, y + Math.sin(a) * 0.035 * r])
      }
      body.d.push(arc)
    }
  }
  parts.push(body)

  // хохолок: пять завитых перьев назад-вверх от затылка
  for (let i = 0; i < 5; i++) {
    parts.push(phoenixFeather(-0.01 * r, 0.47 * r, (100 + i * 17) * deg, (0.3 - i * 0.03) * r, 0.032 * r, -1.1, 0))
  }

  // шея — изгибом к голове
  const neck = quad(S(0, 0.15), S(-0.05, 0.3), S(0.04, 0.43), 12)
  parts.push({
    o: ribbon(
      neck,
      neck.map((_, i) => r * (0.085 - i * 0.002)),
    ),
    d: [],
  })

  // голова, клюв, глаз
  const H = S(0.07, 0.46)
  const head: P2[] = []
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * 2 * Math.PI
    head.push([H[0] + Math.cos(a) * 0.1 * r, H[1] + Math.sin(a) * 0.085 * r])
  }
  const eye: P2[] = []
  for (let i = 0; i <= 12; i++)
    eye.push([H[0] + 0.035 * r + Math.cos((i / 12) * 2 * Math.PI) * 0.022 * r, H[1] + 0.012 * r + Math.sin((i / 12) * 2 * Math.PI) * 0.022 * r])
  parts.push({ o: head, d: [[S(0.14, 0.51), S(0.07, 0.53), S(0.02, 0.51)]], dots: [eye] })
  parts.push({
    o: [S(0.14, 0.51), S(0.24, 0.495), S(0.31, 0.44), S(0.3, 0.38), S(0.26, 0.42), S(0.15, 0.41)],
    d: [[S(0.155, 0.455), S(0.27, 0.435)]],
  })

  const trace = (pts: P2[], close = true) => {
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    if (close) g.closePath()
  }
  const fill = g.fillStyle
  g.lineJoin = 'round'
  g.lineCap = 'round'
  // ореол-контур вокруг всей птицы
  g.strokeStyle = ink
  g.fillStyle = ink
  g.lineWidth = w * 2.2
  for (const p of parts) {
    trace(p.o)
    g.stroke()
    g.fill()
  }
  // части по порядку: заливка, контур, прожилки — следующая часть закрывает линии предыдущей
  for (const p of parts) {
    trace(p.o)
    g.fillStyle = fill
    g.fill()
    g.lineWidth = w * 0.55
    g.stroke()
    g.lineWidth = w * 0.4
    for (const l of p.d) {
      trace(l, false)
      g.stroke()
    }
    g.fillStyle = ink
    for (const dot of p.dots ?? []) {
      trace(dot)
      g.fill()
    }
  }
}

/**
 * Глаз дракона — шар в смоле (набор «Глаз дракона»): тёмное кольцо, радужка из сотен волокон —
 * фиолет, синь и розовый, — светлый отблеск на ней, вертикальный зрачок-щель. Края затенены, сверху
 * слева блик: картинка всегда повёрнута к зрителю (core.facing = 'camera'), и плоский круг читается
 * как шар. Цвета свои, краска слоя не нужна.
 */
export function drawDragonEye(g: Ctx, r: number, rand: () => number) {
  g.save()
  g.beginPath()
  g.arc(0, 0, r, 0, Math.PI * 2)
  g.clip()
  // основа радужки: к зрачку — малиново-розовая, к краю — глубокий фиолет и синь
  const base = g.createRadialGradient(0, 0, 0, 0, 0, r)
  base.addColorStop(0, '#e05ad8')
  base.addColorStop(0.3, '#9a3fd6')
  base.addColorStop(0.62, '#4b2bb8')
  base.addColorStop(0.85, '#1d1a6e')
  base.addColorStop(1, '#07061a')
  g.fillStyle = base
  g.fillRect(-r, -r, 2 * r, 2 * r)
  // облака в глубине радужки: мягкие пятна синего, фиолета и розового
  const clouds = ['rgba(80, 140, 255, ', 'rgba(170, 90, 255, ', 'rgba(255, 110, 220, ', 'rgba(40, 20, 120, ']
  for (let i = 0; i < 70; i++) {
    const a = rand() * Math.PI * 2
    const rr = r * (0.15 + rand() * 0.75)
    const x = Math.cos(a) * rr
    const y = Math.sin(a) * rr
    const s = r * (0.08 + rand() * 0.22)
    const c = clouds[Math.floor(rand() * clouds.length)]
    const spot = g.createRadialGradient(x, y, 0, x, y, s)
    spot.addColorStop(0, `${c}${(0.25 + rand() * 0.3).toFixed(2)})`)
    spot.addColorStop(1, `${c}0)`)
    g.fillStyle = spot
    g.fillRect(x - s, y - s, 2 * s, 2 * s)
  }
  // волокна: от зрачка к краю, изогнутые, разной длины и цвета
  const fibers = ['#ff8af0', '#c77dff', '#7b6dff', '#4fa8ff', '#2f6bff', '#f2c6ff', '#5a2bd0']
  g.lineCap = 'round'
  for (let i = 0; i < 620; i++) {
    const a = rand() * Math.PI * 2
    const r0 = r * (0.1 + rand() * 0.4)
    const r1 = r0 + r * (0.12 + rand() * 0.45)
    const bend = (rand() - 0.5) * 0.7
    const am = a + bend
    g.strokeStyle = fibers[Math.floor(rand() * fibers.length)]
    g.globalAlpha = 0.1 + rand() * 0.3
    g.lineWidth = r * (0.004 + rand() * 0.012)
    g.beginPath()
    g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0)
    g.quadraticCurveTo(Math.cos(am) * (r0 + r1) * 0.5, Math.sin(am) * (r0 + r1) * 0.5, Math.cos(a + bend * 1.6) * r1, Math.sin(a + bend * 1.6) * r1)
    g.stroke()
  }
  // крапинки по радужке
  for (let i = 0; i < 140; i++) {
    const a = rand() * Math.PI * 2
    const rr = r * (0.2 + rand() * 0.7)
    g.globalAlpha = 0.25 + rand() * 0.4
    g.fillStyle = rand() < 0.5 ? '#ffd6ff' : '#8fd0ff'
    g.beginPath()
    g.arc(Math.cos(a) * rr, Math.sin(a) * rr, r * (0.004 + rand() * 0.01), 0, Math.PI * 2)
    g.fill()
  }
  g.globalAlpha = 1
  // светлый отблеск на радужке справа от зрачка (как свет в смоле)
  const sheen = g.createRadialGradient(r * 0.28, r * 0.05, 0, r * 0.28, r * 0.05, r * 0.55)
  sheen.addColorStop(0, 'rgba(255, 235, 255, 0.55)')
  sheen.addColorStop(0.5, 'rgba(220, 180, 255, 0.18)')
  sheen.addColorStop(1, 'rgba(220, 180, 255, 0)')
  g.fillStyle = sheen
  g.fillRect(-r, -r, 2 * r, 2 * r)
  // зрачок-щель: тень вокруг, потом сама щель
  const slit = (w: number, h: number) => {
    g.beginPath()
    g.moveTo(0, h)
    g.bezierCurveTo(w, h * 0.45, w, -h * 0.45, 0, -h)
    g.bezierCurveTo(-w, -h * 0.45, -w, h * 0.45, 0, h)
    g.closePath()
  }
  g.fillStyle = 'rgba(10, 0, 25, 0.45)'
  slit(r * 0.2, r * 0.98)
  g.fill()
  g.fillStyle = '#030208'
  slit(r * 0.12, r * 0.92)
  g.fill()
  // объём шара: затенение к краю и тёмное кольцо-лимб
  const shade = g.createRadialGradient(-r * 0.15, r * 0.15, r * 0.35, 0, 0, r)
  shade.addColorStop(0, 'rgba(0, 0, 0, 0)')
  shade.addColorStop(0.75, 'rgba(6, 2, 20, 0.35)')
  shade.addColorStop(0.93, 'rgba(4, 1, 14, 0.85)')
  shade.addColorStop(1, 'rgba(2, 0, 8, 1)')
  g.fillStyle = shade
  g.fillRect(-r, -r, 2 * r, 2 * r)
  // блики: мягкий и острый, сверху слева
  const soft = g.createRadialGradient(-r * 0.38, r * 0.45, 0, -r * 0.38, r * 0.45, r * 0.42)
  soft.addColorStop(0, 'rgba(255, 255, 255, 0.35)')
  soft.addColorStop(1, 'rgba(255, 255, 255, 0)')
  g.fillStyle = soft
  g.fillRect(-r, -r, 2 * r, 2 * r)
  g.fillStyle = 'rgba(255, 255, 255, 0.85)'
  g.beginPath()
  g.ellipse(-r * 0.4, r * 0.5, r * 0.1, r * 0.055, 0.6, 0, Math.PI * 2)
  g.fill()
  g.restore()
}
