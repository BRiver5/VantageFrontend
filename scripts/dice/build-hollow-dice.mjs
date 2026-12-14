/**
 * Полые кубики: рамка по краю грани, сквозные окна и медальон с цифрой
 * на перемычках. У d4 вместо медальона угловые площадки с тремя числами.
 *
 * Модель строится по коллайдерам обычной темы (vantage.json): у них плоские
 * грани без фасок. Коллайдеры и colliderFaceMap копируются как есть, поэтому
 * библиотека считает результат броска (и подкручивает его) точно так же.
 *
 * Цифры здесь не рисуются: в файл кладётся раскладка атласа (`vantageAtlas`),
 * а текстуру по ней собирает браузер (src/dice/diceMetal.ts), чтобы шрифт
 * можно было менять без пересборки модели.
 *
 *   node scripts/dice/build-hollow-dice.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import earcut from 'earcut'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const SRC = path.join(ROOT, 'public/assets/themes/vantage/vantage.json')
const OUT_DIR = path.join(ROOT, 'public/assets/themes/silver')

/** Доли от вписанного радиуса грани (кроме thickness — доля расстояния до грани от центра) */
const SHAPE = {
  frame: 0.15, // ширина рамки с одной стороны ребра
  medallion: 0.5, // радиус медальона
  strut: 0.16, // ширина перемычки
  thickness: 0.085, // толщина стенки
  arcSegments: 28,
  d4Pad: 0.46, // глубина угловой площадки d4 (доля расстояния до угла окна)
}
const PER_DIE = {
  d6: { medallion: 0.48 },
  d10: { medallion: 0.56, frame: 0.17 },
  d100: { medallion: 0.56, frame: 0.17 },
}

const ATLAS = { size: 1024, cols: 9, rows: 8 }
const CELL = Math.floor(ATLAS.size / ATLAS.cols)
/** Пустая ячейка — для всего, где цифр нет */
const BLANK_CELL = ATLAS.cols * ATLAS.rows - 1

/* ---------- векторы ---------- */
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const len = (a) => Math.hypot(a[0], a[1], a[2])
const norm = (a) => mul(a, 1 / (len(a) || 1))
const at = (arr, i) => [arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]]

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

/* ---------- исходник ---------- */
const src = JSON.parse(fs.readFileSync(SRC, 'utf8'))
const byName = Object.fromEntries(src.meshes.map((m) => [m.name, m]))

/** В каком порядке обходятся лицевые треугольники в этом файле (знак cross·normal) */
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
 * Грани коллайдера. Треугольники одной грани у них не строго в одной плоскости
 * (расхождение нормалей ~0.01), поэтому грань = треугольники с одним значением
 * в colliderFaceMap; нормаль — средняя по площади.
 */
function facesOf(collider, map) {
  const pos = collider.positions
  const idx = collider.indices
  const uniq = []
  for (let i = 0; i < pos.length / 3; i++) {
    const p = at(pos, i)
    if (!uniq.some((q) => len(sub(p, q)) < 1e-6)) uniq.push(p)
  }
  const center = mul(uniq.reduce(add, [0, 0, 0]), 1 / uniq.length)
  const groups = new Map()
  for (let t = 0; t < idx.length / 3; t++) {
    const value = map[t]
    if (value === undefined) throw new Error(`треугольник ${t} без значения`)
    const tri = [0, 1, 2].map((k) => at(pos, idx[t * 3 + k]))
    let n = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]))
    const mid = mul(add(add(tri[0], tri[1]), tri[2]), 1 / 3)
    if (dot(n, sub(mid, center)) < 0) n = mul(n, -1)
    let g = groups.get(value)
    if (!g) groups.set(value, (g = { value, n: [0, 0, 0], tris: [], pts: [] }))
    g.n = add(g.n, n)
    g.tris.push(t)
    for (const p of tri) if (!g.pts.some((q) => len(sub(p, q)) < 1e-6)) g.pts.push(p)
  }
  const faces = [...groups.values()].map((g) => {
    const n = norm(g.n)
    const mean = mul(g.pts.reduce(add, [0, 0, 0]), 1 / g.pts.length)
    return { ...g, n, d: dot(n, sub(mean, center)) }
  })
  return { center, faces }
}

