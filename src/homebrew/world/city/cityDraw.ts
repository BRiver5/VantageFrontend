/** Отрисовка плана города на холсте. Облик (цвет крыш, стен, полей) — по культуре города. */
import type { CityPlace, CityPlaceKind } from '../../../api/worldCities'
import type { HomebrewMapLabel } from '../../../api'
import { drawLabel } from '../map/vectors'
import { CITY_SIZE, inside, type CityPlan, type Pt, type Ward } from './cityGen'

export interface CityLook {
  land: string
  field: string
  field2: string
  roof: string
  roofBig: string
  edge: string
  wall: string
  water: string
  street: string
  park: string
}

const BASE: CityLook = {
  land: '#e9dfc6',
  field: '#d9d0a8',
  field2: '#cfc497',
  roof: '#b0846a',
  roofBig: '#8f5f4a',
  edge: '#3b2a20',
  wall: '#4a3a30',
  water: '#9ab8c4',
  street: '#f4eedd',
  park: '#b9c79a',
}

const LOOKS: Record<string, Partial<CityLook>> = {
  'settlements-nordic': { roof: '#7a6a58', roofBig: '#5b4c3e', land: '#e2ddd0', field: '#ccd0b3' },
  'settlements-slavic': { roof: '#9b7d5a', roofBig: '#6f8a5a' },
  'settlements-mediterranean': { roof: '#c8744f', roofBig: '#d9c9a8', land: '#efe4c8' },
  'settlements-antique': { roof: '#c27a52', roofBig: '#e6dfd0', land: '#efe6cc', park: '#b4c493' },
  'settlements-eastern': { roof: '#d8c49a', roofBig: '#4f8aa0', land: '#efe2bf', field: '#dccf9a', street: '#f6edd2' },
  'settlements-far-east': { roof: '#6d6f73', roofBig: '#a8433a', park: '#a9c08f' },
  'settlements-elf': { roof: '#8fa58a', roofBig: '#c9d6c0', park: '#9fbd85', land: '#e4e6cf' },
  'settlements-elf-markov': { roof: '#8fa58a', roofBig: '#c9d6c0', park: '#9fbd85', land: '#e4e6cf' },
  'settlements-dwarf': { roof: '#8a8784', roofBig: '#6b6866', wall: '#3a3836', land: '#e0dbd2' },
  'settlements-orc': { roof: '#7d6248', roofBig: '#5a3d2c', land: '#ddd2b6', wall: '#3b2b20' },
  'settlements-steppe': { roof: '#e6dcc4', roofBig: '#b36b4a', land: '#e8ddb8', field: '#ddd3a6' },
  'settlements-celtic': { roof: '#a58f68', roofBig: '#6e7f5e', field: '#cdd09f' },
}

export const lookOf = (culture: string | null | undefined): CityLook => ({ ...BASE, ...(LOOKS[culture ?? ''] ?? {}) })

export const PLACE_LOOK: Record<CityPlaceKind, { label: string; color: string; glyph: string }> = {
  tavern: { label: 'Таверна', color: '#b5562b', glyph: '🍺' },
  shop: { label: 'Лавка', color: '#2f7a5a', glyph: '⚖' },
  temple: { label: 'Храм', color: '#7a5fb0', glyph: '✦' },
  library: { label: 'Библиотека', color: '#5a6f8a', glyph: '📚' },
  guild: { label: 'Гильдия', color: '#2d5f9a', glyph: '⚒' },
  gang: { label: 'Банда', color: '#3a3a3a', glyph: '🗡' },
  npc: { label: 'Житель', color: '#9a6a2d', glyph: '☺' },
  hook: { label: 'Зацепка', color: '#b0302f', glyph: '!' },
  board: { label: 'Доска объявлений', color: '#8a5a1e', glyph: '📜' },
  home: { label: 'Дом', color: '#6b5a4a', glyph: '⌂' },
  other: { label: 'Место', color: '#555', glyph: '•' },
}

