/**
 * Модели для конструктора кубиков («стол алхимика»).
 *
 *   public/assets/dice/solid.json   — обычные формы d4…d100 со скошенными рёбрами
 *   public/assets/dice/crystal.json — кристаллы-осколки d4…d12: призма с острыми концами
 *   public/assets/dice/hollow.json  — полые «жидкие» d4…d100: трубки, капли и медальоны (liquid.mjs)
 *
 * Обычные формы строятся по коллайдерам темы vantage (коллайдеры и colliderFaceMap
 * копируются как есть). У кристаллов коллайдер — та же призма, таблица граней своя.
 *
 * Каждая грань целиком лежит в своей ячейке атласа 2048×2048 (сетка 12×12): дизайн
 * рисуется в координатах грани (единица — вписанный радиус, y вверх, центр — центр
 * вписанной окружности), и по раскладке `vantageLayout` браузер переносит его в атлас.
 * Обычная и кристаллическая форма одного кубика делят одну область атласа: в наборе
 * всегда только одна из них. Кристаллической грани нужно две ячейки (она длинная).
 * Скосы рёбер и концы кристаллов смотрят в пустую ячейку — их цвет даёт цвет рёбер.
 *
 *   node scripts/dice/build-dice-models.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { capsule, decimate, disc, field, sphere, surfaceNets } from './liquid.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const SRC = path.join(ROOT, 'public/assets/themes/vantage/vantage.json')
const OUT = path.join(ROOT, 'public/assets/dice')

const ATLAS = 2048
const GRID = 12
const CELL = Math.floor(ATLAS / GRID)
const BLANK_CELL = GRID * GRID - 1

/* ---------- векторы ---------- */
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const len = (a) => Math.hypot(a[0], a[1], a[2])
const norm = (a) => mul(a, 1 / (len(a) || 1))
const at = (arr, i) => [arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]]
const mean = (pts) => mul(pts.reduce(add, [0, 0, 0]), 1 / pts.length)

const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]]
const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1]
const len2 = (a) => Math.hypot(a[0], a[1])
const area2 = (poly) => {
  let s = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    s += a[0] * b[1] - b[0] * a[1]
  }
  return s / 2
}
const r5 = (x) => Math.round(x * 1e5) / 1e5
const r3 = (x) => Math.round(x * 1e3) / 1e3

/** Внутренний отступ выпуклого многоугольника (CCW) на w */
function inset(poly, w) {
  const lines = poly.map((a, i) => {
    const e = sub2(poly[(i + 1) % poly.length], a)
    const l = len2(e)
    const n = [-e[1] / l, e[0] / l]
    return { n, c: dot2(n, a) + w }
  })
  return poly.map((_, i) => {
    const l1 = lines[(i - 1 + poly.length) % poly.length]
    const l2 = lines[i]
    const det = l1.n[0] * l2.n[1] - l1.n[1] * l2.n[0]
    return [(l1.c * l2.n[1] - l1.n[1] * l2.c) / det, (l1.n[0] * l2.c - l1.c * l2.n[0]) / det]
  })
}

function edgeDist(poly, p) {
  let m = Infinity
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const e = sub2(poly[(i + 1) % poly.length], a)
    m = Math.min(m, (-e[1] * (p[0] - a[0]) + e[0] * (p[1] - a[1])) / len2(e))
  }
  return m
}

function chebyshev(poly) {
  let best = [0, 0]
  let span = Math.max(...poly.map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1]))))
  for (let round = 0; round < 6; round++) {
    let bestD = -Infinity
    let next = best
    for (let i = -20; i <= 20; i++)
      for (let j = -20; j <= 20; j++) {
        const p = [best[0] + (i / 20) * span, best[1] + (j / 20) * span]
        const d = edgeDist(poly, p)
        if (d > bestD) ((bestD = d), (next = p))
      }
    best = next
    span /= 8
  }
  return best
}

/* ---------- исходник ---------- */
const src = JSON.parse(fs.readFileSync(SRC, 'utf8'))
const byName = Object.fromEntries(src.meshes.map((m) => [m.name, m]))

