/**
 * Карта освещённости: запасной холст того же размера, что экран, умножается
 * на готовый кадр (multiply). Белый — как есть, чёрный — ничего не видно.
 *
 * 1. Окружение: цвет мирового света сцены × яркость, к ночи — в синеву
 *    (темнота сцены, уровень карты). Мастеру — не темнее 45 %.
 *    Тени от солнца (маска из SceneRenderer) затемняют только окружение, поэтому
 *    свет источников поверх их заливает: у факела на закате — одна тень.
 *    Помещения (scene.interiors): вместо окружения — темнота с долей света снаружи.
 * 2. Источники складываются (lighter): яркая зона — полный свет, дальше
 *    спад к краю тусклой; цвет — от белого к цвету источника по силе цвета.
 * 3. Тьма (negative) закрашивает чёрным поверх света.
 * 4. Туман игрока: неисследованное — чёрное, исследованное — приглушённое,
 *    свет и тёмное зрение — только в обзоре своих жетонов.
 *
 * 5. В полной темноте цвета нет: где темно (сцена или помещение под крышей), кадр
 *    обесцвечивается (saturation), свет источников возвращает цвет в своём круге.
 *
 * Цветные и анимированные источники ещё подсвечивают карту узором (screen) до
 * умножения — видно и днём.
 *
 * Вызывается внутри ctx.save() с камерой: закрывает этот save, рисует слой в
 * экранных координатах и открывает новый с той же камерой — вызывающий потом
 * закрывает его своим ctx.restore().
 */
import { isHex, traceCell } from '../../maps/hex'
import { lightsStill } from '../../settings/motion'
import type { BattleMap, MapGrid, Pt } from '../../maps/types'
import { pxPerFt } from '../../maps/geometry'
import { animationOf, darknessAt, exploredRects, hueShift, noteServerTime, sceneShade, serverNow, shadeColor } from '../../maps/render/lighting'
import type { MapViewer, View } from '../../maps/render/types'
import { DEFAULT_WORLD, type SceneInterior, type SceneWorld } from '../types'
import { litSources, type Lit, type Sight } from './engine'
import { openingPatches, type OpeningPatch } from './openingLight'
import { shadowMask, type ImageOf } from './objectShadows'

/** сколько темноты остаётся над исследованным, но не видимым сейчас */
export const EXPLORED_SHADE = 0.72
/** самое тёмное, что видит мастер без режима игрока */
export const DM_SHADE_MAX = 0.45

export type RGB = [number, number, number]