/** Цвет мазка кистью кварталов, пока план перестраивается */
const WARD_TINT: Record<string, string> = {
  market: 'rgba(230,190,90,.6)',
  temple: 'rgba(150,120,200,.55)',
  castle: 'rgba(90,85,95,.6)',
  merchant: 'rgba(70,130,190,.5)',
  craft: 'rgba(200,120,60,.55)',
  residential: 'rgba(200,150,120,.55)',
  slum: 'rgba(110,85,65,.6)',
  park: 'rgba(90,160,80,.55)',
  harbour: 'rgba(60,140,160,.55)',
  fishing: 'rgba(110,180,190,.55)',
  suburb: 'rgba(200,185,140,.6)',
  farm: 'rgba(215,205,120,.6)',
  wild: 'rgba(130,150,100,.6)',
}

function poly(ctx: CanvasRenderingContext2D, p: Pt[]) {
  ctx.beginPath()
  p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
}

function line(ctx: CanvasRenderingContext2D, p: Pt[]) {
  ctx.beginPath()
  p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
}

export interface CityDrawOpts {
  look: CityLook
  /** выбранный квартал или дом */
  ward?: string | null
  building?: string | null
  place?: string | null
  /** редактор: снесённые дома видны пунктиром */
  ghosts?: boolean
  /** имена кварталов; по умолчанию видны */
  names?: boolean
  labels?: HomebrewMapLabel[]
  label?: string | null
  /** подпись правят прямо на плане: её рисует поле ввода */
  hideLabel?: string | null
  /** мазок, под который план ещё не построен: кварталы — вид или null («как было»), дома — под снос или возврат */
  paint?: { wards?: ReadonlyMap<string, string | null>; houses?: ReadonlySet<string>; restore?: boolean }
  places?: CityPlace[]
  /** масштаб вида: подписи и значки не растут при приближении */
  zoom?: number
}

/** Рисует план в системе координат плана (0…CITY_SIZE); преобразование вида задаёт вызывающий */
export function drawCity(ctx: CanvasRenderingContext2D, plan: CityPlan, o: CityDrawOpts) {
  const L = o.look
  ctx.save()
  // вода и дороги уходят за край плана — обрезать по нему
  ctx.beginPath()
  ctx.rect(0, 0, CITY_SIZE, CITY_SIZE)
  ctx.clip()
  ctx.fillStyle = L.land
  ctx.fillRect(0, 0, CITY_SIZE, CITY_SIZE)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  // поля и сады
  for (const w of plan.wards) {
    if (w.kind === 'farm' && w.fields) {
      w.fields.forEach((f, i) => {
        poly(ctx, f)
        ctx.fillStyle = i % 2 ? L.field : L.field2
        ctx.fill()
        ctx.strokeStyle = 'rgba(80,60,30,0.25)'
        ctx.lineWidth = 0.8
        ctx.stroke()
      })
    } else if (w.kind === 'park') {
      poly(ctx, w.poly)
      ctx.fillStyle = L.park
      ctx.fill()
      trees(ctx, w)
    } else if (w.kind === 'wild') {
      trees(ctx, w, 0.25)
    } else if (w.kind === 'market') {
      poly(ctx, w.poly)
      ctx.fillStyle = L.street
      ctx.fill()
    }
  }

  // вода
  if (plan.water) {
    poly(ctx, plan.water)
    ctx.fillStyle = L.water
    ctx.fill()
    ctx.strokeStyle = 'rgba(40,70,90,0.5)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  if (plan.river) {
    line(ctx, plan.river)
    ctx.strokeStyle = L.water
    ctx.lineWidth = 22
    ctx.stroke()
  }

  // улицы и дороги
  for (const st of plan.streets) {
    line(ctx, st)
    ctx.strokeStyle = 'rgba(90,70,50,0.35)'
    ctx.lineWidth = 9
    ctx.stroke()
    ctx.strokeStyle = L.street
    ctx.lineWidth = 7
    ctx.stroke()
  }
  for (const b of plan.bridges) {
    const n: Pt = [-b.dir[1], b.dir[0]]
    const h = 16
    const wd = 5
    poly(ctx, [
      [b.at[0] - b.dir[0] * h + n[0] * wd, b.at[1] - b.dir[1] * h + n[1] * wd],
      [b.at[0] + b.dir[0] * h + n[0] * wd, b.at[1] + b.dir[1] * h + n[1] * wd],
      [b.at[0] + b.dir[0] * h - n[0] * wd, b.at[1] + b.dir[1] * h - n[1] * wd],
      [b.at[0] - b.dir[0] * h - n[0] * wd, b.at[1] - b.dir[1] * h - n[1] * wd],
    ])
    ctx.fillStyle = L.street
    ctx.fill()
    ctx.strokeStyle = L.edge
    ctx.lineWidth = 1.2
    ctx.stroke()
  }

  // дома
  for (const w of plan.wards) {
    for (const b of w.buildings) {
      if (b.removed) continue
      poly(ctx, b.poly)
      ctx.fillStyle = b.big ? L.roofBig : L.roof
      ctx.fill()
      ctx.strokeStyle = L.edge
      ctx.lineWidth = b.big ? 1.4 : 0.8
      ctx.stroke()
    }
  }

  // стена, башни, ворота
  for (const wl of plan.walls) {
    line(ctx, wl)
    ctx.strokeStyle = L.wall
    ctx.lineWidth = 6
    ctx.stroke()
  }
  for (const [x, y] of plan.towers) {
    if (plan.gates.some((g) => Math.hypot(g[0] - x, g[1] - y) < 1)) continue
    ctx.beginPath()
    ctx.arc(x, y, 5, 0, Math.PI * 2)
    ctx.fillStyle = L.wall
    ctx.fill()
  }
  for (const [x, y] of plan.gates) {
    ctx.beginPath()
    ctx.arc(x, y, 7.5, 0, Math.PI * 2)
    ctx.fillStyle = L.street
    ctx.fill()
    ctx.strokeStyle = L.wall
    ctx.lineWidth = 3
    ctx.stroke()
  }

  drawOverlay(ctx, plan, o)
  ctx.restore()
}

