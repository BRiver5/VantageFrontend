/** Редактор сцены: выбранные сплайны (ось и ширина), опорные точки, касательные, рамки объектов, кисть. */
import type { SceneEditOverlay, View } from './types'

// контуры рельефа: путь собирается раз на набор отрезков
const reliefPaths = new WeakMap<Float32Array, Path2D>()
function reliefPath(segs: Float32Array): Path2D {
  let p = reliefPaths.get(segs)
  if (!p) {
    p = new Path2D()
    for (let i = 0; i + 3 < segs.length; i += 4) {
      p.moveTo(segs[i], segs[i + 1])
      p.lineTo(segs[i + 2], segs[i + 3])
    }
    reliefPaths.set(segs, p)
  }
  return p
}

/** Режим «Рельеф»: белый контур каждого уровня и метка-квадратик с высотой (минус — понижение) */
function drawReliefHints(ctx: CanvasRenderingContext2D, r: NonNullable<SceneEditOverlay['relief']>, px: number) {
  if (r.segs.length) {
    const path = reliefPath(r.segs)
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(20, 14, 8, 0.45)'
    ctx.lineWidth = 4 * px
    ctx.stroke(path)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'
    ctx.lineWidth = 2 * px
    ctx.stroke(path)
  }
  ctx.font = `600 ${12 * px}px system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const l of r.labels) {
    const text = l.h < 0 ? `−${Math.abs(l.h)}` : String(l.h)
    const w = Math.max(22, ctx.measureText(text).width / px + 10) * px
    const h = 20 * px
    ctx.beginPath()
    ctx.roundRect(l.x - w / 2, l.y - h / 2, w, h, 3 * px)
    ctx.fillStyle = 'rgba(28, 22, 14, 0.78)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'
    ctx.lineWidth = 1.5 * px
    ctx.stroke()
    ctx.fillStyle = '#fff'
    ctx.fillText(text, l.x, l.y + 0.5 * px)
  }
}

const ghostImgs = new Map<string, HTMLImageElement>()

/** Призрак ставимого объекта: полупрозрачная картинка с поворотом, пунктирная рамка и угол */
function drawGhost(ctx: CanvasRenderingContext2D, g: NonNullable<SceneEditOverlay['ghost']>, px: number) {
  let img = ghostImgs.get(g.url)
  if (!img) {
    img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = g.url
    ghostImgs.set(g.url, img)
  }
  ctx.save()
  ctx.translate(g.x, g.y)
  ctx.rotate((g.rotation * Math.PI) / 180)
  if (img.complete && img.naturalWidth) {
    ctx.globalAlpha = 0.6
    ctx.drawImage(img, -g.w / 2, -g.h / 2, g.w, g.h)
    ctx.globalAlpha = 1
  }
  ctx.setLineDash([6 * px, 4 * px])
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'
  ctx.lineWidth = 1.5 * px
  ctx.strokeRect(-g.w / 2, -g.h / 2, g.w, g.h)
  ctx.setLineDash([])
  // «верх» объекта — засечка, чтобы поворот читался и у круглых
  ctx.beginPath()
  ctx.moveTo(0, -g.h / 2)
  ctx.lineTo(0, -g.h / 2 - 10 * px)
  ctx.stroke()
  ctx.restore()
  const a = Math.round(((g.rotation % 360) + 360) % 360)
  if (a) {
    const text = `${a}°`
    ctx.font = `600 ${12 * px}px system-ui, sans-serif`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    const x = g.x + Math.max(g.w, g.h) / 2 + 6 * px
    const w = ctx.measureText(text).width + 10 * px
    ctx.fillStyle = 'rgba(28, 22, 14, 0.8)'
    ctx.fillRect(x, g.y - 9 * px, w, 18 * px)
    ctx.fillStyle = '#fff'
    ctx.fillText(text, x + 5 * px, g.y)
  }
}

const rings = new Map<string, HTMLCanvasElement>()

/**
 * Контур по силуэту картинки: силуэт, раздутый на t пикселей экрана, минус сама картинка — остаётся
 * кольцо. Строится под экранный размер (толщина не зависит от масштаба), кэш по url и размеру.
 */
function ringOf(img: HTMLImageElement, W: number, H: number, t: number): HTMLCanvasElement {
  const key = `${img.src}|${W}|${H}|${t}`
  const have = rings.get(key)
  if (have) return have
  const c = document.createElement('canvas')
  c.width = W + 2 * t
  c.height = H + 2 * t
  const g = c.getContext('2d')!
  const n = 16
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    g.drawImage(img, t + Math.cos(a) * t, t + Math.sin(a) * t, W, H)
  }
  g.globalCompositeOperation = 'source-in'
  g.fillStyle = '#fff'
  g.fillRect(0, 0, c.width, c.height)
  g.globalCompositeOperation = 'destination-out'
  g.drawImage(img, t, t, W, H)
  if (rings.size > 24) rings.delete(rings.keys().next().value!)
  rings.set(key, c)
  return c
}

/** картинка наложения из кэша; onReady — когда загрузится (сразу, если уже) — чтобы перерисовать */
export function overlayImage(url: string, onReady?: () => void): HTMLImageElement {
  let img = ghostImgs.get(url)
  if (!img) {
    img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = url
    ghostImgs.set(url, img)
  }
  if (onReady) {
    if (img.complete && img.naturalWidth) onReady()
    else img.addEventListener('load', onReady, { once: true })
  }
  return img
}

function drawOutline(ctx: CanvasRenderingContext2D, o: NonNullable<SceneEditOverlay['outline']>, k: number) {
  const img = overlayImage(o.url)
  ctx.save()
  ctx.translate(o.x, o.y)
  ctx.rotate((o.rotation * Math.PI) / 180)
  if (o.flip) ctx.scale(-1, 1)
  if (img.complete && img.naturalWidth) {
    // экранный размер, не больше 1600 px по стороне
    const f = Math.min(k, 1600 / Math.max(o.w, o.h))
    const W = Math.max(4, Math.round(o.w * f))
    const H = Math.max(4, Math.round(o.h * f))
    const t = 3
    const ring = ringOf(img, W, H, t)
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'
    ctx.shadowBlur = 4
    ctx.drawImage(ring, -o.w / 2 - t / f, -o.h / 2 - t / f, o.w + (2 * t) / f, o.h + (2 * t) / f)
  } else {
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 2 / k
    ctx.strokeRect(-o.w / 2, -o.h / 2, o.w, o.h)
  }
  ctx.restore()
}

export function drawSceneEdit(ctx: CanvasRenderingContext2D, ov: SceneEditOverlay, v: View) {
  ctx.save()
  const px = 1 / v.k
  if (ov.relief) {
    ctx.save()
    drawReliefHints(ctx, ov.relief, px)
    ctx.restore()
  }
  // помещения: косая штриховка внутри и контур (выбранное — голубым)
  for (const a of ov.areas ?? []) {
    if (a.poly.length < 3) continue
    ctx.save()
    ctx.beginPath()
    a.poly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
    ctx.closePath()
    ctx.fillStyle = a.hot ? 'rgba(120, 200, 255, 0.12)' : 'rgba(255, 220, 150, 0.06)'
    ctx.fill()
    ctx.clip()
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (const p of a.poly) {
      x0 = Math.min(x0, p.x)
      y0 = Math.min(y0, p.y)
      x1 = Math.max(x1, p.x)
      y1 = Math.max(y1, p.y)
    }
    ctx.beginPath()
    const step = 14 * px
    for (let s = x0 - (y1 - y0); s < x1; s += step) {
      ctx.moveTo(s, y1)
      ctx.lineTo(s + (y1 - y0), y0)
    }
    ctx.strokeStyle = a.hot ? 'rgba(120, 200, 255, 0.35)' : 'rgba(255, 220, 150, 0.2)'
    ctx.lineWidth = 1 * px
    ctx.stroke()
    ctx.restore()
    ctx.beginPath()
    a.poly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
    ctx.closePath()
    ctx.strokeStyle = a.hot ? '#78c8ff' : 'rgba(255, 220, 150, 0.75)'
    ctx.lineWidth = 2 * px
    ctx.setLineDash(a.hot ? [] : [8 * px, 5 * px])
    ctx.stroke()
    ctx.setLineDash([])
  }
  for (const l of ov.lines) {
    if (l.poly.length < 2) continue
    ctx.beginPath()
    l.poly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
    if (l.closed) ctx.closePath()
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.strokeStyle = l.hot ? 'rgba(120, 200, 255, 0.28)' : 'rgba(255, 242, 196, 0.16)'
    ctx.lineWidth = Math.max(2 * px, l.width)
    ctx.stroke()
    ctx.strokeStyle = l.hot ? '#78c8ff' : '#fff2c4'
    ctx.lineWidth = 2 * px
    ctx.setLineDash(l.hot ? [] : [6 * px, 4 * px])
    ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.strokeStyle = 'rgba(255, 180, 90, 0.9)'
  ctx.lineWidth = 1.5 * px
  for (const h of ov.handles) {
    ctx.beginPath()
    ctx.moveTo(h.from.x, h.from.y)
    ctx.lineTo(h.to.x, h.to.y)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(h.to.x, h.to.y, 4 * px, 0, Math.PI * 2)
    ctx.fillStyle = '#ffb45a'
    ctx.fill()
  }
  for (const pt of ov.points) {
    ctx.beginPath()
    ctx.rect(pt.p.x - 5 * px, pt.p.y - 5 * px, 10 * px, 10 * px)
    ctx.fillStyle = pt.hot ? '#78c8ff' : '#fff'
    ctx.fill()
    ctx.strokeStyle = '#1b1612'
    ctx.lineWidth = 1.5 * px
    ctx.stroke()
  }
  ctx.strokeStyle = '#78c8ff'
  ctx.lineWidth = 2 * px
  ctx.setLineDash([6 * px, 4 * px])
  for (const f of ov.frames) {
    ctx.save()
    ctx.translate(f.x, f.y)
    ctx.rotate((f.rotation * Math.PI) / 180)
    ctx.strokeRect(-f.w / 2, -f.h / 2, f.w, f.h)
    ctx.restore()
  }
  ctx.setLineDash([])
  // ручка поворота: стебель от верхнего края и кружок
  for (const f of ov.frames) {
    if (!f.rotate) continue
    const { handle: h, base: b } = f.rotate
    ctx.beginPath()
    ctx.moveTo(b.x, b.y)
    ctx.lineTo(h.x, h.y)
    ctx.strokeStyle = '#78c8ff'
    ctx.lineWidth = 1.5 * px
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(h.x, h.y, 6 * px, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()
    ctx.strokeStyle = '#1b1612'
    ctx.stroke()
  }
  // ручки размера: белые квадратики по углам рамки
  for (const f of ov.frames) {
    if (!f.corners) continue
    const s = 4.5 * px
    ctx.save()
    for (const c of f.corners) {
      ctx.save()
      ctx.translate(c.x, c.y)
      ctx.rotate((f.rotation * Math.PI) / 180)
      ctx.fillStyle = '#fff'
      ctx.fillRect(-s, -s, s * 2, s * 2)
      ctx.strokeStyle = '#1b1612'
      ctx.lineWidth = 1.5 * px
      ctx.strokeRect(-s, -s, s * 2, s * 2)
      ctx.restore()
    }
    ctx.restore()
  }
  // вырезанные куски стен: пунктир по оси и зелёный плюс посередине
  for (const c of ov.cuts ?? []) {
    ctx.strokeStyle = 'rgba(160, 235, 150, 0.85)'
    ctx.lineWidth = 2 * px
    ctx.setLineDash([7 * px, 5 * px])
    for (const poly of c.polys) {
      ctx.beginPath()
      poly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
      ctx.stroke()
    }
    ctx.setLineDash([])
    const r = (c.hot ? 10 : 8.5) * px
    ctx.beginPath()
    ctx.arc(c.plus.x, c.plus.y, r, 0, Math.PI * 2)
    ctx.fillStyle = c.hot ? '#5fd35a' : '#3fae3d'
    ctx.fill()
    ctx.strokeStyle = '#10240f'
    ctx.lineWidth = 1.5 * px
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(c.plus.x - r * 0.5, c.plus.y)
    ctx.lineTo(c.plus.x + r * 0.5, c.plus.y)
    ctx.moveTo(c.plus.x, c.plus.y - r * 0.5)
    ctx.lineTo(c.plus.x, c.plus.y + r * 0.5)
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 2 * px
    ctx.stroke()
  }
  // кусок под курсором: красная подсветка во всю толщину
  if (ov.danger) {
    for (const poly of ov.danger.polys) {
      ctx.beginPath()
      poly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
      ctx.lineCap = 'butt'
      ctx.lineJoin = 'miter'
      ctx.strokeStyle = 'rgba(230, 60, 50, 0.45)'
      ctx.lineWidth = Math.max(4 * px, ov.danger.width + 4 * px)
      ctx.stroke()
      ctx.strokeStyle = '#ff5a4a'
      ctx.lineWidth = 2 * px
      ctx.stroke()
    }
  }
  // точки пересечения: ромбики
  for (const q of ov.crossings ?? []) {
    const r = 5 * px
    ctx.beginPath()
    ctx.moveTo(q.x, q.y - r)
    ctx.lineTo(q.x + r, q.y)
    ctx.lineTo(q.x, q.y + r)
    ctx.lineTo(q.x - r, q.y)
    ctx.closePath()
    ctx.fillStyle = '#f5d06a'
    ctx.fill()
    ctx.strokeStyle = '#2a1d10'
    ctx.lineWidth = 1.5 * px
    ctx.stroke()
  }
  if (ov.ghost) drawGhost(ctx, ov.ghost, px)
  if (ov.outline) drawOutline(ctx, ov.outline, v.k)
  if (ov.room && ov.room.poly.length > 2) {
    // помещение под пресетом «помещение»: белый контур с тёмной каймой; ждёт решения — с лёгкой заливкой
    const r = ov.room
    ctx.save()
    ctx.beginPath()
    r.poly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
    ctx.closePath()
    if (r.pending) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)'
      ctx.fill()
    }
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)'
    ctx.lineWidth = 5 * px
    ctx.stroke()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2.2 * px
    ctx.setLineDash(r.pending ? [10 * px, 6 * px] : [])
    ctx.stroke()
    ctx.restore()
  }
  if (ov.cursor) {
    ctx.beginPath()
    ctx.arc(ov.cursor.p.x, ov.cursor.p.y, ov.cursor.r, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
    ctx.lineWidth = 2 * px
    ctx.stroke()
  }
  ctx.restore()
}
