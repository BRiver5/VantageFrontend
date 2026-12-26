/**
 * Раскладка хронологии квеста (по Сугияме): сцены по слоям сверху вниз, финалы — нижним рядом.
 * Слой — самый длинный путь от старта (развилки расходятся, сходятся ниже). Ребро через несколько
 * слоёв получает невидимые опоры в промежуточных слоях: сцены раздвигаются, и у ребра свой коридор.
 * Порядок в слое — по барицентру соседей, проходы сверху вниз и обратно.
 */

export interface LayoutEdge {
  from: string
  to: string
}

export interface LayoutNode {
  id: string
  layer: number
  x: number
  y: number
}

export interface Pt {
  x: number
  y: number
}

export interface Layout {
  nodes: Map<string, LayoutNode>
  /** путь каждого ребра (в порядке входа): низ сцены, опоры (верх и низ слоя), верх следующей сцены */
  routes: Pt[][]
  width: number
  height: number
}

export interface LayoutOpts {
  nodeW: number
  nodeH: number
  gapX: number
  gapY: number
  /** не больше стольких сцен в ряду: лишние уходят рядом ниже (узкая схема в колонке) */
  maxRow?: number
  /** ширина коридора для ребра через несколько рядов */
  laneW?: number
  /** рёбра к одной сцене идут общим коридором */
  bundle?: boolean
}

const LANE_W = 26