/** Порядок обхода лицевых треугольников в файлах Babylon (знак cross·normal) */
const FRONT_SIGN = (() => {
  const m = byName.d6
  let s = 0
  for (let t = 0; t < m.indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at(m.positions, m.indices[t + k]))
    s += Math.sign(dot(cross(sub(b, a), sub(c, a)), at(m.normals, m.indices[t])))
  }
  return Math.sign(s)
})()

/**
 * Многогранник: общие вершины + грани (номера вершин, нормаль наружу, значение).
 * Для обычных форм — из коллайдера, грань = треугольники с одним значением.
 */
function polyFromCollider(collider, map) {
  const verts = []
  const vid = (p) => {
    let i = verts.findIndex((q) => len(sub(p, q)) < 1e-6)
    if (i < 0) ((i = verts.length), verts.push(p))
    return i
  }
  const groups = new Map()
  const idx = collider.indices
  for (let t = 0; t < idx.length / 3; t++) {
    const ids = [0, 1, 2].map((k) => vid(at(collider.positions, idx[t * 3 + k])))
    const value = map[t]
    let g = groups.get(value)
    if (!g) groups.set(value, (g = { value, ids: new Set(), tris: [] }))
    ids.forEach((i) => g.ids.add(i))
    g.tris.push(ids)
  }
  const center = mean(verts)
  const faces = [...groups.values()].map((g) => {
    let n = [0, 0, 0]
    for (const [a, b, c] of g.tris) n = add(n, cross(sub(verts[b], verts[a]), sub(verts[c], verts[a])))
    const ids = [...g.ids]
    if (dot(n, sub(mean(ids.map((i) => verts[i])), center)) < 0) n = mul(n, -1)
    return { value: g.value, n: norm(n), ids }
  })
  return { verts, center, faces }
}

/**
 * Плоская система координат грани: центр вписанной окружности, «верх» цифры,
 * 2D-контур (CCW, если смотреть снаружи) в единицах вписанного радиуса.
 */
function faceFrame(poly, face, upTarget) {
  const pts = face.ids.map((i) => poly.verts[i])
  const centroid = mean(pts)
  const frame = (origin) => {
    const t = sub(upTarget(face, pts, origin), origin)
    const up = norm(sub(t, mul(face.n, dot(t, face.n))))
    return { up, right: cross(face.n, up) }
  }
  let { up, right } = frame(centroid)
  const to2 = (o, r, u) => (p) => [dot(sub(p, o), r), dot(sub(p, o), u)]
  let P = pts.map(to2(centroid, right, up))
  const order = P.map((p, i) => ({ i, a: Math.atan2(p[1], p[0]) })).sort((a, b) => a.a - b.a)
  let ids = order.map((o) => face.ids[o.i])
  // центр вписанной окружности; у вытянутых граней (кристаллы) он не единственный — берём центр масс
  const P0 = order.map((o) => P[o.i])
  const cheb = chebyshev(P0)
  const c2 = edgeDist(P0, [0, 0]) >= edgeDist(P0, cheb) * 0.98 ? [0, 0] : cheb
  const c3 = add(add(centroid, mul(right, c2[0])), mul(up, c2[1]))
  ;({ up, right } = frame(c3))
  P = ids.map((i) => to2(c3, right, up)(poly.verts[i]))
  if (area2(P) < 0) ((P = P.reverse()), (ids = ids.reverse()))
  const rIn = edgeDist(P, [0, 0])
  return { c3, up, right, ids, P, rIn, to3: (q) => add(add(c3, mul(right, q[0])), mul(up, q[1])) }
}

/* ---------- атлас ---------- */
const cellRect = (i, span = 1) => [(i % GRID) * CELL, Math.floor(i / GRID) * CELL, CELL * span, CELL]
const toUV = (px, py) => [px / ATLAS, 1 - py / ATLAS]
const BLANK_UV = (() => {
  const [x, y] = cellRect(BLANK_CELL)
  return toUV(x + CELL / 2, y + CELL / 2)
})()

