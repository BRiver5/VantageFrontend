/**
 * Досягаемая область хода одним контуром: стороны клеток, за которыми область кончается, собираются
 * в замкнутые линии, углы скругляются. Квадратная сетка; на шестиугольниках — заливка клеток.
 */
import { isHex, traceCell } from '../hex'
import type { MapGrid } from '../types'
import type { View } from './types'

type V = [number, number]

/** Контуры множества клеток «col,row»: замкнутые ломаные по углам клеток, без лишних точек на прямых. */
export function outlineOf(cells: Iterable<string>): V[][] {
  const set = new Set(cells)
  // сторона идёт так, что область справа; из одной вершины могут выходить две (клетки касаются углом)
  const from = new Map<string, V[]>()
  const edge = (a: V, b: V) => {
    const k = a.join(',')
    const l = from.get(k)
    if (l) l.push(b)
    else from.set(k, [b])
  }
  for (const key of set) {
    const [c, r] = key.split(',').map(Number)
    if (!set.has(`${c},${r - 1}`)) edge([c, r], [c + 1, r])
    if (!set.has(`${c + 1},${r}`)) edge([c + 1, r], [c + 1, r + 1])
    if (!set.has(`${c},${r + 1}`)) edge([c + 1, r + 1], [c, r + 1])
    if (!set.has(`${c - 1},${r}`)) edge([c, r + 1], [c, r])
  }
  const loops: V[][] = []
  while (from.size) {
    const start = from.keys().next().value as string
    let at = start
    let dir: V = [0, 0]
    const loop: V[] = []
    do {
      const p = at.split(',').map(Number) as V
      const outs = from.get(at)!
      // на перекрёстке поворачиваем направо: касающиеся углом клетки — отдельные контуры
      const i = Math.max(
        0,
        outs.findIndex((q) => q[0] - p[0] === -dir[1] && q[1] - p[1] === dir[0]),
      )
      const [next] = outs.splice(i, 1)
      if (!outs.length) from.delete(at)
      const d: V = [next[0] - p[0], next[1] - p[1]]
      if (d[0] !== dir[0] || d[1] !== dir[1]) loop.push(p)
      dir = d
      at = next.join(',')
    } while (at !== start)
    loops.push(loop)
  }
  return loops
}

/** скруглённый контур в пикселях карты */
function trace(path: Path2D, loop: V[], g: MapGrid) {
  const s = g.cell_px
  const px = (v: V) => [v[0] * s + g.offset_x, v[1] * s + g.offset_y] as V
  const n = loop.length
  for (let i = 0; i < n; i++) {
    const [ax, ay] = px(loop[(i + n - 1) % n])
    const [bx, by] = px(loop[i])
    const [cx, cy] = px(loop[(i + 1) % n])
    const la = Math.hypot(ax - bx, ay - by)
    const lc = Math.hypot(cx - bx, cy - by)
    const r = Math.min(s * 0.5, la / 2, lc / 2)
    const p0: V = [bx + ((ax - bx) / la) * r, by + ((ay - by) / la) * r]
    const p1: V = [bx + ((cx - bx) / lc) * r, by + ((cy - by) / lc) * r]
    if (i) path.lineTo(...p0)
    else path.moveTo(...p0)
    path.quadraticCurveTo(bx, by, ...p1)
  }
  path.closePath()
}

const cache = new WeakMap<Map<string, number>, Path2D>()

/** область, куда хватит движения */
export function drawReachArea(ctx: CanvasRenderingContext2D, g: MapGrid, reach: Map<string, number>, v: View) {
  let path = cache.get(reach)
  if (!path) {
    path = new Path2D()
    if (isHex(g)) for (const key of reach.keys()) traceCell(path, g, ...(key.split(',').map(Number) as V), 0)
    else for (const loop of outlineOf(reach.keys())) trace(path, loop, g)
    cache.set(reach, path)
  }
  ctx.save()
  ctx.fillStyle = 'rgba(255, 244, 214, 0.07)'
  ctx.fill(path, 'evenodd')
  ctx.lineWidth = 6 / v.k
  ctx.strokeStyle = 'rgba(12, 8, 4, 0.4)'
  ctx.stroke(path)
  ctx.lineWidth = 2 / v.k
  ctx.strokeStyle = 'rgba(255, 240, 205, 0.85)'
  ctx.stroke(path)
  ctx.restore()
}
