/**
 * Связи мира «сетью», как граф в Obsidian: все статьи сразу, связанные притягиваются, остальные
 * отталкиваются; узлы слегка плавают. Колесо — зум к курсору, перетаскивание фона — прокрутка,
 * перетаскивание узла — двигать его; клик — выбрать статью: камера плавно летит к ней, связи подсвечиваются.
 *
 * Рисуется на canvas (у Кринна ~450 узлов и ~2800 связей — SVG на каждом кадре не потянет).
 * Физика своя, простая: отталкивание всех пар (n² — для нескольких сотен узлов хватает), пружины
 * на рёбрах, притяжение к центру, затухание; поверх — медленное «дыхание» каждого узла.
 */
import { useEffect, useRef, useState } from 'react'
import type { AtlasGraph, GraphNode } from '../api/atlas'

interface Body {
  node: GraphNode
  x: number
  y: number
  vx: number
  vy: number
  r: number
  color: string
  phase: number
  pinned: boolean
  /** второстепенная статья (мало связей) — можно скрыть */
  minor: boolean
}

type Edge = { a: Body; b: Body; w: number; k: number }

interface Props {
  graph: AtlasGraph
  selected: string | null
  colorOf: (n: GraphNode) => string
  label: (n: GraphNode) => string
  onPick: (id: string) => void
}

// подобрано прогоном на графах Планов (86 узлов, 631 связь) и Кринна (447 / ~2800): без ограничения скорости
// узлы «выстреливают» за край, без ослабления пружин у узлов-хабов всё слипается в комок
const LINK_LEN = 90
const REPULSE = 9000
const SPRING = 0.02
const GRAVITY = 0.01
const DAMP = 0.86
const VMAX = 8

// детерминированный «случайный» старт: одинаковая раскладка при каждом заходе
function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967295
}

/** Камера на всю сеть: по 3–97-му процентилю координат, чтобы одиночки на краю не мельчили всё остальное */
function frame(bodies: Body[], w: number, h: number) {
  const xs = bodies.map((b) => b.x).sort((a, b) => a - b)
  const ys = bodies.map((b) => b.y).sort((a, b) => a - b)
  const q = (a: number[], p: number) => a[Math.floor(p * (a.length - 1))]
  const [x0, x1, y0, y1] = [q(xs, 0.03), q(xs, 0.97), q(ys, 0.03), q(ys, 0.97)]
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: Math.min(2, w / (x1 - x0 + 120), h / (y1 - y0 + 120)) }
}

/**
 * Новая раскладка «вслепую» (для «Встряхнуть»): та же физика, но от новой случайной расстановки и без отрисовки —
 * сеть приходит в другой локальный минимум, то есть заметно меняет вид. ~300 шагов: на Кринне (447 узлов) — доли секунды.
 */
function relayout(bodies: Body[], edges: Edge[]): [number, number][] {
  const n = bodies.length
  const R = 40 * Math.sqrt(n)
  const idx = new Map(bodies.map((b, i) => [b, i]))
  const x = new Float64Array(n)
  const y = new Float64Array(n)
  const vx = new Float64Array(n)
  const vy = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const d = Math.sqrt(Math.random()) * R
    x[i] = Math.cos(a) * d
    y[i] = Math.sin(a) * d
  }
  const E = edges.map((e) => [idx.get(e.a)!, idx.get(e.b)!, e.k] as const)
  let heat = 1
  for (let step = 0; step < 320; step++) {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dx = x[i] - x[j]
        let dy = y[i] - y[j]
        let d2 = dx * dx + dy * dy
        if (d2 < 1) {
          dx = Math.random() - 0.5
          dy = Math.random() - 0.5
          d2 = 1
        }
        const d = Math.sqrt(d2)
        const f = (REPULSE * heat) / d2
        dx = (dx / d) * f
        dy = (dy / d) * f
        vx[i] += dx
        vy[i] += dy
        vx[j] -= dx
        vy[j] -= dy
      }
    }
    for (const [a, b, k] of E) {
      const dx = x[b] - x[a]
      const dy = y[b] - y[a]
      const d = Math.sqrt(dx * dx + dy * dy) || 1
      const f = (d - LINK_LEN) * SPRING * heat * k
      vx[a] += (dx / d) * f
      vy[a] += (dy / d) * f
      vx[b] -= (dx / d) * f
      vy[b] -= (dy / d) * f
    }
    const damp = DAMP - 0.14 * heat
    for (let i = 0; i < n; i++) {
      vx[i] = (vx[i] - x[i] * GRAVITY * heat) * damp
      vy[i] = (vy[i] - y[i] * GRAVITY * heat) * damp
      const v = Math.hypot(vx[i], vy[i])
      if (v > VMAX) {
        vx[i] *= VMAX / v
        vy[i] *= VMAX / v
      }
      x[i] += vx[i]
      y[i] += vy[i]
    }
    heat = Math.max(0.05, heat * 0.99)
  }
  return bodies.map((_, i) => [x[i], y[i]])
}