/* ---------- сборка меша со скосами ---------- */
function builder() {
  const positions = []
  const normals = []
  const uvs = []
  const indices = []
  const vert = (p, n, uv) => {
    positions.push(...p)
    normals.push(...n)
    uvs.push(...uv)
    return positions.length / 3 - 1
  }
  const tri = (i, j, k, ref) => {
    const p = (x) => at(positions, x)
    const s = Math.sign(dot(cross(sub(p(j), p(i)), sub(p(k), p(i))), ref))
    if (s === FRONT_SIGN || s === 0) indices.push(i, j, k)
    else indices.push(i, k, j)
  }
  return { positions, normals, uvs, indices, vert, tri }
}

/**
 * Видимая модель: грани с отступом `bevel`, между ними скосы, на вершинах — уголки.
 * Нормали скоса берутся от соседних граней: свет переливается, ребро выглядит скруглённым.
 */
function bevelMesh(poly, frames, bevel, faceUV) {
  const mesh = builder()
  // отступ каждой грани: вершина многогранника → её сдвинутая копия на этой грани
  const insetOf = frames.map((fr) => {
    const P2 = inset(fr.P, bevel)
    const m = new Map()
    fr.ids.forEach((id, k) => m.set(id, fr.to3(P2[k])))
    return { P2, m }
  })
  frames.forEach((fr, fi) => {
    const face = poly.faces[fi]
    const { P2 } = insetOf[fi]
    const uv = faceUV(fi)
    const ring = P2.map((q) => mesh.vert(fr.to3(q), face.n, uv(q)))
    const c = mesh.vert(fr.to3([0, 0]), face.n, uv([0, 0]))
    for (let k = 0; k < ring.length; k++) mesh.tri(c, ring[k], ring[(k + 1) % ring.length], face.n)
  })
  // скосы рёбер
  const done = new Set()
  frames.forEach((fr, fi) => {
    fr.ids.forEach((a, k) => {
      const b = fr.ids[(k + 1) % fr.ids.length]
      const key = a < b ? `${a}-${b}` : `${b}-${a}`
      if (done.has(key)) return
      const gi = frames.findIndex((g, j) => j !== fi && g.ids.includes(a) && g.ids.includes(b))
      if (gi < 0) return
      done.add(key)
      const nF = poly.faces[fi].n
      const nG = poly.faces[gi].n
      const fa = mesh.vert(insetOf[fi].m.get(a), nF, BLANK_UV)
      const fb = mesh.vert(insetOf[fi].m.get(b), nF, BLANK_UV)
      const ga = mesh.vert(insetOf[gi].m.get(a), nG, BLANK_UV)
      const gb = mesh.vert(insetOf[gi].m.get(b), nG, BLANK_UV)
      const ref = norm(add(nF, nG))
      mesh.tri(fa, fb, gb, ref)
      mesh.tri(fa, gb, ga, ref)
    })
  })
  // уголки на вершинах
  poly.verts.forEach((v, vi) => {
    const around = frames.map((fr, fi) => ({ fi, fr })).filter((x) => x.fr.ids.includes(vi))
    if (around.length < 3) return
    const n = norm(around.reduce((s, x) => add(s, poly.faces[x.fi].n), [0, 0, 0]))
    const pts = around.map((x) => ({ p: insetOf[x.fi].m.get(vi), n: poly.faces[x.fi].n }))
    const c = mean(pts.map((x) => x.p))
    const a0 = norm(sub(pts[0].p, c))
    const a1 = cross(n, a0)
    pts.sort((x, y) => Math.atan2(dot(sub(x.p, c), a1), dot(sub(x.p, c), a0)) - Math.atan2(dot(sub(y.p, c), a1), dot(sub(y.p, c), a0)))
    const ci = mesh.vert(c, n, BLANK_UV)
    const ids = pts.map((x) => mesh.vert(x.p, x.n, BLANK_UV))
    for (let k = 0; k < ids.length; k++) mesh.tri(ci, ids[k], ids[(k + 1) % ids.length], n)
  })
  return mesh
}

