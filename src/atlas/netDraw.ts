/**
 * Кадр сети связей атласа (см. AtlasNetwork) на canvas: рёбра двумя проходами, узлы пачками по цвету,
 * выбранный / наведённый — со свечением, подписи жадно без наложений в экранных координатах.
 */
import type { GraphNode } from '../api/atlas'
import type { Body, Edge } from './netPhysics'

/** Часть состояния сети, которую читает отрисовка */
export interface NetView {
  bodies: Body[]
  byId: Map<string, Body>
  adj: Map<string, Set<string>>
  edges: Edge[]
  cam: { x: number; y: number; k: number }
  hover: string | null
  selected: string | null
  hideMinor: boolean
  labelOf: (n: GraphNode) => string
}

/** Контекст, цвета темы и кэш ширины подписей (measureText на каждом кадре дорог) */
export interface NetPaint {
  ctx: CanvasRenderingContext2D
  dpr: number
  gold: string
  text: string
  bg0: string
  widths: Map<string, number>
}

export function drawNet(s: NetView, paint: NetPaint, w: number, h: number) {
  const { ctx, dpr, gold, text, bg0, widths } = paint
  const toScreen = (x: number, y: number) => ({ x: (x - s.cam.x) * s.cam.k + w / 2, y: (y - s.cam.y) * s.cam.k + h / 2 })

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
