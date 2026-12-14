/**
 * Узоры: ар-деко, модерн, дварфийские, эльфийские, варварские и магические мотивы, вкрапления камня,
 * мотивы классов (ноты барда, кинжалы плута, энсо монаха, глаза колдуна, заклёпки и клинки воина,
 * полумесяц кровавого охотника, знаки стихий алхимика, огоньки неупокоенной души).
 * Рисуются процедурно в координатах грани (y вверх, единица — вписанный радиус)
 * и следуют её контуру: рамки повторяют форму грани, орнамент встаёт по углам.
 * Контекст уже обрезан по грани и настроен (цвет, толщина) — здесь только пути.
 */
import { bounds, insetPoly, rng, type P2 } from './geom'
import type { PatternId, PatternLayer } from './types'
import { drawWrap, isWrap, type WrapFrame } from './wrap'

export const PATTERN_INFO: Record<PatternId, { title: string; group: string }> = {
  'deco-sunburst': { title: 'Солнечные лучи', group: 'Ар-деко' },
  'deco-fan': { title: 'Веера', group: 'Ар-деко' },
  'deco-steps': { title: 'Ступенчатые рамки', group: 'Ар-деко' },
  'deco-chevron': { title: 'Шевроны', group: 'Ар-деко' },
  'deco-lattice': { title: 'Решётка кругов и рамок', group: 'Ар-деко' },
  'nouveau-whiplash': { title: 'Удар бича', group: 'Модерн' },
  'nouveau-vine': { title: 'Лоза по краю', group: 'Модерн' },
  'nouveau-lily': { title: 'Лилия', group: 'Модерн' },
  'dwarf-knot': { title: 'Меандр', group: 'Дварфы' },
  'dwarf-hexes': { title: 'Соты', group: 'Дварфы' },
  'dwarf-runeband': { title: 'Рунная лента', group: 'Дварфы' },
  'elf-filigree': { title: 'Филигрань', group: 'Эльфы' },
  'elf-leaves': { title: 'Венок', group: 'Эльфы' },
  'elf-moon': { title: 'Луна и звёзды', group: 'Эльфы' },
  'barb-fangs': { title: 'Клыки по краю', group: 'Варвары' },
  'barb-claws': { title: 'Следы когтей', group: 'Варвары' },
  'barb-tribal': { title: 'Шипы', group: 'Варвары' },
  'arcane-circle': { title: 'Магический круг', group: 'Аркана' },
  'arcane-stars': { title: 'Созвездие', group: 'Аркана' },
  'stone-flecks': { title: 'Вкрапления', group: 'Камень' },
  'bard-notes': { title: 'Ноты', group: 'Классы' },
  'rogue-daggers': { title: 'Кинжалы по углам', group: 'Классы' },
  'monk-enso': { title: 'Энсо', group: 'Классы' },
  'warlock-eyes': { title: 'Глаза бездны', group: 'Классы' },
  'fighter-rivets': { title: 'Заклёпки', group: 'Классы' },
  'blades-cross': { title: 'Скрещённые клинки', group: 'Классы' },
  'fighter-shield': { title: 'Геральдический щит', group: 'Классы' },
  'monk-waves': { title: 'Волны сэйгайха', group: 'Классы' },
  'monk-seal': { title: 'Печать-ханко', group: 'Классы' },
  'wrap-sakura': { title: 'Ветви сакуры', group: 'Через грани' },
  'wrap-sakura-bloom': { title: 'Цветы сакуры', group: 'Через грани' },
  'wrap-staff': { title: 'Нотный стан', group: 'Через грани' },
  'wrap-smoke': { title: 'Струйки дыма', group: 'Через грани' },
  'wrap-tentacles': { title: 'Щупальца', group: 'Через грани' },
  'wrap-chain': { title: 'Цепь', group: 'Через грани' },
  'wrap-ivy': { title: 'Плющ', group: 'Через грани' },
  'wrap-rays': { title: 'Лучи света', group: 'Через грани' },
  'wrap-laurel': { title: 'Лавровая лента', group: 'Через грани' },
  'wrap-tracks': { title: 'Следы зверя', group: 'Через грани' },
  'wrap-contours': { title: 'Горизонтали карты', group: 'Через грани' },
  'wrap-lightning': { title: 'Молнии', group: 'Через грани' },
  'wrap-circuit': { title: 'Дорожки схемы', group: 'Через грани' },
  'artificer-gear': { title: 'Шестерня', group: 'Классы' },
  'wrap-glass': { title: 'Витраж: стёкла (плотность — группа 1–3)', group: 'Через грани' },
  'wrap-glass-lead': { title: 'Витраж: свинцовые перемычки', group: 'Через грани' },
  'wrap-kraken': { title: 'Око бездны: щупальца', group: 'Через грани' },
  'wrap-kraken-hatch': { title: 'Око бездны: штриховка', group: 'Через грани' },
  'wrap-kraken-eye': { title: 'Око бездны: глаз', group: 'Через грани' },
  'wrap-frieze': { title: 'Храмовый фриз: лента', group: 'Через грани' },
  'wrap-frieze-trim': { title: 'Храмовый фриз: кайма', group: 'Через грани' },
  'wrap-frieze-pearls': { title: 'Храмовый фриз: бусины', group: 'Через грани' },
  'wrap-frieze-suns': { title: 'Храмовый фриз: солнца', group: 'Через грани' },
  'monk-wheel': { title: 'Колесо дхармы', group: 'Классы' },
  'wrap-flames': { title: 'Пламя', group: 'Через грани' },
  'wrap-feathers': { title: 'Перья феникса', group: 'Через грани' },
  'wrap-marble': { title: 'Прожилки мрамора', group: 'Через грани' },
  'phoenix-crest': { title: 'Феникс', group: 'Стихии' },
  'dragon-eye': { title: 'Глаз дракона', group: 'Стихии' },
  'wrap-blood': { title: 'Брызги крови', group: 'Через грани' },
  'wrap-bubbles': { title: 'Пузыри зелья', group: 'Через грани' },
  'wrap-wisps': { title: 'Блуждающие огоньки', group: 'Через грани' },
  'hunter-moon': { title: 'Кровавый полумесяц', group: 'Классы' },
  'alch-sigil': { title: 'Знаки стихий', group: 'Классы' },
  'soul-flames': { title: 'Венец огоньков', group: 'Классы' },
}