/* ---------- плоская геометрия грани ---------- */

/** Внутренний отступ выпуклого многоугольника (CCW) на w */
function inset(poly, w) {
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length]
    const e = sub2(b, a)
    const l = len2(e)
    const n = [-e[1] / l, e[0] / l] // внутрь для CCW
    return { n, c: dot2(n, a) + w }
  })
  return poly.map((_, i) => {
    const l1 = lines[(i - 1 + poly.length) % poly.length]
    const l2 = lines[i]
    const det = l1.n[0] * l2.n[1] - l1.n[1] * l2.n[0]
    return [(l1.c * l2.n[1] - l1.n[1] * l2.c) / det, (l1.n[0] * l2.c - l1.c * l2.n[0]) / det]
  })
}

/** Расстояние от точки до ближайшего ребра (внутри — положительное) */
function edgeDist(poly, p) {
  let m = Infinity
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const e = sub2(poly[(i + 1) % poly.length], a)
    const l = len2(e)
    m = Math.min(m, (-e[1] * (p[0] - a[0]) + e[0] * (p[1] - a[1])) / l)
  }
  return m
}

/** Центр вписанной окружности (самая «глубокая» точка) — перебором с уточнением */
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

/** Пересечение луча o + t·d (t > tMin) с границей многоугольника: точка и номер ребра */
function rayHit(poly, o, d, tMin) {
  let hit = null
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const e = sub2(poly[(i + 1) % poly.length], a)
    const det = d[0] * -e[1] - d[1] * -e[0]
    if (Math.abs(det) < 1e-12) continue
    const r = sub2(a, o)
    const t = (r[0] * -e[1] - r[1] * -e[0]) / det
    const s = (d[0] * r[1] - d[1] * r[0]) / det
    if (t > tMin && s >= -1e-9 && s <= 1 + 1e-9 && (!hit || t < hit.t)) hit = { t, edge: i, p: [o[0] + d[0] * t, o[1] + d[1] * t] }
  }
  if (!hit) throw new Error('луч перемычки не дошёл до окна')
  return hit
}

/** Отсечь выпуклый многоугольник полуплоскостью dot(n, p) <= c */
function clip(poly, n, c) {
  const out = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const da = dot2(n, a) - c
    const db = dot2(n, b) - c
    if (da <= 0) out.push(a)
    if (da * db < 0) {
      const t = da / (da - db)
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
  }
  return out
}

const TAU = Math.PI * 2
const wrap = (a) => ((a % TAU) + TAU) % TAU

/**
 * Грань с медальоном. Всё в 2D, начало — центр вписанной окружности.
 * Возвращает: области для заливки (с дырами), петли проёмов, медальон.
 */