export function layoutTimeline(start: string, scenes: string[], endings: string[], edges: LayoutEdge[], o: LayoutOpts): Layout {
  const out = new Map<string, string[]>()
  for (const e of edges) out.set(e.from, [...(out.get(e.from) ?? []), e.to])
  const isEnd = new Set(endings)

  // топологический порядок обходом в глубину; обратные рёбра (циклы) не удлиняют путь
  const order: string[] = []
  const state = new Map<string, 1 | 2>()
  const visit = (n: string) => {
    if (state.has(n)) return
    state.set(n, 1)
    for (const m of out.get(n) ?? []) visit(m)
    state.set(n, 2)
    order.push(n)
  }
  visit(start)
  for (const s of scenes) visit(s)
  order.reverse()
  const rank = new Map(order.map((n, i) => [n, i]))
  const layer = new Map<string, number>()
  for (const n of order) {
    if (!layer.has(n)) layer.set(n, 0)
    for (const m of out.get(n) ?? []) {
      if ((rank.get(m) ?? 0) <= (rank.get(n) ?? 0)) continue
      layer.set(m, Math.max(layer.get(m) ?? 0, (layer.get(n) ?? 0) + 1))
    }
  }
  const maxRow = o.maxRow ?? Infinity
  if (o.maxRow) {
    // тесный ряд: сцена встаёт в первый свободный ниже всех, кто к ней ведёт
    const taken: number[] = []
    const least = new Map<string, number>()
    for (const n of order) {
      if (isEnd.has(n)) continue
      let l = least.get(n) ?? 0
      while ((taken[l] ?? 0) >= maxRow) l++
      taken[l] = (taken[l] ?? 0) + 1
      layer.set(n, l)
      for (const m of out.get(n) ?? []) if ((rank.get(m) ?? 0) > (rank.get(n) ?? 0)) least.set(m, Math.max(least.get(m) ?? 0, l + 1))
    }
  }
  const firstEnd = Math.max(0, ...scenes.filter((s) => !isEnd.has(s)).map((s) => layer.get(s) ?? 0)) + 1
  endings.forEach((e, i) => layer.set(e, firstEnd + Math.floor(i / maxRow)))
  const bottom = Math.max(firstEnd, ...endings.map((e) => layer.get(e)!))

  // ряды: сцены и опоры длинных рёбер
  const rows: string[][] = Array.from({ length: bottom + 1 }, () => [])
  for (const id of [...scenes, ...endings]) rows[layer.get(id) ?? 0].push(id)
  const up = new Map<string, string[]>()
  const down = new Map<string, string[]>()
  const link = (a: string, b: string) => {
    down.set(a, [...(down.get(a) ?? []), b])
    up.set(b, [...(up.get(b) ?? []), a])
  }
  const chains: string[][] = edges.map((e, i) => {
    const la = layer.get(e.from) ?? 0
    const lb = layer.get(e.to) ?? 0
    const chain = [e.from]
    for (let l = la + 1; l < lb; l++) {
      const d = `~${o.bundle ? e.to : i}:${l}`
      if (!rows[l].includes(d)) rows[l].push(d)
      chain.push(d)
    }
    chain.push(e.to)
    for (let k = 1; k < chain.length; k++) link(chain[k - 1], chain[k])
    return chain
  })
  const isDummy = (id: string) => id.startsWith('~')
  const widthOf = (id: string) => (isDummy(id) ? (o.laneW ?? LANE_W) : o.nodeW)

  const pos = new Map<string, number>()
  const index = () => rows.forEach((r) => r.forEach((id, i) => pos.set(id, i)))
  index()
  const bary = (id: string, side: Map<string, string[]>) => {
    const ns = side.get(id) ?? []
    return ns.length ? ns.reduce((s, n) => s + (pos.get(n) ?? 0), 0) / ns.length : (pos.get(id) ?? 0)
  }
  for (let pass = 0; pass < 6; pass++) {
    const goingDown = pass % 2 === 0
    const seq = goingDown ? rows.slice(1) : rows.slice(0, -1).reverse()
    for (const r of seq) {
      const keyed = r.map((id, i) => ({ id, k: bary(id, goingDown ? up : down), i }))
      keyed.sort((a, b) => a.k - b.k || a.i - b.i)
      r.splice(0, r.length, ...keyed.map((x) => x.id))
      index()
    }
  }

  const rowW = (r: string[]) => r.reduce((s, id) => s + widthOf(id), 0) + Math.max(0, r.length - 1) * o.gapX
  const width = Math.max(...rows.map(rowW))
  const left = new Map<string, number>()
  rows.forEach((r) => {
    let x = (width - rowW(r)) / 2
    for (const id of r) {
      left.set(id, x)
      x += widthOf(id) + o.gapX
    }
  })
  const yOf = (l: number) => l * (o.nodeH + o.gapY)
  const nodes = new Map<string, LayoutNode>()
  rows.forEach((r, l) => r.filter((id) => !isDummy(id)).forEach((id) => nodes.set(id, { id, layer: l, x: left.get(id) ?? 0, y: yOf(l) })))

  const cx = (id: string) => (left.get(id) ?? 0) + widthOf(id) / 2
  const routes = chains.map((chain) => {
    const pts: Pt[] = [{ x: cx(chain[0]), y: yOf(layer.get(chain[0]) ?? 0) + o.nodeH }]
    for (const d of chain.slice(1, -1)) {
      const l = Number(d.split(':')[1])
      pts.push({ x: cx(d), y: yOf(l) }, { x: cx(d), y: yOf(l) + o.nodeH })
    }
    const last = chain[chain.length - 1]
    pts.push({ x: cx(last), y: yOf(layer.get(last) ?? 0) })
    return pts
  })
  return { nodes, routes, width, height: yOf(bottom) + o.nodeH }
}

/** Все узлы на путях от старта к узлу target — для подсветки пути к финалу */
export function ancestors(target: string, edges: LayoutEdge[]): Set<string> {
  const inc = new Map<string, string[]>()
  for (const e of edges) inc.set(e.to, [...(inc.get(e.to) ?? []), e.from])
  const seen = new Set<string>([target])
  const stack = [target]
  while (stack.length) {
    const n = stack.pop() as string
    for (const m of inc.get(n) ?? []) {
      if (!seen.has(m)) {
        seen.add(m)
        stack.push(m)
      }
    }
  }
  return seen
}