/* ---------- раскладка атласа: области кубиков ---------- */
const DICE = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100']
const CRYSTAL_SIDES = { d4: 4, d6: 6, d8: 8, d10: 10, d12: 12 }
const SOLID_FACES = { d4: 4, d6: 6, d8: 8, d10: 10, d12: 12, d20: 20, d100: 10 }
const REGION = (() => {
  const out = {}
  let cursor = 0
  for (const d of DICE) {
    const size = Math.max(SOLID_FACES[d], 2 * (CRYSTAL_SIDES[d] ?? 0))
    out[d] = cursor
    cursor += size + (size % 2)
  }
  if (cursor > BLANK_CELL) throw new Error(`атлас мал: ${cursor} ячеек`)
  return out
})()

/** Подпись значения: у d100 — десятки с «00» */
/**
 * Положение грани в пространстве (от центра кубика): центр, «вправо», «вверх» и нормаль,
 * s — сколько единиц модели в единице грани. По нему узоры-«обёртки» проецируют рисунок
 * со сферы вокруг кубика на каждую грань, и линии переходят через рёбра без разрыва.
 */
const frameOf = (fr, n, center, s = fr.rIn) => {
  const v = (a) => a.map((x) => Math.round(x * 1e5) / 1e5)
  return { o: v(sub(fr.c3, center)), r: v(fr.right), u: v(fr.up), n: v(n), s: Math.round(s * 1e6) / 1e6 }
}

const labelOf = (die, v) => (die === 'd100' ? (v === 0 ? '00' : String(v)) : String(v))

/** Многогранник и рамки граней обычной формы (их же берёт полая форма) */
function solidFrames(die) {
  const collider = byName[`${die}_collider`]
  const map = src.colliderFaceMap[die]
  const poly = polyFromCollider(collider, map)
  const pole = (face, pts) => pts.reduce((a, b) => (len(sub(b, poly.center)) > len(sub(a, poly.center)) ? b : a))
  const upTarget =
    die === 'd6'
      ? (face, pts, origin) => {
          // к середине ребра: вершины с наибольшей проекцией на условное направление
          const [a, b] = [...pts].sort((x, y) => dot(sub(x, origin), [1, 0.3, 0.1]) - dot(sub(y, origin), [1, 0.3, 0.1])).slice(-2)
          return mul(add(a, b), 0.5)
        }
      : die === 'd10' || die === 'd100'
        ? pole
        : (face, pts) => pts[0]
  const frames = poly.faces.map((f) => faceFrame(poly, f, upTarget))
  return { collider, map, poly, frames }
}

/** Обычная форма */
function buildSolid(die) {
  const { collider, map, poly, frames } = solidFrames(die)
  const layoutFaces = frames.map((fr, fi) => {
    const face = poly.faces[fi]
    const P = fr.P.map((q) => [q[0] / fr.rIn, q[1] / fr.rIn])
    const rect = cellRect(REGION[die] + fi)
    const k = (0.47 * CELL) / Math.max(...P.map(len2))
    let labels
    if (die === 'd4') {
      // d4 читается гранью вниз: у вершины — значение противоположной ей грани
      labels = fr.ids.map((vi, i) => {
        const opposite = poly.faces.find((g) => !g.ids.includes(vi))
        const corner = P[i]
        const r = len2(corner)
        const d = [corner[0] / r, corner[1] / r]
        return { x: r3(d[0] * r * 0.56), y: r3(d[1] * r * 0.56), a: r3(Math.atan2(d[0], d[1])), s: 0.62, text: String(opposite.value) }
      })
    } else labels = [{ x: 0, y: 0, a: 0, s: 1, text: labelOf(die, face.value) }]
    return { value: face.value, rect, k: r3(k), rIn: fr.rIn, poly: P.map((q) => q.map(r3)), labels, frame: frameOf(fr, face.n, poly.center) }
  })
  const mesh = bevelMesh(poly, frames, 0.0042, (fi) => {
    const lf = layoutFaces[fi]
    const fr = frames[fi]
    const cx = lf.rect[0] + lf.rect[2] / 2
    const cy = lf.rect[1] + lf.rect[3] / 2
    return (q) => toUV(cx + (q[0] / fr.rIn) * lf.k, cy - (q[1] / fr.rIn) * lf.k)
  })
  const visual = byName[die]
  return {
    mesh: meshJson(die, visual, mesh),
    collider,
    faceMap: map,
    layout: { die, shape: 'solid', faces: layoutFaces.map(({ rIn, ...f }) => f) },
  }
}