export default function AtlasNetwork({ graph, selected, colorOf, label, onPick }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  // всё изменчивое — в ref: анимация крутится в requestAnimationFrame без перерисовок React
  const state = useRef({
    bodies: [] as Body[],
    byId: new Map<string, Body>(),
    adj: new Map<string, Set<string>>(),
    edges: [] as Edge[],
    cam: { x: 0, y: 0, k: 1 },
    target: null as { x: number; y: number; k: number } | null,
    /** камера летит за этим узлом (он сам смещается, пока сеть дышит или остывает) */
    follow: null as string | null,
    hover: null as string | null,
    selected: null as string | null,
    drag: null as { kind: 'pan' | 'node'; id?: string; sx: number; sy: number; cx: number; cy: number; moved: boolean } | null,
    heat: 1,
    /** «встряхнуть»: энергия плавно разгоняется до этого уровня, потом остывает */
    boost: 0,
    /** перелёт к новой раскладке: откуда, куда, когда начался */
    tween: null as { from: [number, number][]; to: [number, number][]; t0: number } | null,
    needFit: true,
    hideMinor: false,
    labelOf: label,
    pick: onPick,
  })
  state.current.labelOf = label
  state.current.pick = onPick

  // граф → тела и рёбра (пересобирается только при смене мира)
  useEffect(() => {
    const s = state.current
    const maxDeg = Math.max(1, ...graph.nodes.map((n) => n.degree))
    const R = 40 * Math.sqrt(graph.nodes.length)
    s.bodies = graph.nodes.map((n) => {
      const a = hash(n.id) * Math.PI * 2
      const d = Math.sqrt(hash(n.id + '~')) * R
      return {
        node: n,
        x: Math.cos(a) * d,
        y: Math.sin(a) * d,
        vx: 0,
        vy: 0,
        r: 3.5 + 11 * Math.sqrt(n.degree / maxDeg),
        color: colorOf(n),
        phase: hash(n.id + '*') * Math.PI * 2,
        pinned: false,
        minor: false,
      }
    })
    s.byId = new Map(s.bodies.map((b) => [b.node.id, b]))
    // второстепенные — нижние 40% по числу связей
    const degs = graph.nodes.map((n) => n.degree).sort((a, b) => a - b)
    const cut = degs[Math.floor(degs.length * 0.4)] ?? 0
    for (const b of s.bodies) b.minor = b.node.degree < cut
    s.adj = new Map()
    s.edges = []
    for (const e of graph.edges) {
      const a = s.byId.get(e.source)
      const b = s.byId.get(e.target)
      if (!a || !b) continue
      s.edges.push({ a, b, w: e.weight, k: 0 })
      if (!s.adj.has(a.node.id)) s.adj.set(a.node.id, new Set())
      if (!s.adj.has(b.node.id)) s.adj.set(b.node.id, new Set())
      s.adj.get(a.node.id)!.add(b.node.id)
      s.adj.get(b.node.id)!.add(a.node.id)
    }
    // пружина слабее, если у одного из концов много связей: хабы не стягивают всё в одну точку
    for (const e of s.edges) e.k = 3 / Math.min(s.adj.get(e.a.node.id)!.size, s.adj.get(e.b.node.id)!.size)
    s.heat = 1
    s.needFit = true
    s.cam = { x: 0, y: 0, k: 0.5 }
  }, [graph, colorOf])

  // выбранная статья → камера летит к ней
  useEffect(() => {
    const s = state.current
    s.selected = selected
    const b = selected ? s.byId.get(selected) : null
    if (b) {
      s.target = { x: b.x, y: b.y, k: Math.max(s.cam.k, 1.5) }
      s.follow = b.node.id
    }
  }, [selected, graph])

  // цикл: физика + отрисовка
  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const s = state.current
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let w = 0
    let h = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const css = getComputedStyle(canvas)
    const gold = css.getPropertyValue('--gold-3').trim() || '#e3c46e'
    const text = css.getPropertyValue('--text').trim() || '#d9cfb6'
    const bg0 = css.getPropertyValue('--bg-0').trim() || '#0d0e11'

    const resize = () => {
      const r = canvas.getBoundingClientRect()
      w = r.width
      h = r.height
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const step = (t: number) => {
      const bodies = s.bodies
      // «встряхнуть»: точки плавно перелетают на новую раскладку (1,6 с, ease-in-out), физика на это время стоит
      if (s.tween) {
        const tw = s.tween
        if (!tw.t0) tw.t0 = t
        const p = Math.min(1, (t - tw.t0) / 1600)
        const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2
        bodies.forEach((b, i) => {
          b.x = tw.from[i][0] + (tw.to[i][0] - tw.from[i][0]) * e
          b.y = tw.from[i][1] + (tw.to[i][1] - tw.from[i][1]) * e
          b.vx = b.vy = 0
        })
        if (p >= 1) {
          s.tween = null
          s.heat = 0.04
        }
      }
      // физика: пока граф «горячий» — раскладывается; остывая, только дышит
      const heat = s.heat
      if (heat > 0.02 && !s.tween) {
        for (let i = 0; i < bodies.length; i++) {
          const a = bodies[i]
          for (let j = i + 1; j < bodies.length; j++) {
            const b = bodies[j]
            let dx = a.x - b.x
            let dy = a.y - b.y
            let d2 = dx * dx + dy * dy
            if (d2 < 1) {
              dx = Math.random() - 0.5
              dy = Math.random() - 0.5
              d2 = 1
            }
            const f = (REPULSE * heat) / d2
            const d = Math.sqrt(d2)
            dx = (dx / d) * f
            dy = (dy / d) * f
            a.vx += dx
            a.vy += dy
            b.vx -= dx
            b.vy -= dy
          }
        }
        for (const e of s.edges) {
          const dx = e.b.x - e.a.x
          const dy = e.b.y - e.a.y
          const d = Math.sqrt(dx * dx + dy * dy) || 1
          const f = (d - LINK_LEN) * SPRING * heat * e.k
          const fx = (dx / d) * f
          const fy = (dy / d) * f
          e.a.vx += fx
          e.a.vy += fy
          e.b.vx -= fx
          e.b.vy -= fy
        }
        for (const b of bodies) {
          b.vx -= b.x * GRAVITY * heat
          b.vy -= b.y * GRAVITY * heat
        }
        s.heat *= 0.994
      }
      // «встряхнуть»: энергию разгоняем снаружи блока физики — остывшая сеть (heat ≤ 0.02) иначе не проснётся
      if (s.boost > 0) {
        s.heat += (s.boost - s.heat) * 0.03 + 0.002
        if (s.heat > s.boost * 0.92) s.boost = 0
      }
      // раскладка улеглась — показываем сеть целиком (если статья не выбрана — иначе летим к ней)
      // пока раскладка раскрывается — камера следит, чтобы сеть заполняла рамку; остыла — летим к выбранной
      if (s.needFit && w > 0) {
        const f = fitBox()
        // статья выбрана — камера уже летит за ней, под всю сеть не подгоняем (иначе две цели тянут в разные стороны)
        if (!s.follow) {
          s.cam.x += (f.x - s.cam.x) * 0.12
          s.cam.y += (f.y - s.cam.y) * 0.12
          s.cam.k += (f.k - s.cam.k) * 0.12
        }
        if (s.heat < 0.3) {
          s.needFit = false
          const sel = s.selected ? s.byId.get(s.selected) : null
          if (sel) {
            s.target = { x: sel.x, y: sel.y, k: Math.max(1.4, f.k) }
            s.follow = sel.node.id
          }
        }
      }
      const time = t / 1000
      for (const b of bodies) {
        if (b.pinned || s.tween) {
          b.vx = b.vy = 0
          continue
        }
        if (!still) {
          // дыхание: медленный дрейф по кругу, у каждого узла своя фаза
          b.vx += Math.cos(time * 0.09 + b.phase) * 0.005
          b.vy += Math.sin(time * 0.075 + b.phase * 1.3) * 0.005
        }
        // горячая сеть — больше трения: точки не проскакивают равновесие и не мечутся
        const damp = DAMP - 0.14 * Math.min(1, s.heat)
        b.vx *= damp
        b.vy *= damp
        const v = Math.hypot(b.vx, b.vy)
        if (v > VMAX) {
          b.vx *= VMAX / v
          b.vy *= VMAX / v
        }
        b.x += b.vx
        b.y += b.vy
      }

      // камера: плавно к цели
      if (s.target) {
        const fb = s.follow ? s.byId.get(s.follow) : null
        if (fb) {
          s.target.x = fb.x
          s.target.y = fb.y
        }
        const c = s.cam
        // за движущимся узлом — быстрее, иначе камера отстаёт, пока сеть раскладывается
        const ease = fb ? 0.14 : 0.08
        c.x += (s.target.x - c.x) * ease
        c.y += (s.target.y - c.y) * ease
        c.k += (s.target.k - c.k) * 0.08
        if (Math.abs(s.target.x - c.x) < 0.5 && Math.abs(s.target.y - c.y) < 0.5 && Math.abs(s.target.k - c.k) < 0.005) s.target = null
      }
      draw()
      raf = requestAnimationFrame(step)
    }

    const fitBox = () => {
      return frame(s.bodies, w, h)
    }

    const widths = new Map<string, number>() // ширина подписей: measureText на каждом кадре дорог

    const toScreen = (x: number, y: number) => ({ x: (x - s.cam.x) * s.cam.k + w / 2, y: (y - s.cam.y) * s.cam.k + h / 2 })

    const draw = () => {
      const { cam } = s
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const focus = s.hover ?? s.selected
      const near = focus ? s.adj.get(focus) ?? new Set<string>() : null
      const isLit = (id: string) => !near || id === focus || near.has(id)
      // скрытые второстепенные всё равно видны, если связаны с выбранной / наведённой статьёй
      const shown = (b: Body) => !s.hideMinor || !b.minor || b.node.id === focus || b.node.id === s.selected || Boolean(near?.has(b.node.id))

      ctx.save()
      ctx.translate(w / 2, h / 2)
      ctx.scale(cam.k, cam.k)
      ctx.translate(-cam.x, -cam.y)

      // рёбра — двумя проходами (обычные и подсвеченные), а не по одному: на Фаэруне их полторы тысячи
      ctx.lineCap = 'round'
      const hot: Edge[] = []
      ctx.beginPath()
      for (const e of s.edges) {
        if (!shown(e.a) || !shown(e.b)) continue
        if (focus && (e.a.node.id === focus || e.b.node.id === focus)) {
          hot.push(e)
          continue
        }
        ctx.moveTo(e.a.x, e.a.y)
        ctx.lineTo(e.b.x, e.b.y)
      }
      ctx.globalAlpha = near ? 0.04 : 0.16
      ctx.strokeStyle = '#a8afba'
      ctx.lineWidth = 0.7 / Math.sqrt(cam.k)
      ctx.stroke()
      if (hot.length) {
        ctx.beginPath()
        for (const e of hot) {
          ctx.moveTo(e.a.x, e.a.y)
          ctx.lineTo(e.b.x, e.b.y)
        }
        ctx.globalAlpha = 0.9
        ctx.strokeStyle = gold
        ctx.lineWidth = 1.6 / Math.sqrt(cam.k)
        ctx.stroke()
      }

      // узлы — пачками по цвету и яркости; выбранный / наведённый — отдельно, со свечением
      const packs = new Map<string, Body[]>()
      let focusBody: Body | null = null
      for (const b of s.bodies) {
        if (!shown(b)) continue
        if (b.node.id === focus) {
          focusBody = b
          continue
        }
        const key = `${b.color}|${isLit(b.node.id) ? 1 : 0}`
        const list = packs.get(key)
        if (list) list.push(b)
        else packs.set(key, [b])
      }
      for (const [key, list] of packs) {
        const [color, lit] = key.split('|')
        ctx.globalAlpha = lit === '1' ? 1 : 0.18
        ctx.fillStyle = color
        ctx.beginPath()
        for (const b of list) {
          ctx.moveTo(b.x + b.r, b.y)
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
        }
        ctx.fill()
      }
      if (focusBody) {
        ctx.globalAlpha = 1
        ctx.shadowColor = gold
        ctx.shadowBlur = 24
        ctx.fillStyle = focusBody.color
        ctx.beginPath()
        ctx.arc(focusBody.x, focusBody.y, focusBody.r, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
      }
      const sel = s.selected ? s.byId.get(s.selected) : null
      if (sel && shown(sel)) {
        ctx.globalAlpha = 1
        ctx.strokeStyle = gold
        ctx.lineWidth = 2.5 / cam.k
        ctx.beginPath()
        ctx.arc(sel.x, sel.y, sel.r + 5 / cam.k + 2, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()

      // подписи — в экранных координатах (не масштабируются): крупным узлам, соседям выбранного и при приближении
      ctx.globalAlpha = 1
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.lineJoin = 'round'
      // жадная раскладка: сначала выбранная/наведённая, потом крупные; подпись, которая наехала бы на уже
      // поставленную, пропускаем (появится при приближении или наведении)
      const cands = s.bodies
        .filter((b) => shown(b))
        .filter((b) => b.node.id === focus || (near ? near.has(b.node.id) : b.r * cam.k > 7 || cam.k > 1.6))
        .sort((a, b) => Number(b.node.id === focus) - Number(a.node.id === focus) || b.r - a.r)
      const boxes: [number, number, number, number][] = []
      for (const b of cands) {
        const isFocus = b.node.id === focus
        const p = toScreen(b.x, b.y)
        if (p.x < -100 || p.x > w + 100 || p.y < -40 || p.y > h + 40) continue
        const size = isFocus ? 15 : 12
        ctx.font = `${isFocus ? 700 : 500} ${size}px Inter, sans-serif`
        const name = s.labelOf(b.node)
        const wkey = `${size}|${name}`
        let tw = widths.get(wkey)
        if (tw === undefined) {
          tw = ctx.measureText(name).width
          widths.set(wkey, tw)
        }
        const y = p.y + b.r * cam.k + 4
        const box: [number, number, number, number] = [p.x - tw / 2 - 3, y - 1, p.x + tw / 2 + 3, y + size + 2]
        if (!isFocus && boxes.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) continue
        boxes.push(box)
        ctx.strokeStyle = bg0
        ctx.lineWidth = 4
        ctx.globalAlpha = near && !isLit(b.node.id) ? 0.3 : 1
        ctx.strokeText(name, p.x, y)
        ctx.fillStyle = isFocus ? gold : text
        ctx.fillText(name, p.x, y)
      }
      ctx.globalAlpha = 1
    }

    // мышь: какой узел под курсором
    const at = (ev: { clientX: number; clientY: number }) => {
      const r = canvas.getBoundingClientRect()
      const mx = (ev.clientX - r.left - w / 2) / s.cam.k + s.cam.x
      const my = (ev.clientY - r.top - h / 2) / s.cam.k + s.cam.y
      let best: Body | null = null
      let bestD = Infinity
      for (const b of s.bodies) {
        if (s.hideMinor && b.minor && !(s.selected && s.adj.get(s.selected)?.has(b.node.id)) && b.node.id !== s.selected) continue
        const d = Math.hypot(b.x - mx, b.y - my)
        const hit = b.r + 6 / s.cam.k
        if (d < hit && d < bestD) {
          best = b
          bestD = d
        }
      }
      return { body: best, mx, my }
    }

    const onDown = (ev: PointerEvent) => {
      const { body } = at(ev)
      canvas.setPointerCapture(ev.pointerId)
      s.target = null
      s.follow = null
      s.drag = body
        ? { kind: 'node', id: body.node.id, sx: ev.clientX, sy: ev.clientY, cx: body.x, cy: body.y, moved: false }
        : { kind: 'pan', sx: ev.clientX, sy: ev.clientY, cx: s.cam.x, cy: s.cam.y, moved: false }
      if (body) body.pinned = true
    }
    const onMove = (ev: PointerEvent) => {
      const d = s.drag
      if (d) {
        const dx = (ev.clientX - d.sx) / s.cam.k
        const dy = (ev.clientY - d.sy) / s.cam.k
        if (Math.abs(dx) + Math.abs(dy) > 3 / s.cam.k) d.moved = true
        if (d.kind === 'pan') {
          s.cam.x = d.cx - dx
          s.cam.y = d.cy - dy
        } else {
          const b = s.byId.get(d.id!)!
          // клик с дрожанием мыши — не перетаскивание: сеть не трогаем
          if (d.moved) {
            b.x = d.cx + dx
            b.y = d.cy + dy
            s.heat = Math.max(s.heat, 0.12) // соседи мягко подтягиваются за узлом
          }
        }
        canvas.style.cursor = 'grabbing'
        return
      }
      const { body } = at(ev)
      s.hover = body?.node.id ?? null
      canvas.style.cursor = body ? 'pointer' : 'grab'
    }
    const onUp = (ev: PointerEvent) => {
      const d = s.drag
      s.drag = null
      canvas.style.cursor = 'grab'
      if (!d) return
      if (d.kind === 'node') {
        const b = s.byId.get(d.id!)
        if (b) b.pinned = false
        if (!d.moved) s.pick(d.id!)
      }
      void ev
    }
    const onLeave = () => {
      if (!s.drag) s.hover = null
    }
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault()
      s.target = null
      s.follow = null
      const r = canvas.getBoundingClientRect()
      const px = ev.clientX - r.left - w / 2
      const py = ev.clientY - r.top - h / 2
      const k0 = s.cam.k
      const k1 = Math.min(5, Math.max(0.15, k0 * Math.exp(-ev.deltaY * 0.0015)))
      // точка под курсором остаётся под курсором
      s.cam.x += px / k0 - px / k1
      s.cam.y += py / k0 - py / k1
      s.cam.k = k1
    }

    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)
    canvas.addEventListener('pointerleave', onLeave)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    raf = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('wheel', onWheel)
    }
  }, [])

  const fit = () => {
    const s = state.current
    if (!s.bodies.length) return
    const r = canvasRef.current!.getBoundingClientRect()
    s.follow = null
    s.target = frame(s.bodies, r.width, r.height)
  }
  const [hideMinor, setHideMinor] = useState(() => {
    try {
      return localStorage.getItem('atlas-net-hide-minor') === '1'
    } catch {
      return false
    }
  })
  useEffect(() => {
    state.current.hideMinor = hideMinor
    try {
      localStorage.setItem('atlas-net-hide-minor', hideMinor ? '1' : '0')
    } catch {
      /* приватный режим — просто не запоминаем */
    }
  }, [hideMinor])

  const shake = () => {
    const s = state.current
    if (!s.bodies.length || s.tween) return
    const to = relayout(s.bodies, s.edges)
    s.tween = { from: s.bodies.map((b) => [b.x, b.y]), to, t0: 0 }
    s.boost = 0
    s.heat = 0
    // камера: за выбранной статьёй (её новое место) или на всю новую сеть
    const r = canvasRef.current!.getBoundingClientRect()
    const sel = s.follow ? s.bodies.findIndex((b) => b.node.id === s.follow) : -1
    if (sel >= 0) s.target = { x: to[sel][0], y: to[sel][1], k: s.cam.k }
    else s.target = frame(to.map(([x, y]) => ({ x, y }) as Body), r.width, r.height)
  }

  return (
    <div className="atlas-net" data-tour="graph-net">
      <canvas ref={canvasRef} className="atlas-net-canvas" aria-label="Сеть связей между статьями" />
      <div className="atlas-net-tools">
        <button
          type="button"
          className={`atlas-btn is-ghost${hideMinor ? ' is-on' : ''}`}
          onClick={() => setHideMinor((v) => !v)}
          title="Скрыть статьи с малым числом связей (связанные с выбранной остаются видны)"
        >
          {hideMinor ? 'Показать мелкие' : 'Скрыть мелкие'}
        </button>
        <button type="button" className="atlas-btn is-ghost" onClick={fit} title="Показать всю сеть">
          Вся сеть
        </button>
        <button type="button" className="atlas-btn is-ghost" onClick={shake} title="Встряхнуть — пересобрать раскладку">
          Встряхнуть
        </button>
      </div>
      <p className="atlas-net-hint">колесо — зум · тянуть фон — двигать · тянуть точку — переставить · клик — открыть связи</p>
    </div>
  )
}
