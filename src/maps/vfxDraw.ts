/**
 * Рисование эффектов карты: случайная точка в фигуре, рампы цвета и прозрачности,
 * точка на пути, спрайты (рисуются кодом, без картинок).
 */
import type { Pt } from './types'

export const rnd = (a: number, b: number) => a + Math.random() * (b - a)

export function pointIn(poly: Pt[]): Pt {
  // случайная точка в многоугольнике: отбор в рамке
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of poly) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  for (let i = 0; i < 12; i++) {
    const q = { x: rnd(minX, maxX), y: rnd(minY, maxY) }
    let ins = false
    for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
      const A = poly[a]
      const B = poly[b]
      if (A.y > q.y !== B.y > q.y && q.x < ((B.x - A.x) * (q.y - A.y)) / (B.y - A.y) + A.x) ins = !ins
    }
    if (ins) return q
  }
  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2 }
}

export function mix(ramp: string[], t: number): string {
  if (ramp.length === 0) return '#ffffff'
  if (ramp.length === 1) return ramp[0]
  const f = Math.min(0.999, Math.max(0, t)) * (ramp.length - 1)
  const i = Math.floor(f)
  const a = hex(ramp[i])
  const b = hex(ramp[i + 1])
  const k = f - i
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)},${Math.round(a[1] + (b[1] - a[1]) * k)},${Math.round(a[2] + (b[2] - a[2]) * k)})`
}
const hexCache = new Map<string, [number, number, number]>()
export function hex(c: string): [number, number, number] {
  let v = hexCache.get(c)
  if (!v) {
    const s = c.replace('#', '')
    const n = parseInt(s.length === 3 ? s.replace(/(.)/g, '$1$1') : s.slice(0, 6), 16) || 0
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    hexCache.set(c, v)
  }
  return v
}
export function alphaAt(ramp: number[], t: number) {
  if (ramp.length === 0) return 1 - t
  if (ramp.length === 1) return ramp[0]
  const f = Math.min(0.999, Math.max(0, t)) * (ramp.length - 1)
  const i = Math.floor(f)
  return ramp[i] + (ramp[i + 1] - ramp[i]) * (f - i)
}

export function along(path: Pt[], f: number): Pt {
  const lens = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y))
  let d = lens.reduce((a, b) => a + b, 0) * f
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const k = lens[i] ? Math.min(1, d / lens[i]) : 0
      return { x: path[i].x + (path[i + 1].x - path[i].x) * k, y: path[i].y + (path[i + 1].y - path[i].y) * k }
    }
    d -= lens[i]
  }
  return path[path.length - 1]
}

/** Спрайты рисуем сами: без картинок, дёшево */
export function drawSprite(ctx: CanvasRenderingContext2D, sprite: string, x: number, y: number, s: number, rot: number) {
  switch (sprite) {
    case 'smoke':
    case 'glow':
    case 'wisp':
    case 'dust': {
      const r = s * (sprite === 'dust' ? 0.6 : 1.4)
      ctx.globalAlpha *= sprite === 'smoke' ? 0.35 : 0.6
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
      return
    }
    case 'ring': {
      ctx.lineWidth = Math.max(1, s * 0.18)
      ctx.beginPath()
      ctx.arc(x, y, s, 0, Math.PI * 2)
      ctx.stroke()
      return
    }
    case 'bolt': {
      ctx.lineWidth = Math.max(1, s * 0.2)
      ctx.beginPath()
      ctx.moveTo(x, y)
      let px = x
      let py = y
      for (let i = 0; i < 3; i++) {
        px += Math.cos(rot) * s + rnd(-s, s) * 0.6
        py += Math.sin(rot) * s + rnd(-s, s) * 0.6
        ctx.lineTo(px, py)
      }
      ctx.stroke()
      return
    }
    case 'shard':
    case 'flake':
    case 'star':
    case 'rune':
    case 'leaf':
    case 'feather':
    case 'note':
    case 'skull': {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rot)
      ctx.beginPath()
      if (sprite === 'shard') {
        ctx.moveTo(0, -s)
        ctx.lineTo(s * 0.35, 0)
        ctx.lineTo(0, s)
        ctx.lineTo(-s * 0.35, 0)
      } else if (sprite === 'flake' || sprite === 'star') {
        const n = sprite === 'flake' ? 6 : 5
        for (let i = 0; i < n * 2; i++) {
          const r = i % 2 ? s * 0.4 : s
          const a = (i / (n * 2)) * Math.PI * 2
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
        }
      } else if (sprite === 'leaf' || sprite === 'feather') {
        ctx.ellipse(0, 0, s, s * 0.35, 0, 0, Math.PI * 2)
      } else {
        ctx.rect(-s * 0.5, -s * 0.5, s, s)
      }
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      return
    }
    case 'droplet':
    case 'bubble': {
      ctx.beginPath()
      ctx.arc(x, y, s * 0.6, 0, Math.PI * 2)
      if (sprite === 'bubble') {
        ctx.lineWidth = Math.max(1, s * 0.15)
        ctx.stroke()
      } else ctx.fill()
      return
    }
    default: {
      // spark, ember и прочее — светящаяся точка
      ctx.beginPath()
      ctx.arc(x, y, Math.max(0.8, s * 0.45), 0, Math.PI * 2)
      ctx.fill()
    }
  }
}