/**
 * Полая «жидкая» форма: рёбра — трубки, в вершинах — капли, на каждой грани —
 * медальон-подушка с числом, к углам грани от него тянутся перемычки. Всё слито
 * мягким минимумом, поэтому стыки затекают, как у расплавленного металла.
 *
 * Рисуется только лицевая сторона медальона: в координатах грани единица здесь —
 * радиус медальона (контур раскладки — круг радиуса 1), поэтому числа и слои
 * дизайна ложатся на медальон так же, как на целую грань обычной формы. Вокруг
 * круга в ячейке атласа — цвет рёбер (его закрашивает render.ts), остальная
 * поверхность смотрит в пустую ячейку.
 */
const HOLLOW = {
  tube: 0.07, // радиус трубки ребра — доля радиуса описанной сферы кубика
  blob: 1.32, // радиус капли в вершине — в радиусах трубки
  medallion: 0.55, // радиус медальона — доля вписанного радиуса грани
  thick: 0.62, // полутолщина медальона — в радиусах трубки
  dome: 0.22, // выпуклость медальона — в его полутолщине
  strut: [0.62, 0.5], // радиус перемычки у медальона и у вершины — в радиусах трубки
  melt: 0.75, // ширина натёка на стыках — в радиусах трубки
  cells: 2.2, // ячеек сетки на радиус трубки (потом сетка прореживается)
  edge: 1.45, // самое длинное ребро после прореживания — в радиусах трубки
}
/**
 * Свои размеры кубиков. Зазор между медальоном и трубками рёбер должен быть заметно
 * шире натёка (melt): иначе между ними натягивается тонкая мятая плёнка.
 */
const HOLLOW_DIE = {
  d4: { medallion: 0.56 },
  d6: { medallion: 0.5 },
  d8: { medallion: 0.5 },
  d10: { medallion: 0.55 },
  d100: { medallion: 0.55 },
  d12: { medallion: 0.55 },
  d20: { medallion: 0.55, tube: 0.056 },
}
/** Бюджет треугольников на кубик: файл моделей не должен раздуваться */
const HOLLOW_TRIS = { d4: 3200, d6: 3800, d8: 4200, d10: 5200, d12: 6000, d20: 7000, d100: 5200 }
/** Сколько пикселей атласа на единицу (радиус медальона): круг и поле вокруг него влезают в ячейку */
const HOLLOW_K = 0.4 * CELL
/** до какого радиуса (в радиусах медальона) поверхность ещё берёт текстуру своей грани */
const HOLLOW_REACH = 1.18