/**
 * Узоры особых наборов: рисуются у наборов, где они есть, но в редакторе их не предложить —
 * такой набор нельзя просто повторить. Слой с таким узором (в копии набора) остаётся как есть.
 * Узоры будущих особых наборов — сюда же.
 */
export const SPECIAL_PATTERNS: ReadonlySet<PatternId> = new Set<PatternId>(['wrap-flames', 'wrap-feathers', 'phoenix-crest', 'dragon-eye'])

type Ctx = CanvasRenderingContext2D

/**
 * Толстая сужающаяся кривая (как перо): обводит кубическую Безье полосой переменной ширины.
 * profile: 'both' — тонкая с обоих концов, 'thorn' — толстое основание и острый кончик.
 */
function taper(g: Ctx, pts: P2[], w: number, profile: 'both' | 'thorn' = 'both') {
  const n = 40
  const at = (t: number): P2 => {
    const [a, b, c, d] = pts
    const u = 1 - t
    return [
      u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
      u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
    ]
  }
  const left: P2[] = []
  const right: P2[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const p = at(t)
    const q = at(Math.min(1, t + 0.01))
    const r = at(Math.max(0, t - 0.01))
    const dx = q[0] - r[0]
    const dy = q[1] - r[1]
    const l = Math.hypot(dx, dy) || 1
    const ww = profile === 'thorn' ? w * (1 - t) ** 0.9 : w * Math.sin(Math.PI * t) ** 0.7
    left.push([p[0] - (dy / l) * ww, p[1] + (dx / l) * ww])
    right.push([p[0] + (dy / l) * ww, p[1] - (dx / l) * ww])
  }
  g.beginPath()
  ;[...left, ...right.reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.fill()
}

function leaf(g: Ctx, x: number, y: number, ang: number, size: number) {
  g.save()
  g.translate(x, y)
  g.rotate(ang)
  g.beginPath()
  g.moveTo(0, 0)
  g.quadraticCurveTo(size * 0.45, size * 0.35, size, 0)
  g.quadraticCurveTo(size * 0.45, -size * 0.35, 0, 0)
  g.fill()
  g.restore()
}

function spiral(g: Ctx, cx: number, cy: number, r: number, turns: number, dir: number, a0: number) {
  g.beginPath()
  const steps = 60 * turns
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = a0 + dir * t * turns * Math.PI * 2
    const rr = r * (1 - t * 0.85)
    const x = cx + Math.cos(a) * rr
    const y = cy + Math.sin(a) * rr
    if (i) g.lineTo(x, y)
    else g.moveTo(x, y)
  }
  g.stroke()
}

/** Радиус вписанного круга: расстояние от центра до ближайшего ребра */
function inradius(poly: P2[]) {
  let r = Infinity
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i]
    const [bx, by] = poly[(i + 1) % poly.length]
    const len = Math.hypot(bx - ax, by - ay) || 1
    r = Math.min(r, Math.abs(ax * by - ay * bx) / len)
  }
  return r
}

/** Четырёхлучевая звёздочка */
function sparkle(g: Ctx, x: number, y: number, s: number) {
  g.beginPath()
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 2
    const rr = k % 2 ? s * 0.22 : s
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  g.closePath()
  g.fill()
}

/** Клинок от рукояти (from) к острию (to): лезвие, гарда, рукоять, навершие */
function blade(g: Ctx, from: P2, to: P2, w: number) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const L = Math.hypot(dx, dy) || 1
  const ux = dx / L
  const uy = dy / L
  const at = (t: number): P2 => [from[0] + dx * t, from[1] + dy * t]
  // лезвие: от гарды (0.3 длины) к острию, сужается
  const a = at(0.3)
  taper(g, [a, at(0.53), at(0.77), to], Math.max(w * 1.6, L * 0.095), 'thorn')
  // гарда поперёк
  const gw = L * 0.2
  g.save()
  g.lineWidth = Math.max(w, L * 0.045)
  g.beginPath()
  g.moveTo(a[0] - uy * gw, a[1] + ux * gw)
  g.lineTo(a[0] + uy * gw, a[1] - ux * gw)
  g.stroke()
  // рукоять и навершие
  g.lineWidth = Math.max(w * 0.9, L * 0.05)
  g.beginPath()
  g.moveTo(a[0], a[1])
  g.lineTo(from[0] + ux * L * 0.05, from[1] + uy * L * 0.05)
  g.stroke()
  g.beginPath()
  g.arc(from[0], from[1], Math.max(w, L * 0.045), 0, Math.PI * 2)
  g.fill()
  g.restore()
}

function outline(g: Ctx, poly: P2[]) {
  g.beginPath()
  poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.stroke()
}