function medallionFace(P, opt) {
  const rIn = edgeDist(P, [0, 0])
  const W = inset(P, opt.frame * rIn)
  const R = opt.medallion * rIn
  const half = (opt.strut * rIn) / 2
  const alpha = Math.asin(half / R)
  const struts = W.map((corner) => {
    const d = [corner[0] / len2(corner), corner[1] / len2(corner)]
    const perp = [-d[1], d[0]]
    const tc = Math.sqrt(R * R - half * half)
    const theta = Math.atan2(d[1], d[0])
    const side = (sgn) => {
      const o = [perp[0] * half * sgn, perp[1] * half * sgn]
      return { circle: [o[0] + d[0] * tc, o[1] + d[1] * tc], hit: rayHit(W, o, d, tc), angle: wrap(theta + sgn * alpha) }
    }
    return { plus: side(1), minus: side(-1) }
  })

  // окружность медальона: равномерные точки + точки примыкания перемычек
  let angles = []
  for (let i = 0; i < opt.arcSegments; i++) angles.push((i / opt.arcSegments) * TAU)
  const fixed = struts.flatMap((s) => [s.plus.angle, s.minus.angle])
  angles = angles.filter((a) => fixed.every((f) => Math.min(Math.abs(a - f), TAU - Math.abs(a - f)) > (TAU / opt.arcSegments) * 0.35))
  angles = [...angles, ...fixed].sort((a, b) => a - b)
  const onCircle = (a) => [Math.cos(a) * R, Math.sin(a) * R]
  /** Дуга CCW от a0 до a1 включительно */
  const arc = (a0, a1) => {
    const spanA = wrap(a1 - a0)
    return angles
      .map((a) => ({ a, k: wrap(a - a0) }))
      .filter((x) => x.k <= spanA + 1e-9)
      .sort((x, y) => x.k - y.k)
      .map((x) => onCircle(x.a))
  }
  /** Точки окна от попадания A (ребро ea) до попадания B (ребро eb), CCW */
  const walk = (A, B) => {
    const pts = [A.p]
    let e = A.edge
    let guard = 0
    while (e !== B.edge || (guard === 0 && dot2(sub2(B.p, A.p), sub2(W[(e + 1) % W.length], W[e])) < 0)) {
      e = (e + 1) % W.length
      pts.push(W[e])
      if (++guard > W.length + 1) throw new Error('обход окна зациклился')
    }
    pts.push(B.p)
    return pts
  }

  const holes = []
  const star = []
  for (let k = 0; k < struts.length; k++) {
    const a = struts[k]
    const b = struts[(k + 1) % struts.length]
    const rim = walk(a.plus.hit, b.minus.hit)
    // проём: вдоль перемычки k наружу, по окну, вдоль перемычки k+1 внутрь, по дуге назад (CW)
    const back = arc(a.plus.angle, b.minus.angle).reverse()
    holes.push([a.plus.circle, ...rim, ...back.slice(0, -1)])
    // контур «проёмы + медальон»: окно, затем дно выреза под перемычкой k+1
    star.push(...rim, ...arc(b.minus.angle, b.plus.angle))
  }
  // медальон
  const disk = angles.map(onCircle)
  return { rIn, R, regions: [{ outer: P, holes: [star], numbered: false }, { outer: disk, holes: [], numbered: true }], holes }
}

/** d4: окно-шестиугольник, по углам площадки с числами */
function d4Face(P, opt) {
  const rIn = edgeDist(P, [0, 0])
  const W = inset(P, opt.frame * rIn)
  let hole = W
  for (const c of W) {
    const r = len2(c)
    hole = clip(hole, [c[0] / r, c[1] / r], r * (1 - opt.d4Pad))
  }
  return { rIn, regions: [{ outer: P, holes: [hole], numbered: true }], holes: [hole], W }
}

/* ---------- сборка меша ---------- */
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
  /** Треугольник, развёрнутый лицом в сторону ref */
  const tri = (i, j, k, ref) => {
    const p = (x) => at(positions, x)
    const s = Math.sign(dot(cross(sub(p(j), p(i)), sub(p(k), p(i))), ref))
    if (s === FRONT_SIGN || s === 0) indices.push(i, j, k)
    else indices.push(i, k, j)
  }
  return { positions, normals, uvs, indices, vert, tri }
}

const cellOrigin = (i) => [(i % ATLAS.cols) * CELL, Math.floor(i / ATLAS.cols) * CELL]
const toUV = (px, py) => [px / ATLAS.size, 1 - py / ATLAS.size]
const BLANK_UV = (() => {
  const [x, y] = cellOrigin(BLANK_CELL)
  return toUV(x + CELL / 2, y + CELL / 2)
})()

const r6 = (x) => Math.round(x * 1e5) / 1e5