function buildHollow(die) {
  const { collider, map, poly, frames } = solidFrames(die)
  const P = { ...HOLLOW, ...(HOLLOW_DIE[die] ?? {}) }
  const R = Math.max(...poly.verts.map((v) => len(v)))
  const tube = P.tube * R
  // вершины чуть внутрь: внешний край трубок и капель — примерно на месте рёбер коллайдера
  const pull = (v) => mul(v, 1 - (tube * 1.05) / len(v))
  const V = poly.verts.map(pull)
  const prims = []
  V.forEach((v) => prims.push(sphere(v, tube * P.blob)))
  const edges = new Set()
  frames.forEach((fr) =>
    fr.ids.forEach((a, k) => {
      const b = fr.ids[(k + 1) % fr.ids.length]
      const key = a < b ? `${a}-${b}` : `${b}-${a}`
      if (edges.has(key)) return
      edges.add(key)
      prims.push(capsule(V[a], V[b], tube))
    }),
  )
  const medallions = frames.map((fr, fi) => {
    const n = poly.faces[fi].n
    // плоскость граней сдвинулась вместе с вершинами — берём средний сдвиг вершин грани
    const s = fr.ids.reduce((acc, id) => acc + len(V[id]) / len(poly.verts[id]), 0) / fr.ids.length
    const rm = P.medallion * fr.rIn
    const h = P.thick * tube
    const c = add(mul(fr.c3, s), mul(n, -h * 0.35))
    prims.push(disc(c, n, rm, h, P.dome * h))
    for (const id of fr.ids) {
      const dir = norm(sub(V[id], c))
      const from = add(c, mul(dir, rm * 0.82))
      prims.push(capsule(from, V[id], P.strut[0] * tube, P.strut[1] * tube))
    }
    return { c, n, right: fr.right, up: fr.up, rm }
  })
  const f = field(prims, P.melt * tube, tube * 3)
  const step = tube / P.cells
  const raw = surfaceNets(f, R + tube, step)

  // какой грани принадлежит вершина: лицевая сторона медальона и немного вокруг
  const rawClass = raw.positions.map((p, vi) => {
    const nm = raw.normals[vi]
    let best = -1
    let bestDot = 0.55
    medallions.forEach((md, fi) => {
      const q = sub(p, md.c)
      if (dot(q, md.n) < 0) return
      const x = dot(q, md.right) / md.rm
      const y = dot(q, md.up) / md.rm
      if (x * x + y * y > HOLLOW_REACH * HOLLOW_REACH) return
      const d = dot(nm, md.n)
      if (d > bestDot) ((bestDot = d), (best = fi))
    })
    return best
  })
  const surf = decimate(raw, f, step, rawClass, HOLLOW_TRIS[die], P.edge * tube)
  const classOf = surf.cls

  const layoutFaces = frames.map((fr, fi) => {
    const face = poly.faces[fi]
    const rect = cellRect(REGION[die] + fi)
    let labels
    if (die === 'd4') {
      labels = fr.ids.map((vi, i) => {
        const opposite = poly.faces.find((g) => !g.ids.includes(vi))
        const c = fr.P[i]
        const r = len2(c)
        const d = [c[0] / r, c[1] / r]
        return { x: r3(d[0] * 0.54), y: r3(d[1] * 0.54), a: r3(Math.atan2(d[0], d[1])), s: 0.5, text: String(opposite.value) }
      })
    } else labels = [{ x: 0, y: 0, a: 0, s: die === 'd100' || face.value >= 10 ? 0.78 : 0.86, text: labelOf(die, face.value) }]
    const circle = Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2
      return [r3(Math.cos(a)), r3(Math.sin(a))]
    })
    const md = medallions[fi]
    const frame = frameOf({ c3: md.c, right: md.right, up: md.up }, md.n, poly.center, md.rm)
    return { value: face.value, rect, k: r3(HOLLOW_K), poly: circle, labels, sym: die === 'd10' || die === 'd100' ? 1 : fr.ids.length, frame }
  })

  // треугольники: сначала грани по порядку (от центра медальона наружу), потом всё остальное
  const mesh = builder()
  const vcache = new Map()
  const vtx = (vi, cls) => {
    const key = `${vi}:${cls}`
    let out = vcache.get(key)
    if (out !== undefined) return out
    const p = surf.positions[vi]
    let uv = BLANK_UV
    if (cls >= 0) {
      const md = medallions[cls]
      const lf = layoutFaces[cls]
      const q = sub(p, md.c)
      const cx = lf.rect[0] + lf.rect[2] / 2
      const cy = lf.rect[1] + lf.rect[3] / 2
      uv = toUV(cx + (dot(q, md.right) / md.rm) * HOLLOW_K, cy - (dot(q, md.up) / md.rm) * HOLLOW_K)
    }
    out = mesh.vert(p, surf.normals[vi], uv)
    vcache.set(key, out)
    return out
  }
  const byFace = frames.map(() => [])
  const rest = []
  for (const t of surf.tris) {
    const c = classOf[t[0]]
    if (c >= 0 && classOf[t[1]] === c && classOf[t[2]] === c) byFace[c].push(t)
    else rest.push(t)
  }
  const emit = (t, cls) => {
    const ref = norm(t.reduce((s, vi) => add(s, surf.normals[vi]), [0, 0, 0]))
    mesh.tri(vtx(t[0], cls), vtx(t[1], cls), vtx(t[2], cls), ref)
  }
  byFace.forEach((list, fi) => {
    const md = medallions[fi]
    const centerDist = (t) => len(sub(mean(t.map((vi) => surf.positions[vi])), md.c))
    list.sort((a, b) => centerDist(a) - centerDist(b))
    list.forEach((t) => emit(t, fi))
    layoutFaces[fi].tris = list.length
  })
  rest.forEach((t) => emit(t, -1))

  return {
    mesh: meshJson(die, byName[die], mesh, 4),
    collider,
    faceMap: map,
    layout: { die, shape: 'hollow', faces: layoutFaces },
  }
}