/** Нарисовать узор. poly — контур грани, frame — её положение в пространстве (для узоров через грани), ctx настроен (strokeStyle = fillStyle = краска) */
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
function drawPhoenix(g: Ctx, layer: PatternLayer, r: number, w: number) {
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
      for (let i = 0; i <= 16; i++) ring.push([e[0] + Math.cos((i / 16) * 2 * Math.PI) * wd * r * 0.45, e[1] + Math.sin((i / 16) * 2 * Math.PI) * wd * r * 0.45])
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
  wing.push({ o: ribbon(arm, arm.map((_, i) => r * (0.055 - i * 0.002))), d: [] })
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
  parts.push({ o: ribbon(neck, neck.map((_, i) => r * (0.085 - i * 0.002))), d: [] })

  // голова, клюв, глаз
  const H = S(0.07, 0.46)
  const head: P2[] = []
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * 2 * Math.PI
    head.push([H[0] + Math.cos(a) * 0.1 * r, H[1] + Math.sin(a) * 0.085 * r])
  }
  const eye: P2[] = []
  for (let i = 0; i <= 12; i++) eye.push([H[0] + 0.035 * r + Math.cos((i / 12) * 2 * Math.PI) * 0.022 * r, H[1] + 0.012 * r + Math.sin((i / 12) * 2 * Math.PI) * 0.022 * r])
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
function drawDragonEye(g: Ctx, r: number, rand: () => number) {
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

export function drawPattern(g: Ctx, layer: PatternLayer, poly: P2[], frame?: WrapFrame) {
  // «через грани»: рисунок на сфере вокруг кубика, проекция на грань
  if (isWrap(layer.pattern)) return drawWrap(g, layer, poly, frame)
  const b = bounds(poly)
  const R = b.r
  const d = Math.max(1, Math.round(layer.density))
  const w = layer.width
  const rand = rng(layer.seed)
  const edge = insetPoly(poly, layer.inset)
  g.lineWidth = w
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.save()
  g.rotate((layer.rot * Math.PI) / 180)
  switch (layer.pattern) {
    case 'deco-sunburst': {
      // лучи из точки под числом, через один — клином
      const rays = 8 + d * 4
      const oy = -R * 0.9
      for (let i = 0; i <= rays; i++) {
        const a = Math.PI * (i / rays)
        g.beginPath()
        if (i % 2 === 0) {
          const s = (Math.PI / rays) * 0.35
          g.moveTo(0, oy)
          g.lineTo(Math.cos(a - s) * R * 3, oy + Math.sin(a - s) * R * 3)
          g.lineTo(Math.cos(a + s) * R * 3, oy + Math.sin(a + s) * R * 3)
          g.closePath()
          g.fill()
        } else {
          g.moveTo(0, oy)
          g.lineTo(Math.cos(a) * R * 3, oy + Math.sin(a) * R * 3)
          g.stroke()
        }
      }
      break
    }
    case 'deco-fan': {
      // ряды вееров (чешуя) с концентрическими дугами
      const s = (R * 2) / (d + 1)
      for (let row = -d - 2; row <= d + 2; row++)
        for (let col = -d - 3; col <= d + 3; col++) {
          const cx = col * s + (row % 2 ? s / 2 : 0)
          const cy = row * s * 0.5
          for (let k = 1; k <= 3; k++) {
            g.beginPath()
            g.arc(cx, cy, (s / 2) * (k / 3), 0, Math.PI)
            g.stroke()
          }
        }
      break
    }
    case 'deco-steps': {
      // рамки по форме грани, ступенями внутрь
      for (let i = 0; i < d + 1; i++) {
        const p = insetPoly(poly, layer.inset + i * (w * 2.6))
        outline(g, p)
      }
      break
    }
    case 'deco-chevron': {
      const s = (b.h || 2) / (d * 2 + 2)
      for (let y = b.y0 - s; y < b.y1 + s; y += s) {
        g.beginPath()
        for (let x = b.x0 - s, k = 0; x <= b.x1 + s; x += s / 2, k++) g.lineTo(x, y + (k % 2 ? s * 0.4 : 0))
        g.stroke()
      }
      break
    }
    case 'deco-lattice': {
      // перекрывающиеся рамки и круги тонкой линией
      const n = 3 + d * 2
      for (let i = 0; i < n; i++) {
        const x = (rand() * 2 - 1) * R
        const y = (rand() * 2 - 1) * R
        const s = R * (0.35 + rand() * 0.6)
        g.beginPath()
        if (rand() < 0.4) g.arc(x, y, s * 0.6, 0, Math.PI * 2)
        else g.rect(x - s / 2, y - s / 2, s * (0.7 + rand() * 0.6), s * (0.7 + rand() * 0.6))
        g.stroke()
      }
      break
    }
    case 'nouveau-whiplash': {
      for (let i = 0; i < d + 1; i++) {
        const t = (i / Math.max(d, 1)) * 2 - 1
        const y0 = b.y0 + (0.2 + 0.6 * rand()) * b.h
        taper(
          g,
          [
            [b.x0 - 0.1, y0],
            [b.x0 + b.w * 0.35, y0 + R * (0.9 + t * 0.3)],
            [b.x0 + b.w * 0.6, y0 - R * (1.1 - t * 0.2)],
            [b.x1 + 0.1, y0 + R * 0.2 * t],
          ],
          w * 2.2,
        )
      }
      break
    }
    case 'nouveau-vine': {
      // стебель вдоль края с завитками и листьями
      const p = edge
      g.beginPath()
      p.forEach(([x, y], i) => {
        const [nx, ny] = p[(i + 1) % p.length]
        const mx = (x + nx) / 2
        const my = (y + ny) / 2
        if (i === 0) g.moveTo(mx, my)
        g.quadraticCurveTo(nx, ny, (nx + p[(i + 2) % p.length][0]) / 2, (ny + p[(i + 2) % p.length][1]) / 2)
      })
      g.stroke()
      p.forEach(([x, y], i) => {
        const [nx, ny] = p[(i + 1) % p.length]
        for (let k = 1; k <= d; k++) {
          const t = k / (d + 1)
          const lx = x + (nx - x) * t
          const ly = y + (ny - y) * t
          const ang = Math.atan2(ny - y, nx - x)
          leaf(g, lx, ly, ang + (k % 2 ? 0.9 : -0.9), w * 9)
          if (k % 2) spiral(g, lx - Math.sin(ang) * w * 4, ly + Math.cos(ang) * w * 4, w * 3, 1.4, 1, ang)
        }
      })
      break
    }
    case 'nouveau-lily': {
      const x0 = b.x0 + b.w * 0.22
      taper(
        g,
        [
          [x0, b.y0 - 0.1],
          [x0 + 0.3, b.y0 + b.h * 0.4],
          [x0 - 0.2, b.y0 + b.h * 0.6],
          [x0 + 0.1, b.y0 + b.h * 0.78],
        ],
        w * 1.6,
      )
      const fx = x0 + 0.1
      const fy = b.y0 + b.h * 0.78
      for (let k = 0; k < 3 + d; k++) leaf(g, fx, fy, Math.PI / 2 + (k - (2 + d) / 2) * 0.45, w * 12)
      leaf(g, x0 + 0.15, b.y0 + b.h * 0.35, -0.3, w * 10)
      break
    }
    case 'dwarf-knot': {
      // меандр («греческий ключ») по рамке грани
      const p = edge
      const step = w * 5
      for (let i = 0; i < p.length; i++) {
        const [ax, ay] = p[i]
        const [bx, by] = p[(i + 1) % p.length]
        const L = Math.hypot(bx - ax, by - ay)
        const ux = (bx - ax) / L
        const uy = (by - ay) / L
        const nx = -uy
        const ny = ux
        const units = Math.max(1, Math.floor(L / (step * 2)))
        const u = L / units
        g.beginPath()
        g.moveTo(ax, ay)
        for (let k = 0; k < units; k++) {
          const s = k * u
          const P = (t: number, h: number) => [ax + ux * (s + t * u) + nx * h * step, ay + uy * (s + t * u) + ny * h * step] as P2
          for (const [t, h] of [
            [0, 0],
            [0, 1.6],
            [0.75, 1.6],
            [0.75, 0.6],
            [0.4, 0.6],
            [0.4, 1.1],
            [0.55, 1.1],
          ] as const)
            g.lineTo(...P(t, h))
          g.moveTo(...P(0.75, 1.6))
          g.lineTo(...P(1, 1.6))
          g.lineTo(...P(1, 0))
        }
        g.stroke()
        g.beginPath()
        g.moveTo(ax, ay)
        g.lineTo(bx, by)
        g.stroke()
      }
      break
    }
    case 'dwarf-hexes': {
      const s = (R * 2) / (d + 2)
      const h = s * Math.sqrt(3)
      for (let row = -12; row <= 12; row++)
        for (let col = -12; col <= 12; col++) {
          const cx = col * s * 1.5
          const cy = row * h + (col % 2 ? h / 2 : 0)
          if (Math.hypot(cx, cy) > R * 2.2) continue
          g.beginPath()
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2
            g.lineTo(cx + Math.cos(a) * s * 0.92, cy + Math.sin(a) * s * 0.92)
          }
          g.closePath()
          g.stroke()
        }
      break
    }
    case 'dwarf-runeband': {
      // двойная лента по краю, между полосами — угловатые руны
      const outer = edge
      const inner = insetPoly(poly, layer.inset + w * 7)
      outline(g, outer)
      outline(g, inner)
      for (let i = 0; i < outer.length; i++) {
        const [ax, ay] = outer[i]
        const [bx, by] = outer[(i + 1) % outer.length]
        const [cx, cy] = inner[i]
        const [dx, dy] = inner[(i + 1) % inner.length]
        const marks = 2 + d * 2
        for (let k = 1; k < marks; k++) {
          const t = k / marks
          const ox = ax + (bx - ax) * t
          const oy = ay + (by - ay) * t
          const ix = cx + (dx - cx) * t
          const iy = cy + (dy - cy) * t
          const sx = (bx - ax) / marks / 3
          const sy = (by - ay) / marks / 3
          g.beginPath()
          const kind = Math.floor(rand() * 4)
          const mx = (ox + ix) / 2
          const my = (oy + iy) / 2
          const pad = 0.22
          const O: P2 = [ox + (ix - ox) * pad, oy + (iy - oy) * pad]
          const I: P2 = [ix + (ox - ix) * pad, iy + (oy - iy) * pad]
          g.moveTo(...O)
          g.lineTo(...I)
          if (kind === 0) (g.moveTo(...O), g.lineTo(mx + sx, my + sy))
          else if (kind === 1) (g.moveTo(mx, my), g.lineTo(I[0] + sx, I[1] + sy))
          else if (kind === 2) (g.moveTo(O[0] + sx, O[1] + sy), g.lineTo(I[0] + sx, I[1] + sy), g.moveTo(...O), g.lineTo(I[0] + sx, I[1] + sy))
          else (g.moveTo(mx - sx, my - sy), g.lineTo(mx + sx, my + sy))
          g.stroke()
        }
      }
      break
    }
    case 'elf-filigree': {
      // парные спирали в углах грани и тонкая рамка
      outline(g, edge)
      edge.forEach(([x, y], i) => {
        const r = Math.hypot(x, y)
        const ux = -x / r
        const uy = -y / r
        const a = Math.atan2(uy, ux)
        const s = Math.min(0.55, r * 0.35) * (0.7 + d * 0.1)
        for (const side of [-1, 1]) {
          const px = x + ux * s * 1.1 + -uy * side * s * 0.55
          const py = y + uy * s * 1.1 + ux * side * s * 0.55
          spiral(g, px, py, s * 0.55, 1.6, side, a + Math.PI)
        }
        void i
      })
      break
    }
    case 'elf-leaves': {
      // венок вокруг числа
      const r = Math.min(R * 0.78, 0.92)
      g.beginPath()
      g.arc(0, 0, r, Math.PI * 0.62, Math.PI * 2.38)
      g.stroke()
      const n = 8 + d * 3
      for (let i = 0; i <= n; i++) {
        const a = Math.PI * 0.65 + (i / n) * Math.PI * 1.7
        const x = Math.cos(a) * r
        const y = Math.sin(a) * r
        const t = a + Math.PI / 2
        leaf(g, x, y, t + 0.6, w * 7)
        leaf(g, x, y, t + Math.PI - 0.6, w * 6)
      }
      break
    }
    case 'elf-moon': {
      g.save()
      g.beginPath()
      g.arc(0, R * 0.45, R * 0.3, 0, Math.PI * 2)
      g.fill()
      g.globalCompositeOperation = 'destination-out'
      g.beginPath()
      g.arc(R * 0.12, R * 0.5, R * 0.26, 0, Math.PI * 2)
      g.fill()
      g.restore()
      const stars = 4 + d * 3
      for (let i = 0; i < stars; i++) {
        const x = (rand() * 2 - 1) * R * 0.9
        const y = (rand() * 2 - 1) * R * 0.9
        if (Math.hypot(x, y) < 0.75) continue
        const s = w * (2 + rand() * 3)
        g.beginPath()
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2
          const rr = k % 2 ? s * 0.3 : s
          g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
        }
        g.closePath()
        g.fill()
      }
      break
    }
    case 'barb-fangs': {
      // пила зубов по краю грани: основания на ребре, острия к числу
      const teeth = 2 + d
      const h = Math.min(0.42, w * 6)
      for (let i = 0; i < edge.length; i++) {
        const [ax, ay] = edge[i]
        const [bx, by] = edge[(i + 1) % edge.length]
        const len = Math.hypot(bx - ax, by - ay)
        // нормаль внутрь: к центру грани
        let nx = -(by - ay) / len
        let ny = (bx - ax) / len
        if (nx * -(ax + bx) + ny * -(ay + by) < 0) ((nx = -nx), (ny = -ny))
        const n = Math.max(2, Math.round(teeth * len))
        for (let k = 0; k < n; k++) {
          const t0 = k / n
          const t1 = (k + 1) / n
          const tm = (t0 + t1) / 2 + ((rand() - 0.5) * 0.25) / n
          const hh = h * (0.7 + rand() * 0.5)
          g.beginPath()
          g.moveTo(ax + (bx - ax) * t0, ay + (by - ay) * t0)
          g.lineTo(ax + (bx - ax) * tm + nx * hh, ay + (by - ay) * tm + ny * hh)
          g.lineTo(ax + (bx - ax) * t1, ay + (by - ay) * t1)
          g.closePath()
          g.fill()
        }
      }
      break
    }
    case 'barb-claws': {
      // параллельные рваные полосы наискось, как от лапы зверя
      const n = 2 + d
      const gap = R * 0.32
      const len = R * 1.7
      for (let i = 0; i < n; i++) {
        const o = (i - (n - 1) / 2) * gap
        const j = () => (rand() - 0.5) * R * 0.12
        // полоса идёт сверху справа вниз влево и чуть изгибается
        const p0: P2 = [len * 0.5 + o * 0.7 + j(), len * 0.5 - o * 0.7 + j()]
        const p3: P2 = [-len * 0.5 + o * 0.7 + j(), -len * 0.5 - o * 0.7 + j()]
        const c1: P2 = [p0[0] * 0.4 + o * 0.25, p0[1] * 0.4 - o * 0.1]
        const c2: P2 = [p3[0] * 0.4 + o * 0.25, p3[1] * 0.4 - o * 0.1]
        taper(g, [p0, c1, c2, p3], w * 1.6)
      }
      break
    }
    case 'barb-tribal': {
      // из каждого угла — пара загнутых шипов вдоль рёбер, как племенная татуировка
      const k = edge.length
      for (let i = 0; i < k; i++) {
        const P = edge[i]
        const prev = edge[(i - 1 + k) % k]
        const next = edge[(i + 1) % k]
        const r = Math.hypot(P[0], P[1]) || 1
        const s = Math.min(0.9, r * 0.75) * (0.6 + d * 0.12)
        for (const Q of [prev, next]) {
          const l = Math.hypot(Q[0] - P[0], Q[1] - P[1]) || 1
          const ex = (Q[0] - P[0]) / l
          const ey = (Q[1] - P[1]) / l
          // кончик уходит вдоль ребра и загибается к центру
          const tip: P2 = [P[0] + ex * s * 1.3 - (P[0] / r) * s * 0.45, P[1] + ey * s * 1.3 - (P[1] / r) * s * 0.45]
          taper(g, [P, [P[0] + ex * s * 0.5, P[1] + ey * s * 0.5], [tip[0] + ex * s * 0.1, tip[1] + ey * s * 0.1], tip], w * 2.4, 'thorn')
        }
        // центральный шип из угла к числу
        const tip: P2 = [P[0] * (1 - (s * 0.9) / r), P[1] * (1 - (s * 0.9) / r)]
        const bend: P2 = [-(P[1] / r) * s * 0.18, (P[0] / r) * s * 0.18]
        taper(g, [P, [P[0] * 0.85 + bend[0], P[1] * 0.85 + bend[1]], [tip[0] + bend[0], tip[1] + bend[1]], tip], w * 2, 'thorn')
      }
      break
    }
    case 'arcane-circle': {
      // круг заклинателя вокруг числа: два кольца, между ними рунные засечки, на кольце — узлы
      const r = inradius(edge) * 0.92
      const gap = Math.max(w * 2.4, r * 0.11)
      g.beginPath()
      g.arc(0, 0, r, 0, Math.PI * 2)
      g.stroke()
      g.lineWidth = w * 0.6
      g.beginPath()
      g.arc(0, 0, r - gap, 0, Math.PI * 2)
      g.stroke()
      const marks = 12 + d * 6
      for (let i = 0; i < marks; i++) {
        const a = (i / marks) * Math.PI * 2 + 0.13
        const c = Math.cos(a)
        const sn = Math.sin(a)
        const kind = Math.floor(rand() * 3)
        const r0 = r - gap * 0.8
        const r1 = r - gap * 0.2
        g.beginPath()
        if (kind === 0) {
          g.moveTo(c * r0, sn * r0)
          g.lineTo(c * r1, sn * r1)
        } else if (kind === 1) {
          // уголок, как в руне
          const da = (gap * 0.35) / r
          g.moveTo(Math.cos(a - da) * r0, Math.sin(a - da) * r0)
          g.lineTo(c * r1, sn * r1)
          g.lineTo(Math.cos(a + da) * r0, Math.sin(a + da) * r0)
        } else {
          g.arc(c * (r0 + r1) * 0.5, sn * (r0 + r1) * 0.5, gap * 0.14, 0, Math.PI * 2)
        }
        g.stroke()
      }
      g.lineWidth = w
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 2
        g.beginPath()
        g.arc(Math.cos(a) * r, Math.sin(a) * r, gap * 0.32, 0, Math.PI * 2)
        g.fill()
      }
      break
    }
    case 'arcane-stars': {
      // созвездие на полях грани: звёзды по кольцу вокруг числа, соединённые тонкой нитью
      const r = inradius(edge)
      const n = 4 + d * 2
      const pts: P2[] = []
      const a0 = rand() * Math.PI * 2
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.5
        const rr = r * (0.62 + rand() * 0.28)
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr])
      }
      g.lineWidth = w * 0.45
      g.beginPath()
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
      g.stroke()
      for (const [x, y] of pts) sparkle(g, x, y, w * (2.2 + rand() * 2.2))
      break
    }
    case 'bard-notes': {
      // ноты у углов грани и нотный стан дугой над числом
      const r = inradius(edge)
      g.save()
      g.lineWidth = w * 0.45
      for (let i = 0; i < 3; i++) {
        const rr = r * (0.74 + i * 0.07)
        g.beginPath()
        g.arc(0, 0, rr, Math.PI * 0.22, Math.PI * 0.78)
        g.stroke()
      }
      g.restore()
      const note = (x: number, y: number, s: number, pair: boolean) => {
        const head = (hx: number, hy: number) => {
          g.beginPath()
          g.ellipse(hx, hy, s * 0.3, s * 0.21, 0.45, 0, Math.PI * 2)
          g.fill()
        }
        const stem = (hx: number, hy: number, top: number) => {
          g.beginPath()
          g.moveTo(hx + s * 0.27, hy + s * 0.05)
          g.lineTo(hx + s * 0.27, top)
          g.stroke()
        }
        g.save()
        g.lineWidth = Math.max(w * 0.6, s * 0.07)
        head(x, y)
        stem(x, y, y + s * 1.1)
        if (pair) {
          const x2 = x + s * 0.75
          const y2 = y - s * 0.12
          head(x2, y2)
          stem(x2, y2, y + s * 0.98)
          // ребро восьмых
          g.lineWidth = s * 0.17
          g.lineCap = 'butt'
          g.beginPath()
          g.moveTo(x + s * 0.27, y + s * 1.05)
          g.lineTo(x2 + s * 0.27, y + s * 0.93)
          g.stroke()
        } else {
          // хвостик
          g.beginPath()
          g.moveTo(x + s * 0.27, y + s * 1.1)
          g.bezierCurveTo(x + s * 0.62, y + s * 0.88, x + s * 0.72, y + s * 0.62, x + s * 0.5, y + s * 0.38)
          g.stroke()
        }
        g.restore()
      }
      edge.forEach((P, i) => {
        const len = Math.hypot(P[0], P[1]) || 1
        const s = Math.min(0.34, len * 0.2) * (0.75 + d * 0.12)
        const q = 1 - (s * 1.5) / len
        // нота стоит прямо (как число), смещена от угла к центру
        note(P[0] * q - s * 0.3, P[1] * q - s * 0.5, s, i % 2 === 1)
      })
      break
    }
    case 'rogue-daggers': {
      // из каждого угла к числу — кинжал остриём внутрь
      for (const P of edge) {
        const len = Math.hypot(P[0], P[1]) || 1
        // рукоять отступает от угла: иначе кинжалы соседних граней сходятся в вершине звёздочкой
        const L = Math.min(0.85, len * 0.42) * (0.75 + d * 0.12)
        const from: P2 = [P[0] * (1 - (L * 0.35) / len), P[1] * (1 - (L * 0.35) / len)]
        const to: P2 = [P[0] * (1 - (L * 1.35) / len), P[1] * (1 - (L * 1.35) / len)]
        blade(g, from, to, w)
      }
      break
    }
    case 'monk-enso': {
      // энсо — незамкнутый круг одним мазком туши: густое начало, сухой рваный конец
      const r = inradius(edge) * 0.82
      const a0 = Math.PI * 0.62 + (rand() - 0.5) * 0.6
      const sweep = Math.PI * 1.82
      const n = 90
      const wob = rand() * 10
      const outer: P2[] = []
      const inner: P2[] = []
      for (let i = 0; i <= n; i++) {
        const t = i / n
        const a = a0 - t * sweep
        const rr = r * (1 + 0.025 * Math.sin(t * 5 + wob))
        // толстое начало, к концу кисть сохнет
        const ww = w * 3.2 * (1 - 0.7 * t) * (1 + 0.12 * Math.sin(t * 9 + wob)) * Math.min(1, t * 12 + 0.25)
        outer.push([Math.cos(a) * (rr + ww), Math.sin(a) * (rr + ww)])
        inner.push([Math.cos(a) * (rr - ww), Math.sin(a) * (rr - ww)])
      }
      g.beginPath()
      ;[...outer, ...inner.reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
      g.closePath()
      g.fill()
      // сухие волоски на хвосте мазка
      g.save()
      g.lineWidth = w * 0.35
      for (let k = 0; k < 3 + d; k++) {
        const off = (rand() - 0.5) * w * 2.4
        const t0 = 0.72 + rand() * 0.12
        const t1 = Math.min(1.02, t0 + 0.12 + rand() * 0.12)
        g.beginPath()
        g.arc(0, 0, r + off, a0 - t0 * sweep, a0 - t1 * sweep, true)
        g.stroke()
      }
      g.restore()
      break
    }
    case 'warlock-eyes': {
      // глаз у каждого угла: веки, радужка, вертикальный зрачок и лучи над глазом
      for (const P of edge) {
        const len = Math.hypot(P[0], P[1]) || 1
        const s = Math.min(0.42, len * 0.26) * (0.75 + d * 0.12)
        const q = 1 - (s * 1.25) / len
        g.save()
        g.translate(P[0] * q, P[1] * q)
        // глаз смотрит к центру: его «верх» — от центра наружу
        g.rotate(Math.atan2(P[1], P[0]) - Math.PI / 2)
        const hw = s * 0.62
        const hh = s * 0.3
        g.beginPath()
        g.moveTo(-hw, 0)
        g.quadraticCurveTo(0, hh * 2, hw, 0)
        g.quadraticCurveTo(0, -hh * 2, -hw, 0)
        g.closePath()
        g.lineWidth = w * 0.9
        g.stroke()
        g.lineWidth = w * 0.6
        g.beginPath()
        g.arc(0, 0, hh * 0.85, 0, Math.PI * 2)
        g.stroke()
        g.beginPath()
        g.ellipse(0, 0, hh * 0.18, hh * 0.78, 0, 0, Math.PI * 2)
        g.fill()
        // лучи над веком
        g.lineWidth = w * 0.5
        for (let k = -2; k <= 2; k++) {
          const a = Math.PI / 2 + k * 0.38
          g.beginPath()
          g.moveTo(Math.cos(a) * hh * 1.5, Math.sin(a) * hh * 1.5)
          g.lineTo(Math.cos(a) * hh * (2.1 + (k % 2 ? 0 : 0.35)), Math.sin(a) * hh * (2.1 + (k % 2 ? 0 : 0.35)))
          g.stroke()
        }
        g.restore()
      }
      break
    }
    case 'fighter-rivets': {
      // броневая пластина: двойная рамка по краю и заклёпки вдоль неё
      const plate = insetPoly(edge, 0.1)
      g.lineWidth = w
      outline(g, plate)
      g.lineWidth = w * 0.45
      outline(g, insetPoly(plate, w * 3))
      const per = 1 + d
      const rv = w * 1.6
      for (let i = 0; i < plate.length; i++) {
        const A = plate[i]
        const B = plate[(i + 1) % plate.length]
        for (let k = 0; k <= per; k++) {
          const t = (k + 0.5) / (per + 1)
          g.beginPath()
          g.arc(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, rv, 0, Math.PI * 2)
          g.fill()
        }
        g.beginPath()
        g.arc(A[0], A[1], rv * 1.25, 0, Math.PI * 2)
        g.fill()
      }
      break
    }
    case 'blades-cross': {
      // два клинка крест-накрест за числом; плотность — длина
      const L = inradius(edge) * (1.25 + d * 0.15)
      for (const sgn of [1, -1]) {
        const c = Math.cos(Math.PI / 4)
        const from: P2 = [(-sgn * c * L) / 2, (-c * L) / 2]
        const to: P2 = [(sgn * c * L) / 2, (c * L) / 2]
        blade(g, from, to, w)
      }
      break
    }
    case 'fighter-shield': {
      // щит вокруг числа: плотность 1 — залитое поле, 2 и больше — кайма и шеврон
      const r = inradius(edge) * 0.9
      const hw = r * 0.78
      const top = r * 0.72
      const bot = -r * 0.98
      const shield = () => {
        g.beginPath()
        g.moveTo(-hw, top)
        g.lineTo(hw, top)
        g.lineTo(hw, top - r * 0.62)
        g.bezierCurveTo(hw, bot * 0.35, hw * 0.55, bot * 0.75, 0, bot)
        g.bezierCurveTo(-hw * 0.55, bot * 0.75, -hw, bot * 0.35, -hw, top - r * 0.62)
        g.closePath()
      }
      shield()
      if (d <= 1) {
        g.fill()
        break
      }
      g.stroke()
      // внутренняя кайма
      g.save()
      g.lineWidth = w * 0.45
      g.translate(0, (top + bot) * 0.04)
      g.scale(0.86, 0.88)
      shield()
      g.stroke()
      g.restore()
      // заклёпки по верхнему краю
      for (const x of [-hw * 0.7, 0, hw * 0.7]) {
        g.beginPath()
        g.arc(x, top - w * 2.2, w * 0.9, 0, Math.PI * 2)
        g.fill()
      }
      break
    }
    case 'monk-waves': {
      // волны сэйгайха: ряд полукругов из концентрических дуг вдоль нижнего края грани
      const lo = Math.min(...edge.map((p) => p[1]))
      const xs = edge.map((p) => p[0])
      const span = Math.max(...xs) - Math.min(...xs)
      const rr = span / (4 + d * 2)
      for (let x = -span / 2 + rr; x <= span / 2 + rr * 0.5; x += rr * 2) {
        for (let k = 3; k >= 1; k--) {
          g.beginPath()
          g.arc(x, lo, (rr * k) / 3, 0, Math.PI)
          g.stroke()
        }
      }
      break
    }
    case 'monk-seal': {
      // печать мастера: квадрат у нижнего правого угла грани; знак — прорези в заливке (evenodd),
      // сквозь них видно то, что под печатью
      const r = inradius(edge)
      const s = r * 0.17 * (0.8 + d * 0.1)
      const dir: P2 = [0.72, -0.69]
      const best = edge.reduce((a, b) => (a[0] * dir[0] + a[1] * dir[1] > b[0] * dir[0] + b[1] * dir[1] ? a : b))
      const bl = Math.hypot(best[0], best[1]) || 1
      g.save()
      g.translate(best[0] * (1 - (s * 2.6) / bl), best[1] * (1 - (s * 2.6) / bl))
      g.rotate(-0.06 + (rand() - 0.5) * 0.08)
      const p = new Path2D()
      const box = (x0: number, y0: number, x1: number, y1: number) => p.rect(x0 * s, y0 * s, (x1 - x0) * s, (y1 - y0) * s)
      box(-1, -1, 1, 1)
      // рамка внутри печати: два вложенных квадрата дают пустую полосу
      box(-0.8, -0.8, 0.8, 0.8)
      box(-0.66, -0.66, 0.66, 0.66)
      // знак: три черты и две стойки между ними, не пересекаются
      box(-0.42, 0.34, 0.42, 0.46)
      box(-0.42, -0.06, 0.42, 0.06)
      box(-0.42, -0.46, 0.42, -0.34)
      box(-0.06, 0.06, 0.06, 0.34)
      box(-0.06, -0.34, 0.06, -0.06)
      g.fill(p, 'evenodd')
      g.restore()
      break
    }
    case 'artificer-gear': {
      // шестерня за числом: зубчатый обод, середина пустая (evenodd) — число читается
      const r = inradius(edge) * 0.78
      const teeth = 10 + d * 2
      const p = new Path2D()
      for (let i = 0; i <= teeth * 4; i++) {
        const a = (i / (teeth * 4)) * Math.PI * 2
        const k = i % 4
        const rr = k === 1 || k === 2 ? r : r * 0.86
        const x = Math.cos(a) * rr
        const y = Math.sin(a) * rr
        if (i) p.lineTo(x, y)
        else p.moveTo(x, y)
      }
      p.closePath()
      p.arc(0, 0, r * 0.7, 0, Math.PI * 2)
      p.closePath()
      g.fill(p, 'evenodd')
      break
    }
    case 'monk-wheel': {
      // колесо дхармы: обод, ступица, восемь спиц, острия спиц за ободом
      const r = inradius(edge) * 0.6
      const spokes = 8
      g.beginPath()
      g.arc(0, 0, r, 0, Math.PI * 2)
      g.stroke()
      g.beginPath()
      g.arc(0, 0, r * 0.82, 0, Math.PI * 2)
      g.lineWidth = w * 0.5
      g.stroke()
      g.lineWidth = w
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2 + Math.PI / spokes
        const c = Math.cos(a)
        const s = Math.sin(a)
        g.beginPath()
        g.moveTo(c * r * 0.2, s * r * 0.2)
        g.lineTo(c * r * 0.82, s * r * 0.82)
        g.stroke()
        // остриё спицы за ободом — лепесток-наконечник
        const px = -s
        const py = c
        g.beginPath()
        g.moveTo(c * r + px * w * 1.4, s * r + py * w * 1.4)
        g.lineTo(c * (r + w * 4), s * (r + w * 4))
        g.lineTo(c * r - px * w * 1.4, s * r - py * w * 1.4)
        g.closePath()
        g.fill()
      }
      g.beginPath()
      g.arc(0, 0, r * 0.2, 0, Math.PI * 2)
      g.arc(0, 0, r * 0.09, 0, Math.PI * 2, true)
      g.fill()
      break
    }
    case 'phoenix-crest': {
      drawPhoenix(g, layer, inradius(edge) * 1.02, w)
      break
    }
    case 'dragon-eye': {
      drawDragonEye(g, inradius(edge), rand)
      break
    }
    case 'hunter-moon': {
      // кровавый полумесяц под числом: толстый снизу серп, с его нижнего края стекают капли
      const ri = inradius(edge)
      const R = ri * 0.8
      const p = new Path2D()
      p.arc(0, 0, R, 0, Math.PI * 2)
      p.closePath()
      p.moveTo(R * 0.82, R * 0.26)
      p.arc(0, R * 0.26, R * 0.82, 0, Math.PI * 2)
      p.closePath()
      g.fill(p, 'evenodd')
      const drips = 1 + d
      for (let i = 0; i < drips; i++) {
        const x = ((i + 0.5) / drips - 0.5) * R * 0.9 + (rand() - 0.5) * R * 0.12
        const top = -Math.sqrt(Math.max(0, R * R - x * x)) + w * 0.5
        const len = R * (0.08 + rand() * 0.12)
        const ww = Math.max(w * 0.9, R * 0.06)
        g.beginPath()
        g.moveTo(x - ww, top + ww)
        g.quadraticCurveTo(x - ww * 0.6, top - len * 0.5, x - ww * 0.45, top - len)
        g.lineTo(x + ww * 0.45, top - len)
        g.quadraticCurveTo(x + ww * 0.6, top - len * 0.5, x + ww, top + ww)
        g.closePath()
        g.fill()
        g.beginPath()
        g.arc(x, top - len, ww * 1.15, 0, Math.PI * 2)
        g.fill()
      }
      break
    }
    case 'alch-sigil': {
      // алхимический круг: двойное кольцо, на нём четыре знака стихий (огонь, вода, воздух, земля), между ними точки
      const ri = inradius(edge)
      const R = ri * 0.76
      const s = R * 0.2
      // кольца с разрывами там, где стоят знаки
      for (const [rr, lw] of [
        [R, w],
        [R * 0.88, w * 0.5],
      ] as const) {
        const gg = Math.asin(Math.min(1, (s * 1.05) / rr))
        g.lineWidth = lw
        for (let q = 0; q < 4; q++) {
          g.beginPath()
          g.arc(0, 0, rr, (q * Math.PI) / 2 + gg, ((q + 1) * Math.PI) / 2 - gg)
          g.stroke()
        }
      }
      const glyphs: [number, boolean, boolean][] = [
        [Math.PI / 2, true, false],
        [0, true, true],
        [-Math.PI / 2, false, false],
        [Math.PI, false, true],
      ]
      for (const [a, up, bar] of glyphs) {
        const cx = Math.cos(a) * R
        const cy = Math.sin(a) * R
        const k = up ? 1 : -1
        const tri: P2[] = [
          [cx, cy + k * s],
          [cx - s * 0.87, cy - k * s * 0.5],
          [cx + s * 0.87, cy - k * s * 0.5],
        ]
        g.lineWidth = w * 0.8
        g.beginPath()
        tri.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
        g.closePath()
        g.stroke()
        if (bar) {
          g.beginPath()
          g.moveTo(cx - s * 0.75, cy + k * s * 0.1)
          g.lineTo(cx + s * 0.75, cy + k * s * 0.1)
          g.stroke()
        }
      }
      for (let i = 0; i < 4 * d; i++) {
        const a = Math.PI / 4 + (i / (4 * d)) * Math.PI * 2
        if (d > 1 && i % d !== Math.floor(d / 2)) continue
        g.beginPath()
        g.arc(Math.cos(a) * R, Math.sin(a) * R, w * 1.3, 0, Math.PI * 2)
        g.fill()
      }
      break
    }
    case 'soul-flames': {
      // венец холодных огоньков вокруг числа: капли пламени смотрят наружу, кончики загнуты в одну сторону
      const ri = inradius(edge)
      const R = ri * 0.66
      const n = 5 + d * 2
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.PI / 2
        const s = ri * (0.24 + (i % 2 ? 0 : 0.07))
        g.save()
        g.translate(Math.cos(a) * R, Math.sin(a) * R)
        g.rotate(a - Math.PI / 2)
        const b = s * 0.42
        g.beginPath()
        g.moveTo(s * 0.28, s * 1.05)
        g.bezierCurveTo(s * 0.05, s * 0.7, b * 1.2, s * 0.45, b, 0)
        g.arc(0, 0, b, 0, Math.PI, true)
        g.bezierCurveTo(-b, s * 0.5, s * 0.2, s * 0.6, s * 0.28, s * 1.05)
        g.closePath()
        // сердцевина пустая — огонёк светится краем
        g.moveTo(b * 0.45, 0)
        g.arc(0, 0, b * 0.45, 0, Math.PI * 2)
        g.closePath()
        g.fill('evenodd')
        g.restore()
      }
      break
    }
    case 'stone-flecks': {
      // вкрапления, как пирит в лазурите: неровные крупинки разного размера, гуще к краям
      const n = 24 * d
      for (let i = 0; i < n; i++) {
        const a = rand() * Math.PI * 2
        const rr = R * Math.sqrt(rand()) * 1.05
        const x = Math.cos(a) * rr
        const y = Math.sin(a) * rr
        const s = w * (0.25 + rand() ** 2 * 1.6)
        const k = 5 + Math.floor(rand() * 3)
        g.beginPath()
        for (let j = 0; j < k; j++) {
          const t = (j / k) * Math.PI * 2
          const q = s * (0.6 + rand() * 0.6)
          g.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q)
        }
        g.closePath()
        g.fill()
      }
      break
    }
  }
  g.restore()
}