/** Поверх плана: выделенный квартал или дом, имена кварталов, места. Координаты — плана (0…plan.size) */
export function drawOverlay(ctx: CanvasRenderingContext2D, plan: CityPlan, o: Omit<CityDrawOpts, 'look'>) {
  const z = o.zoom ?? 1
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  if (o.ghosts || o.paint?.houses?.size)
    for (const w of plan.wards)
      for (const b of w.buildings) {
        const hit = o.paint?.houses?.has(b.id)
        if (!hit && !(b.removed && o.ghosts)) continue
        poly(ctx, b.poly)
        if (hit) {
          ctx.fillStyle = o.paint!.restore ? 'rgba(120,190,110,.7)' : 'rgba(190,50,35,.7)'
          ctx.fill()
          continue
        }
        ctx.setLineDash([2, 2])
        ctx.strokeStyle = 'rgba(60,40,30,.6)'
        ctx.lineWidth = 0.7
        ctx.stroke()
        ctx.setLineDash([])
      }
  if (o.paint?.wards?.size)
    for (const w of plan.wards) {
      const k = o.paint.wards.get(w.id)
      if (k === undefined) continue
      poly(ctx, w.poly)
      ctx.fillStyle = k === null ? 'rgba(245,238,220,.55)' : (WARD_TINT[k] ?? 'rgba(217,164,0,.5)')
      ctx.fill()
      ctx.strokeStyle = 'rgba(43,32,24,.75)'
      ctx.lineWidth = 1.5 / z
      ctx.stroke()
    }
  // выделение
  const selWard = o.ward ? plan.wards.find((w) => w.id === o.ward) : null
  if (selWard && !o.building) {
    poly(ctx, selWard.poly)
    ctx.fillStyle = 'rgba(255,211,77,0.18)'
    ctx.fill()
    ctx.setLineDash([6 / z, 4 / z])
    ctx.strokeStyle = '#d9a400'
    ctx.lineWidth = 2 / z
    ctx.stroke()
    ctx.setLineDash([])
  }
  if (o.building)
    for (const w of plan.wards)
      for (const b of w.buildings)
        if (b.id === o.building) {
          poly(ctx, b.poly)
          ctx.fillStyle = 'rgba(255,211,77,0.55)'
          ctx.fill()
          ctx.strokeStyle = '#d9a400'
          ctx.lineWidth = 2 / z
          ctx.stroke()
        }

  // имена кварталов
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const w of o.names === false ? [] : plan.wards) {
    if (!w.name) continue
    ctx.font = `italic 600 ${13 / Math.sqrt(z)}px Georgia, serif`
    ctx.lineWidth = 3 / Math.sqrt(z)
    ctx.strokeStyle = 'rgba(245,238,220,0.9)'
    ctx.strokeText(w.name, w.center[0], w.center[1])
    ctx.fillStyle = '#2b2018'
    ctx.fillText(w.name, w.center[0], w.center[1])
  }

  for (const lb of o.labels ?? []) if (lb.id !== o.hideLabel) drawLabel(ctx, lb, 'painted', plan.size, plan.size, lb.id === o.label)
  ctx.letterSpacing = '0px'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // места; подписи, налезающие на уже нарисованные, пропускаем (кроме выбранного места)
  const taken: [number, number, number, number][] = []
  const places = [...(o.places ?? [])].sort((x, y) => (x.id === o.place ? -1 : y.id === o.place ? 1 : 0))
  for (const p of places) {
    const at = placeAt(plan, p)
    if (!at) continue
    const look = PLACE_LOOK[p.kind]
    const r = 9 / Math.sqrt(z)
    ctx.beginPath()
    ctx.arc(at[0], at[1], r, 0, Math.PI * 2)
    ctx.fillStyle = look.color
    ctx.fill()
    ctx.lineWidth = (p.id === o.place ? 3 : 1.5) / Math.sqrt(z)
    ctx.strokeStyle = p.id === o.place ? '#ffd34d' : '#fff'
    ctx.stroke()
    ctx.fillStyle = '#fff'
    ctx.font = `${11 / Math.sqrt(z)}px sans-serif`
    ctx.fillText(look.glyph, at[0], at[1] + 0.5)
    if (p.name) {
      ctx.font = `600 ${11 / Math.sqrt(z)}px Georgia, serif`
      const w = ctx.measureText(p.name).width / 2 + 2 / Math.sqrt(z)
      const y = at[1] + r + 8 / Math.sqrt(z)
      const h = 7 / Math.sqrt(z)
      const box: [number, number, number, number] = [at[0] - w, y - h, at[0] + w, y + h]
      if (taken.some((t) => t[0] < box[2] && box[0] < t[2] && t[1] < box[3] && box[1] < t[3])) continue
      taken.push(box)
      ctx.lineWidth = 3 / Math.sqrt(z)
      ctx.strokeStyle = 'rgba(245,238,220,0.92)'
      ctx.strokeText(p.name, at[0], at[1] + r + 8 / Math.sqrt(z))
      ctx.fillStyle = '#2b2018'
      ctx.fillText(p.name, at[0], at[1] + r + 8 / Math.sqrt(z))
    }
  }
  ctx.restore()
}