/** Кристалл-осколок: n-угольная призма вдоль X с пирамидками на концах */
function buildCrystal(die) {
  const n = CRYSTAL_SIDES[die]
  const a = { 4: 0.052, 6: 0.058, 8: 0.062, 10: 0.066, 12: 0.07 }[n] // вписанный радиус сечения
  const R = a / Math.cos(Math.PI / n)
  const L = 0.17 // длина призмы
  const H = 0.065 // высота острия
  const verts = []
  for (const x of [-L / 2, L / 2]) for (let i = 0; i < n; i++) {
    // грань i между вершинами i и i+1: её нормаль под углом (i + 0.5)·2π/n
    const t = (i / n) * Math.PI * 2
    verts.push([x, Math.cos(t) * R, Math.sin(t) * R])
  }
  const tipL = verts.push([-L / 2 - H, 0, 0]) - 1
  const tipR = verts.push([L / 2 + H, 0, 0]) - 1
  // значения длинных граней: противоположные в сумме n+1
  const value = (i) => (i < n / 2 ? 2 * i + 1 : n - 2 * (i - n / 2))
  const faces = []
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const t = ((i + 0.5) / n) * Math.PI * 2
    faces.push({ value: value(i), n: [0, Math.cos(t), Math.sin(t)], ids: [i, j, n + j, n + i], long: true, i })
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const capL = { value: value(i), ids: [tipL, i, j], cap: true }
    const capR = { value: value(i), ids: [tipR, n + j, n + i], cap: true }
    for (const c of [capL, capR]) {
      const [p, q, r] = c.ids.map((id) => verts[id])
      let nn = norm(cross(sub(q, p), sub(r, p)))
      if (dot(nn, sub(mean([p, q, r]), [0, 0, 0])) < 0) nn = mul(nn, -1)
      c.n = nn
      faces.push(c)
    }
  }
  const poly = { verts, center: [0, 0, 0], faces }
  // d4 читается гранью вниз: сверху пишем значение противоположной грани
  const shown = (f) => (die === 'd4' ? faces[(f.i + n / 2) % n].value : f.value)
  // верх цифры — поперёк оси: число пишется вдоль длинной грани
  const upTarget = (face, pts, origin) => add(origin, cross([1, 0, 0], face.n))
  const frames = faces.map((f) => (f.long ? faceFrame(poly, f, upTarget) : capFrame(poly, f)))
  const layoutFaces = []
  const uvFns = frames.map((fr, fi) => {
    const f = faces[fi]
    if (!f.long) return () => BLANK_UV
    const P = fr.P.map((q) => [q[0] / fr.rIn, q[1] / fr.rIn])
    const rect = cellRect(REGION[die] + 2 * f.i, 2)
    const hw = Math.max(...P.map((q) => Math.abs(q[0])))
    const hh = Math.max(...P.map((q) => Math.abs(q[1])))
    const k = Math.min((0.47 * rect[2]) / hw, (0.47 * rect[3]) / hh)
    layoutFaces.push({ value: f.value, rect, k: r3(k), poly: P.map((q) => q.map(r3)), labels: [{ x: 0, y: 0, a: 0, s: 1, text: String(shown(f)) }], frame: frameOf(fr, f.n, [0, 0, 0]) })
    const cx = rect[0] + rect[2] / 2
    const cy = rect[1] + rect[3] / 2
    return (q) => toUV(cx + (q[0] / fr.rIn) * k, cy - (q[1] / fr.rIn) * k)
  })
  const mesh = bevelMesh(poly, frames, 0.003, (fi) => uvFns[fi])
  // коллайдер: те же грани треугольниками, у каждого треугольника своя нормаль
  const cPos = []
  const cNorm = []
  const cIdx = []
  const faceMap = {}
  for (const f of faces) {
    const tris = f.ids.length === 4 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]
    for (const t of tris) {
      let [p, q, r] = t.map((k) => verts[f.ids[k]])
      if (Math.sign(dot(cross(sub(q, p), sub(r, p)), f.n)) !== FRONT_SIGN) [q, r] = [r, q]
      faceMap[cIdx.length / 3] = f.value
      for (const v of [p, q, r]) (cIdx.push(cPos.length / 3), cPos.push(...v.map(r5)), cNorm.push(...f.n.map(r5)))
    }
  }
  const base = byName[`${die}_collider`]
  const collider = {
    name: `${die}_collider`,
    id: `${die}_collider`,
    billboardMode: 0,
    position: [0, 0, 0],
    rotationQuaternion: [0, 0, 0, -1],
    scaling: [1, 1, 1],
    isVisible: true,
    isEnabled: true,
    pickable: false,
    physicsImpostor: base.physicsImpostor,
    physicsMass: base.physicsMass,
    physicsFriction: base.physicsFriction,
    physicsRestitution: base.physicsRestitution,
    positions: cPos,
    normals: cNorm,
    indices: cIdx,
  }
  return {
    mesh: meshJson(die, { position: [0, 0, 0], rotationQuaternion: [0, 0, 0, -1], scaling: [1, 1, 1] }, mesh),
    collider,
    faceMap,
    layout: { die, shape: 'crystal', faces: layoutFaces },
  }
}