function buildDie(name, atlasFaces, nextCell) {
  const visual = byName[name]
  const collider = byName[`${name}_collider`]
  const map = src.colliderFaceMap[name]
  const opt = { ...SHAPE, ...(PER_DIE[name] ?? {}) }
  const { center, faces } = facesOf(collider, map)
  const h = Math.min(...faces.map((f) => f.d))
  const kIn = (h - opt.thickness * h) / h
  const inner = (p) => add(center, mul(sub(p, center), kIn))
  const mesh = builder()

  // d4: число у вершины = значение грани напротив неё (d4 читается гранью вниз)
  const d4Label = (v) => {
    const opposite = faces.find((f) => !f.pts.some((q) => len(sub(q, v)) < 1e-6))
    return String(opposite.value)
  }

  for (const f of faces) {
    const centroid = mul(f.pts.reduce(add, [0, 0, 0]), 1 / f.pts.length)
    // куда смотрит верх цифры
    let target
    if (name === 'd6') {
      const [a, b] = [...f.pts].sort((x, y) => dot(sub(x, centroid), [1, 0.3, 0.1]) - dot(sub(y, centroid), [1, 0.3, 0.1])).slice(-2)
      target = mul(add(a, b), 0.5)
    } else if (name === 'd10' || name === 'd100') {
      // к полюсу: у каждого «воздушного змея» это самая дальняя от центра вершина
      target = f.pts.reduce((a, b) => (len(sub(b, center)) > len(sub(a, center)) ? b : a))
    } else target = f.pts[0]
    const frame = (origin) => {
      const up = norm(sub(sub(target, origin), mul(f.n, dot(sub(target, origin), f.n))))
      const right = cross(f.n, up) // проверено на картинке: так цифры не зеркалятся
      return { up, right }
    }
    let { up, right } = frame(centroid)
    let to2 = (p) => [dot(sub(p, centroid), right), dot(sub(p, centroid), up)]
    let P = f.pts.map(to2)
    // упорядочить вершины по углу (CCW)
    const order = P.map((p, i) => ({ i, a: Math.atan2(p[1], p[0]) })).sort((a, b) => a.a - b.a)
    let pts3 = order.map((o) => f.pts[o.i])
    const c2 = chebyshev(order.map((o) => P[o.i]))
    const c3 = add(add(centroid, mul(right, c2[0])), mul(up, c2[1]))
    ;({ up, right } = frame(c3))
    to2 = (p) => [dot(sub(p, c3), right), dot(sub(p, c3), up)]
    P = pts3.map(to2)
    if (area2(P) < 0) ((P = P.reverse()), (pts3 = pts3.reverse()))
    // вершины контура грани — точно как у коллайдера, чтобы соседние грани сходились без щелей
    const exact = new Map(P.map((q, i) => [q, pts3[i]]))
    const to3 = (q) => exact.get(q) ?? add(add(c3, mul(right, q[0])), mul(up, q[1]))

    const face = name === 'd4' ? d4Face(P, opt) : medallionFace(P, opt)
    const cell = nextCell()
    const [cx0, cy0] = cellOrigin(cell)
    const ccx = cx0 + CELL / 2
    const ccy = cy0 + CELL / 2
    // пикселей атласа на единицу длины грани
    const kTex = name === 'd4' ? (0.47 * CELL) / Math.max(...P.map(len2)) : (0.46 * CELL) / face.R
    const uvOf = (q) => toUV(ccx + q[0] * kTex, ccy - q[1] * kTex)

    const value = f.value
    if (name === 'd4') {
      const corners = face.W.map((c, i) => {
        const r = len2(c)
        const d = [c[0] / r, c[1] / r]
        const inner0 = r * (1 - opt.d4Pad)
        const rPad = inner0 + 0.42 * (len2(P[i]) - inner0)
        return {
          x: r6(ccx + d[0] * rPad * kTex),
          y: r6(ccy - d[1] * rPad * kTex),
          angle: r6(Math.atan2(d[0], d[1])),
          size: r6((len2(P[i]) - inner0) * 0.52 * kTex),
          label: d4Label(pts3[i]),
        }
      })
      atlasFaces.push({ die: name, cell, corners })
    } else {
      const label = name === 'd100' ? (value === 0 ? '00' : String(value)) : String(value)
      atlasFaces.push({ die: name, cell, x: ccx, y: ccy, r: r6(face.R * kTex), label })
    }

    // внешняя и внутренняя поверхности
    for (const reg of face.regions) {
      const flat = [...reg.outer.flat()]
      const holeIdx = []
      for (const hl of reg.holes) (holeIdx.push(flat.length / 2), flat.push(...hl.flat()))
      const all = [...reg.outer, ...reg.holes.flat()]
      const tris = earcut(flat, holeIdx, 2)
      const outerIdx = all.map((q) => mesh.vert(to3(q), f.n, reg.numbered ? uvOf(q) : BLANK_UV))
      const innerN = mul(f.n, -1)
      const innerIdx = all.map((q) => mesh.vert(inner(to3(q)), innerN, BLANK_UV))
      for (let t = 0; t < tris.length; t += 3) {
        mesh.tri(outerIdx[tris[t]], outerIdx[tris[t + 1]], outerIdx[tris[t + 2]], f.n)
        mesh.tri(innerIdx[tris[t]], innerIdx[tris[t + 1]], innerIdx[tris[t + 2]], innerN)
      }
    }

    // стенки проёмов
    for (let loop of face.holes) {
      if (area2(loop) < 0) loop = [...loop].reverse()
      const onMedallion = (q) => face.R && Math.abs(len2(q) - face.R) < face.R * 1e-6
      for (let i = 0; i < loop.length; i++) {
        const a = loop[i]
        const b = loop[(i + 1) % loop.length]
        const e = sub2(b, a)
        const l = len2(e)
        if (l < 1e-9) continue
        const into = [-e[1] / l, e[0] / l] // внутрь проёма (CCW)
        const flatN = norm(add(mul(right, into[0]), mul(up, into[1])))
        const nOf = (q) => (onMedallion(a) && onMedallion(b) ? norm(add(mul(right, q[0]), mul(up, q[1]))) : flatN)
        const A = to3(a)
        const B = to3(b)
        const ia = mesh.vert(A, nOf(a), BLANK_UV)
        const ib = mesh.vert(B, nOf(b), BLANK_UV)
        const ja = mesh.vert(inner(A), nOf(a), BLANK_UV)
        const jb = mesh.vert(inner(B), nOf(b), BLANK_UV)
        mesh.tri(ia, ib, jb, flatN)
        mesh.tri(ia, jb, ja, flatN)
      }
    }
  }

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
    positions: mesh.positions.map(r6),
    normals: mesh.normals.map(r6),
    uvs: mesh.uvs.map(r6),
    indices: mesh.indices,
  }
}