const homes = new WeakMap<CityPlan, Map<string, Pt>>()
/** Середины домов плана по номеру */
function homesOf(plan: CityPlan): Map<string, Pt> {
  let m = homes.get(plan)
  if (!m) {
    m = new Map()
    for (const w of plan.wards)
      for (const b of w.buildings) {
        const n = b.poly.length
        m.set(b.id, [b.poly.reduce((s, q) => s + q[0], 0) / n, b.poly.reduce((s, q) => s + q[1], 0) / n])
      }
    homes.set(plan, m)
  }
  return m
}

/** Где место на плане: у дома — его центр, иначе свои координаты */
export function placeAt(plan: CityPlan, p: CityPlace): Pt | null {
  const home = p.building ? homesOf(plan).get(p.building) : undefined
  return home ?? (p.x != null && p.y != null ? [p.x * plan.size, p.y * plan.size] : null)
}

/** Деревья: кружки по сетке внутри квартала, без случайности при перерисовке */
function trees(ctx: CanvasRenderingContext2D, w: Ward, density = 1) {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const [x, y] of w.poly) {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  const step = 14
  ctx.fillStyle = 'rgba(90,120,70,0.55)'
  for (let y = Math.ceil(y0 / step) * step; y < y1; y += step)
    for (let x = Math.ceil(x0 / step) * step; x < x1; x += step) {
      const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
      const f = h - Math.floor(h)
      if (f > density * 0.6) continue
      const px = x + (f - 0.3) * 10
      const py = y + (f * 7 - Math.floor(f * 7) - 0.5) * 10
      if (!inside([px, py], w.poly)) continue
      ctx.beginPath()
      ctx.arc(px, py, 4 + f * 3, 0, Math.PI * 2)
      ctx.fill()
    }
}