/** Рамка для торцевой грани кристалла: цифр нет, нужен только контур для отступа */
function capFrame(poly, f) {
  return faceFrame(poly, f, (face, pts) => pts[0])
}

/** digits — знаков после запятой: у полых форм вершин много, файл не должен раздуваться */
function meshJson(name, visual, mesh, digits = 5) {
  const k = 10 ** digits
  const r = (x) => Math.round(x * k) / k
  return {
    name,
    id: name,
    billboardMode: 0,
    position: visual.position,
    rotationQuaternion: visual.rotationQuaternion,
    scaling: visual.scaling,
    isVisible: true,
    isEnabled: true,
    pickable: false,
    positions: mesh.positions.map(r),
    normals: mesh.normals.map(digits < 5 ? r3 : r),
    uvs: mesh.uvs.map(r),
    indices: mesh.indices,
  }
}

function blankPng(size) {
  const table = Array.from({ length: 256 }, (_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c >>> 0
  })
  const crc = (buf) => {
    let c = 0xffffffff
    for (const b of buf) c = table[(c ^ b) & 255] ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length)
    out.writeUInt32BE(data.length, 0)
    out.write(type, 4, 'ascii')
    data.copy(out, 8)
    out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length)
    return out
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const raw = Buffer.alloc((size * 4 + 1) * size)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

/* ---------- main ---------- */
const atlasInfo = { size: ATLAS, cell: CELL, grid: GRID, blank: cellRect(BLANK_CELL) }
function write(file, parts) {
  const out = {
    producer: { name: 'build-dice-models.mjs', version: '1' },
    gravity: src.gravity,
    meshes: [...parts.map((p) => p.mesh), ...parts.map((p) => p.collider)],
    colliderFaceMap: Object.fromEntries(parts.map((p) => [p.mesh.name, p.faceMap])),
    vantageLayout: { atlas: atlasInfo, dice: Object.fromEntries(parts.map((p) => [p.mesh.name, p.layout])) },
  }
  fs.writeFileSync(path.join(OUT, file), JSON.stringify(out))
  const kb = (fs.statSync(path.join(OUT, file)).size / 1024).toFixed(0)
  console.log(file, `${kb} КБ`, parts.map((p) => `${p.mesh.name}:${p.mesh.indices.length / 3}`).join(' '))
}
fs.mkdirSync(OUT, { recursive: true })
write('solid.json', DICE.map(buildSolid))
write('crystal.json', Object.keys(CRYSTAL_SIDES).map(buildCrystal))
write('hollow.json', DICE.map(buildHollow))
fs.writeFileSync(path.join(ROOT, 'public/assets/themes/blank.png'), blankPng(4))