const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k].map(clamp255) as RGB
const css = ([r, g, b]: RGB, a = 1) => (a >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${Math.max(0, a)})`)

export function parseHex(hex: string | null | undefined, fallback: RGB = [255, 255, 255]): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '')
  if (!m) return fallback
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Дневной свет сцены: цвет × яркость (небо добавляет), непрямой свет поднимает тени. Без сцены — белый. */
export function worldLight(world: SceneWorld | null | undefined): RGB {
  if (!world) return [255, 255, 255]
  const w = { ...DEFAULT_WORLD, ...world }
  const c = parseHex(w.light_color)
  const k = w.light_intensity * (0.75 + 0.25 * w.sky_intensity)
  const lift = Math.max(0, w.indirect - 0.5) * 0.12 * 255
  return c.map((v) => clamp255(v * k + lift)) as RGB
}

/** Тени от солнца: маска в мировых координатах (w×h) и сила тени */
export interface SunShadow {
  canvas: CanvasImageSource
  w: number
  h: number
  alpha: number
}

/**
 * Окружение в помещении: снаружи сквозь окна приходит доля light, остальное — темнота.
 * Мастеру (dmCap) — не темнее, чем позволяет его потолок, чтобы видеть, что рисует.
 */
export function indoorColor(world: SceneWorld | null | undefined, shade: number, d: number, light: number, dmCap: number | null): RGB {
  let k = 1 - (1 - Math.max(0, Math.min(1, shade))) * Math.max(0, Math.min(1, light))
  if (dmCap != null) k = Math.min(k, dmCap + 0.15)
  return mix(worldLight(world), shadeColor(Math.max(d, 0.6)), k)
}

/** Цвет окружения: дневной свет, уходящий в цвет ночи на долю shade */
export function ambientColor(world: SceneWorld | null | undefined, shade: number, d: number): RGB {
  return mix(worldLight(world), shadeColor(d), Math.max(0, Math.min(1, shade)))
}

/** огонь: факел, свеча, камин — анимация «факел» или просто дрожит */
export function isFlame(l: Partial<Pick<Lit['l'], 'animation' | 'flicker'>>): boolean {
  const a = l.animation ?? 'none'
  return a === 'torch' || (a === 'none' && !!l.flicker)
}

/** тёплое пламя по умолчанию — янтарное, если цвет не задан */
const FLAME: RGB = [255, 150, 70]

/**
 * Цвет источника в карте освещённости: от белого к его цвету по силе цвета (переливы chroma — в подсветке).
 * Огонь почти не белеет: сердцевина янтарная, а не белая с налётом.
 */
export function lightColor(l: Pick<Lit['l'], 'color' | 'color_intensity'> & Partial<Pick<Lit['l'], 'animation' | 'flicker'>>): RGB {
  const ci = Math.max(0, Math.min(1, l.color_intensity ?? 0.5))
  if (isFlame(l)) return mix([255, 255, 255], l.color ? parseHex(l.color) : FLAME, 0.6 + 0.4 * ci)
  if (!l.color) return [255, 255, 255]
  return mix([255, 255, 255], parseHex(l.color), Math.min(1, (l.color_intensity ?? 0.5) * 0.8))
}

/** край огня: тот же оттенок, но гуще и бурее — мягкое тёплое свечение вместо белого пятна */
function ember([r, g, b]: RGB): RGB {
  return [r, g * 0.72, b * 0.42].map(clamp255) as RGB
}

/* ---------- пути ---------- */

const explored = new WeakMap<readonly string[], { key: string; path: Path2D }>()
function exploredPath(cells: readonly string[], g: MapGrid): Path2D {
  const key = `${g.kind}:${g.cell_px}:${g.offset_x}:${g.offset_y}`
  const hit = explored.get(cells)
  if (hit && hit.key === key) return hit.path
  const path = new Path2D()
  if (isHex(g)) {
    for (const k of cells) {
      const [c, r] = k.split(',').map(Number)
      if (Number.isFinite(c) && Number.isFinite(r)) traceCell(path, g, c, r)
    }
  } else for (const r of exploredRects(cells, g)) path.rect(r.x, r.y, r.w, r.h)
  explored.set(cells, { key, path })
  return path
}

function polyPath(x: CanvasRenderingContext2D, pts: readonly Pt[], fresh = true) {
  if (fresh) x.beginPath()
  pts.forEach((q, i) => (i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y)))
  x.closePath()
}

/** Пятно источника: полный свет до яркого радиуса, спад до края тусклого */
function spot(x: CanvasRenderingContext2D, s: Lit, rgb: RGB, a: number, warm = false) {
  const R = Math.max(1, s.R)
  const gr = x.createRadialGradient(s.at.x, s.at.y, 0, s.at.x, s.at.y, R)
  const rb = Math.min(0.98, s.rb / R)
  if (warm) {
    // огонь: яркое — чуть приглушено, тусклое уходит в бурое и гаснет плавно
    const e = ember(rgb)
    gr.addColorStop(0, css(rgb, a))
    gr.addColorStop(rb * 0.6, css(rgb, a * 0.92))
    gr.addColorStop(rb, css(mix(rgb, e, 0.5), a * 0.78))
    gr.addColorStop(rb + (1 - rb) * 0.5, css(e, a * 0.38))
    gr.addColorStop(1, css(e, 0))
  } else {
    gr.addColorStop(0, css(rgb, a))
    gr.addColorStop(rb, css(rgb, a))
    gr.addColorStop(1, css(rgb, 0))
  }
  x.fillStyle = gr
  x.save()
  polyPath(x, s.pts)
  x.clip()
  x.fillRect(s.at.x - R, s.at.y - R, R * 2, R * 2)
  x.restore()
}

const scratch: { c: HTMLCanvasElement | null } = { c: null }

/**
 * Пятно с тенями объектов: рисуем свет в отдельный холст размером с его круг
 * на экране, вычитаем маску теней, складываем в карту (lighter). Тень убирает
 * свет только этого источника — соседний её подсвечивает.
 */
function shadedSpot(
  x: CanvasRenderingContext2D,
  lm: HTMLCanvasElement,
  s: Lit,
  rgb: RGB,
  mask: NonNullable<ReturnType<typeof shadowMask>>,
  v: View,
  dpr: number,
) {
  const R = Math.max(s.R, mask.size / 2)
  const k = v.k * dpr
  const x0 = Math.max(0, Math.floor((s.at.x - R) * k + v.x * dpr))
  const y0 = Math.max(0, Math.floor((s.at.y - R) * k + v.y * dpr))
  const x1 = Math.min(lm.width, Math.ceil((s.at.x + R) * k + v.x * dpr))
  const y1 = Math.min(lm.height, Math.ceil((s.at.y + R) * k + v.y * dpr))
  if (x1 <= x0 || y1 <= y0) return
  const t = (scratch.c ??= document.createElement('canvas'))
  if (t.width < x1 - x0 || t.height < y1 - y0) {
    t.width = Math.max(t.width, x1 - x0)
    t.height = Math.max(t.height, y1 - y0)
  }
  const y = t.getContext('2d')!
  y.setTransform(1, 0, 0, 1, 0, 0)
  y.globalCompositeOperation = 'source-over'
  y.clearRect(0, 0, x1 - x0, y1 - y0)
  y.setTransform(k, 0, 0, k, v.x * dpr - x0, v.y * dpr - y0)
  spot(y, s, rgb, s.fr.alpha, isFlame(s.l))
  y.globalCompositeOperation = 'destination-out'
  y.imageSmoothingEnabled = true
  y.imageSmoothingQuality = 'high'
  y.drawImage(mask.canvas, mask.x, mask.y, mask.size, mask.size)
  x.save()
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.globalCompositeOperation = isFlame(s.l) ? 'lighten' : 'lighter'
  x.drawImage(t, 0, 0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0)
  x.restore()
}

/* ---------- подсветка цветом и узоры анимаций ---------- */

function drawGlows(ctx: CanvasRenderingContext2D, list: Lit[]) {
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  for (const s of list) {
    const kind = animationOf(s.l)
    // огонь подсвечивает густым бурым янтарём: screen светлым цветом белит картинку
    const flame = isFlame(s.l)
    const color = flame ? css(ember(parseHex(s.l.color, FLAME)).map((c) => clamp255(c * 0.8)) as RGB) : hueShift(s.l.color || '#ffd27a', s.fr.hue)
    const R = Math.max(1, s.R)
    ctx.save()
    polyPath(ctx, s.pts)
    ctx.clip()
    ctx.globalAlpha = Math.max(0, Math.min(1, (s.l.color_intensity ?? 0.5) * 0.6 * s.fr.alpha))
    const base = ctx.createRadialGradient(s.at.x, s.at.y, 0, s.at.x, s.at.y, R)
    base.addColorStop(0, color)
    base.addColorStop(Math.min(0.95, s.rb / R), color)
    base.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = base
    ctx.fillRect(s.at.x - R, s.at.y - R, R * 2, R * 2)
    if (kind === 'sunburst') {
      const n = 12
      for (let i = 0; i < n; i++) {
        const a0 = s.fr.spin + (i * Math.PI * 2) / n
        ctx.beginPath()
        ctx.moveTo(s.at.x, s.at.y)
        ctx.arc(s.at.x, s.at.y, R, a0, a0 + Math.PI / (n * 2))
        ctx.closePath()
        ctx.fill()
      }
    } else if (kind === 'fog') {
      for (let i = 0; i < 5; i++) {
        const a = s.fr.spin * (i % 2 ? 1 : -1.3) + (i * Math.PI * 2) / 5
        const dist = R * 0.42 * (0.7 + 0.3 * Math.sin(s.fr.spin * 2 + i))
        const cx = s.at.x + Math.cos(a) * dist
        const cy = s.at.y + Math.sin(a) * dist
        const br = R * 0.45
        const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, br)
        gr.addColorStop(0, color)
        gr.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.globalAlpha *= 0.85
        ctx.fillStyle = gr
        ctx.fillRect(cx - br, cy - br, br * 2, br * 2)
      }
    }
    ctx.restore()
  }
  ctx.restore()
}

/* ---------- кадр ---------- */

const BIG = 1e6

/** насколько темнота обесцвечивает: 0 — цветное, 1 — чёрно-белое; начинается в глубоких сумерках */
export function grayOf(shade: number): number {
  const t = Math.max(0, Math.min(1, (shade - 0.55) / 0.35))
  return t * t * (3 - 2 * t)
}

const grayBuf: { c: HTMLCanvasElement | null } = { c: null }

/** пятно света из проёма: от ближнего края к дальнему гаснет; только внутри своего помещения */
function drawPatch(x: CanvasRenderingContext2D, pt: OpeningPatch, rgb: RGB, op: GlobalCompositeOperation) {
  x.save()
  polyPath(x, pt.room.points)
  x.clip()
  const gr = x.createLinearGradient(pt.near.x, pt.near.y, pt.far.x, pt.far.y)
  gr.addColorStop(0, css(rgb, pt.strength))
  gr.addColorStop(0.6, css(rgb, pt.strength * (1 - pt.fade * 0.45)))
  gr.addColorStop(1, css(rgb, pt.strength * (1 - pt.fade)))
  x.globalCompositeOperation = op
  x.fillStyle = gr
  polyPath(x, pt.poly)
  x.fill()
  x.restore()
}

export function drawLighting(
  ctx: CanvasRenderingContext2D,
  c: HTMLCanvasElement,
  buf: { current: HTMLCanvasElement | null },
  m: BattleMap,
  vw: MapViewer,
  v: View,
  dpr: number,
  pos: Map<string, Pt>,
  now: number,
  sights: Sight[] | null = null,
  img?: ImageOf,
  sun: SunShadow | null = null,
) {
  noteServerTime(m, m.server_time)
  const d = darknessAt(m.ambient, serverNow())
  const dmFree = vw.isDm && !vw.asPlayer
  const shadeRaw = sceneShade(m.ambient, d)
  const shade = dmFree ? Math.min(DM_SHADE_MAX, shadeRaw) : shadeRaw
  const amb = ambientColor(m.scene?.world, shade, d)
  const lit = litSources(m, d, pos, now, lightsStill())
  const lights = lit.filter((s) => !s.negative)
  const darks = lit.filter((s) => s.negative)
  const glows = lights.filter((s) => s.l.color || animationOf(s.l) !== 'none')
  if (glows.length) drawGlows(ctx, glows)
  const white = amb.every((x) => x >= 254)
  const rooms: SceneInterior[] = (m.scene?.interiors ?? []).filter((r) => r.points.length >= 3 && r.roof !== false)
  const sunOn = !!sun && sun.alpha > 0.01
  const patches = openingPatches(
    m.scene,
    rooms,
    m.scene?.world?.shadow_angle ?? 135,
    sunOn ? Math.min(1, sun.alpha) : 0,
    m.scene?.world?.shadow_length ?? 0,
    pxPerFt(m.grid),
  )
  if (white && !sights && !darks.length && !rooms.length && !sunOn) return

  if (!buf.current) buf.current = document.createElement('canvas')
  const lm = buf.current
  // размер меняем только при изменении: присваивание width/height пересоздаёт буфер
  if (lm.width !== c.width || lm.height !== c.height) {
    lm.width = c.width
    lm.height = c.height
  }
  const x = lm.getContext('2d')!
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.globalCompositeOperation = 'source-over'
  x.fillStyle = sights ? '#000' : css(amb)
  x.fillRect(0, 0, lm.width, lm.height)
  x.setTransform(dpr, 0, 0, dpr, 0, 0)
  x.translate(v.x, v.y)
  x.scale(v.k, v.k)

  // солнечные тени ложатся на окружение, помещения его заменяют — источники света добавятся поверх
  const outdoors = () => {
    if (sun && sunOn) {
      x.save()
      x.globalAlpha = sun.alpha
      x.imageSmoothingEnabled = true
      x.drawImage(sun.canvas, 0, 0, sun.w, sun.h)
      x.restore()
    }
    for (const r of rooms) {
      x.fillStyle = css(indoorColor(m.scene?.world, shade, d, r.light, dmFree ? DM_SHADE_MAX : null))
      polyPath(x, r.points)
      x.fill()
    }
    // свет снаружи через открытые двери и окна: не ярче, чем снаружи (lighten)
    for (const pt of patches) drawPatch(x, pt, amb, 'lighten')
  }
  const roomsPath = () => {
    x.beginPath()
    for (const r of rooms) polyPath(x, r.points, false)
  }

  const addLights = () => {
    // днём снаружи свет источников не виден — только в помещениях
    if (white && !rooms.length) return
    x.save()
    if (white) {
      roomsPath()
      x.clip()
    }
    for (const s of lights) {
      // огонь — по максимуму, а не сложением: десяток свечей и факелов не выжигает янтарь в белое
      x.globalCompositeOperation = isFlame(s.l) ? 'lighten' : 'lighter'
      const mask = img ? shadowMask(m, s, img) : null
      if (mask) shadedSpot(x, lm, s, lightColor(s.l), mask, v, dpr)
      else spot(x, s, lightColor(s.l), s.fr.alpha, isFlame(s.l))
    }
    x.restore()
  }

  if (!sights) {
    outdoors()
    addLights()
  } else {
    // исследованное — приглушённо (но не светлее окружения): карта видна, жетонов и предметов там нет
    const cells = m.fog?.explored
    if (cells?.length) {
      const k = 1 - EXPLORED_SHADE
      x.fillStyle = css(amb.map((ch) => Math.min(ch, 255 * k)) as RGB)
      x.fill(exploredPath(cells, m.grid))
    }
    // в обзоре — окружение, свет и тёмное зрение
    x.save()
    x.beginPath()
    for (const s of sights) polyPath(x, s.pts, false)
    x.clip()
    x.fillStyle = css(amb)
    x.fillRect(-BIG, -BIG, BIG * 2, BIG * 2)
    outdoors()
    addLights()
    const ppf = pxPerFt(m.grid)
    for (const { t, p, pts } of sights) {
      const dv = (t.vision_mode === 'darkvision' || t.vision_mode === 'normal') && t.senses?.darkvision ? t.senses.darkvision * ppf : 0
      if (dv <= 0 || shade < 0.05) continue
      // тёмное зрение: в радиусе темнота как сумерки, серо-синие тона
      x.save()
      polyPath(x, pts)
      x.clip()
      x.globalCompositeOperation = 'lighter'
      const gr = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, dv)
      gr.addColorStop(0, 'rgba(150, 158, 178, 0.85)')
      gr.addColorStop(0.85, 'rgba(150, 158, 178, 0.7)')
      gr.addColorStop(1, 'rgba(150, 158, 178, 0)')
      x.fillStyle = gr
      x.fillRect(p.x - dv, p.y - dv, dv * 2, dv * 2)
      x.restore()
    }
    x.restore()
  }
  // источники тьмы: гасят свет и тёмное зрение; мастеру — полупрозрачно
  for (const s of darks) spot(x, s, [0, 0, 0], dmFree ? 0.55 : 0.97)

  ctx.restore()
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalCompositeOperation = 'multiply'
  ctx.drawImage(lm, 0, 0)
  // полная темнота — чёрно-белая; по настоящей темноте (и мастеру), свет возвращает цвет
  const gOut = grayOf(shadeRaw)
  const gRooms = rooms.map((r) => grayOf(1 - (1 - Math.max(0, Math.min(1, shadeRaw))) * Math.max(0, Math.min(1, r.light))))
  if (gOut > 0.01 || gRooms.some((g) => g > 0.01)) {
    const gm = (grayBuf.c ??= document.createElement('canvas'))
    if (gm.width !== c.width || gm.height !== c.height) {
      gm.width = c.width
      gm.height = c.height
    }
    const y = gm.getContext('2d')!
    y.setTransform(1, 0, 0, 1, 0, 0)
    y.globalCompositeOperation = 'source-over'
    y.clearRect(0, 0, gm.width, gm.height)
    y.fillStyle = `rgba(128, 128, 128, ${gOut})`
    if (gOut > 0) y.fillRect(0, 0, gm.width, gm.height)
    y.setTransform(dpr, 0, 0, dpr, 0, 0)
    y.translate(v.x, v.y)
    y.scale(v.k, v.k)
    rooms.forEach((r, i) => {
      y.save()
      polyPath(y, r.points)
      y.clip()
      y.clearRect(-BIG, -BIG, BIG * 2, BIG * 2)
      y.fillStyle = `rgba(128, 128, 128, ${gRooms[i]})`
      y.fillRect(-BIG, -BIG, BIG * 2, BIG * 2)
      y.restore()
    })
    y.globalCompositeOperation = 'destination-out'
    for (const s of lights) spot(y, s, [0, 0, 0], 1)
    for (const pt of patches) drawPatch(y, pt, [0, 0, 0], 'destination-out')
    ctx.globalCompositeOperation = 'saturation'
    ctx.drawImage(gm, 0, 0)
  }
  // серо-синий оттенок тёмного зрения: в темноте цвет уходит
  if (sights && sights.some((s) => s.t.senses?.darkvision) && shade > 0.4) {
    ctx.globalCompositeOperation = 'color'
    ctx.globalAlpha = 0.35
    ctx.fillStyle = '#3a4a66'
    ctx.fillRect(0, 0, c.width, c.height)
  }
  ctx.restore()
  ctx.save()
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.translate(v.x, v.y)
  ctx.scale(v.k, v.k)
}