/* ---------- PNG-заглушка: прозрачная, пока браузер не нарисует цифры ---------- */
function blankPng(size) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c >>> 0
  })
  const crc = (buf) => {
    let c = 0xffffffff
    for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8)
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
  ihdr[8] = 8 // бит на канал
  ihdr[9] = 6 // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

/* ---------- main ---------- */
const DICE = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100']
let cell = 0
const atlasFaces = []
const meshes = DICE.map((n) => buildDie(n, atlasFaces, () => cell++))
if (cell > BLANK_CELL) throw new Error(`граней ${cell}, а ячеек атласа ${BLANK_CELL}`)
const colliders = DICE.map((n) => byName[`${n}_collider`])

const out = {
  producer: { name: 'build-hollow-dice.mjs', version: '1' },
  gravity: src.gravity,
  meshes: [...meshes, ...colliders],
  colliderFaceMap: src.colliderFaceMap,
  vantageAtlas: { size: ATLAS.size, faces: atlasFaces },
}
fs.mkdirSync(OUT_DIR, { recursive: true })
fs.writeFileSync(path.join(OUT_DIR, 'hollow.json'), JSON.stringify(out))
fs.writeFileSync(path.join(OUT_DIR, 'blank.png'), blankPng(4))
for (const m of meshes) console.log(m.name.padEnd(5), 'вершин', m.positions.length / 3, 'треугольников', m.indices.length / 3)
console.log('граней в атласе', atlasFaces.length)
