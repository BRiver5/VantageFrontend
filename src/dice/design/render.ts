/**
 * Рисование дизайна: одна грань (редактор, превью) или весь атлас (3D-кубики).
 *
 * Грань рисуется в её координатах: перед вызовом контекст сдвинут в центр грани
 * и масштабирован `scale(k, -k)` (y вверх, единица — вписанный радиус).
 * Два прохода: цвет и высота. В карте высот белое — поверхность, тёмное —
 * углубление (гравировка); из неё строится карта нормалей и затенение впадин.
 *
 * Здесь — весь атлас набора (renderAtlas) и карты нормалей. Остальное — в соседних модулях: модели
 * и раскладка (models), краска и кисть (brush), грань (face), укладка клеток (pack), хрусталь и меш
 * (core). Этот файл по-прежнему отдаёт всё прежнее: потребители импортируют отсюда.
 */
import { rng } from './geom'
import { FINISH } from './finish'
import { isGlassy, type DiceDesign, type DieKind, type Layer, type Material } from './types'
import { canvas2d } from '../../lib/canvas'
import { type Models, layoutOf } from './models'
import type { Ctx } from './brush'
import { drawFace, glassEdge, hasEngraving, loadDesignFonts } from './face'
import { type Rect, coreCell, type Packing } from './pack'
import { drawCore } from './core'

export { type DieLayout, type FaceLabel, type FaceLayout, type ModelFile, type Models, layoutOf, loadModels, modelFileOf } from './models'
export { drawStroke, paintColor, paintStyle, shapePath } from './brush'
export { type FaceDrawOpts, type FacePass, drawFace, hasEngraving, loadDesignFonts } from './face'
export { type Packing, coreCell, packDie, packUvs } from './pack'
export { CORE_EXTENT, type MeshData, coreDisc, dieMesh, paintCore, withCore } from './core'

export interface Atlas {
  color: HTMLCanvasElement
  /** карта нормалей (если есть гравировка, блёстки или матовое стекло) */
  normal: HTMLCanvasElement | null
  /**
   * Карта материала (specularTexture): rgb — сила и цвет блика (им же тонируется отражение),
   * alpha — доля отражения окружения. Металл — цветом своей краски, alpha 1; остальное — как
   * корпус отделки (у хрома слои и числа — эмаль, почти не отражают). В цветовой карте металл
   * затемнён: его цвет даёт отражение, а не рассеянный свет. Только у хрома и у дизайнов
   * со слоями или числами из металла.
   */
  metal: HTMLCanvasElement | null
  /** Карта свечения (emissiveTexture): светящиеся слои и числа своим цветом, остальное чёрное */
  glow: HTMLCanvasElement | null
}

/** Есть ли в дизайне слои или числа из этого материала */
export function usesMaterial(design: DiceDesign, material: Material): boolean {
  const any = (ls: Layer[]) => ls.some((l) => l.material === material && !l.hidden)
  if (design.numbers.material === material || any(design.layers)) return true
  return Object.values(design.dice).some((d) => d.numbers?.material === material || any(d.layers) || Object.values(d.faces).some(any))
}

/** Доля рассеянного света у хрома: остальное — отражение */
const CHROME_DIFFUSE = 0.12
/** Рассеянный свет металлических слоёв на других отделках */
const METAL_DIFFUSE = 0.45
/** Рассеянный свет под свечением: цвет даёт само свечение, иначе на свету оно выгорает в белое */
const GLOW_DIFFUSE = 0.45
/** Отражение эмали (слоёв и чисел на хроме): чуть-чуть, как у глянцевой краски */
const ENAMEL_SHINE = '#262626'

/**
 * Весь атлас набора: грани всех кубиков в их ячейках.
 * scale — во сколько раз крупнее рисовать (UV те же, относительные): полка в профиле рисует d20 вдвое
 * чётче и вырезает его клетки (atlasCells), броскам хватает обычного размера.
 */
export async function renderAtlas(design: DiceDesign, models: Models, only?: DieKind[], scale = 1, pack?: Packing): Promise<Atlas> {
  await loadDesignFonts(design)
  const info = models.solid.vantageLayout.atlas
  const S = pack ? pack.S : scale
  const size = pack ? pack.size : info.size * S
  /** где клетка атласа на холсте; с укладкой — только клетки из неё */
  const at = (r: Rect): Rect | null => {
    if (!pack) return r.map((v) => v * S) as Rect
    const j = pack.cells.findIndex((c) => c[0] === r[0] && c[1] === r[1] && c[2] === r[2] && c[3] === r[3])
    return j < 0 ? null : [pack.dest[j][0], pack.dest[j][1], r[2] * S, r[3] * S]
  }
  const [color, g] = canvas2d(size, size, { willReadFrequently: design.finish === 'glitter' })
  const engraved = hasEngraving(design)
  const chrome = design.finish === 'chrome'
  const glassy = isGlassy(design.finish)
  const layer = (on: boolean) => {
    if (!on) return [null, null] as const
    return canvas2d(size, size, { willReadFrequently: true })
  }
  const [enamel, e] = layer(chrome)
  // металл у хрома и так металл: эмаль его не закрывает
  const [metalMask, mm] = layer(!chrome && usesMaterial(design, 'metal'))
  const [glowMask, gm] = layer(usesMaterial(design, 'glow'))
  const [height, h] = layer(engraved)
  if (h) ((h.fillStyle = '#fff'), h.fillRect(0, 0, size, size))

  // пустая ячейка — скосы рёбер и концы кристаллов: цвет рёбер
  const blank = at(info.blank)
  g.fillStyle = design.edge
  if (glassy) g.globalAlpha = glassEdge(design)
  if (blank) g.fillRect(...blank)
  g.globalAlpha = 1
  const core = glassy && design.core ? at(coreCell(models, design)) : null
  if (core) drawCore(g, design, core)
  for (const die of Object.keys(design.dice) as DieKind[]) {
    if (only && !only.includes(die)) continue
    const layout = layoutOf(models, die, design.dice[die].shape)
    for (const face of layout.faces) {
      const place = at(face.rect)
      if (!place) continue
      const [x, y, w, hh] = place
      // полая форма: вокруг круглого медальона — кромка цвета рёбер
      if (layout.shape === 'hollow') {
        g.fillStyle = design.edge
        g.fillRect(x, y, w, hh)
      }
      for (const [ctx, pass] of [
        [g, 'color'],
        [h, 'height'],
        [e, 'enamel'],
        [mm, 'metal'],
        [gm, 'glow'],
      ] as const) {
        if (!ctx) continue
        ctx.save()
        if (pack) {
          // соседи в укладке другие, чем в атласе: рисунок за краем клетки не должен на них залезать
          ctx.beginPath()
          ctx.rect(x, y, w, hh)
          ctx.clip()
        }
        ctx.translate(x + w / 2, y + hh / 2)
        ctx.scale(face.k * S, -face.k * S)
        drawFace(ctx, design, die, face, { pass, k: face.k * S })
        ctx.restore()
      }
    }
  }
  if (h && height) {
    // впадины темнее: свет в них попадает хуже
    g.save()
    g.globalCompositeOperation = 'multiply'
    g.globalAlpha = 0.45
    g.drawImage(height, 0, 0)
    g.restore()
  }
  let soft = h
  if (h && height) {
    // чуть размытая высота — у впадин пологие стенки, а не лесенка пикселей
    const [, bg] = canvas2d(size, size, { willReadFrequently: true })
    bg.filter = `blur(${1.2 * S}px)`
    bg.drawImage(height, 0, 0)
    soft = bg
  }
  /** Затемнить цветовую карту там, где маска (по её альфе): оставить долю keep */
  const dimUnder = (mask: HTMLCanvasElement, keep: number, invert = false) => {
    const [dim, dg] = canvas2d(size)
    dg.fillStyle = `rgba(0,0,0,${1 - keep})`
    dg.fillRect(0, 0, size, size)
    dg.globalCompositeOperation = invert ? 'destination-out' : 'destination-in'
    dg.drawImage(mask, 0, 0)
    g.drawImage(dim, 0, 0)
  }
  let metal: HTMLCanvasElement | null = null
  if (enamel || metalMask) {
    const [mc, m] = canvas2d(size)
    metal = mc
    if (enamel) {
      // хром: отражение цвета металла там, где нет эмали; под эмалью — почти чёрное
      m.drawImage(color, 0, 0)
      m.globalCompositeOperation = 'destination-out'
      m.drawImage(enamel, 0, 0)
      m.globalCompositeOperation = 'destination-over'
      m.fillStyle = ENAMEL_SHINE
      m.fillRect(0, 0, size, size)
    } else if (metalMask) {
      // корпус — блик и отражение своей отделки, металл — своей краской и полным отражением
      const f = FINISH[design.finish]
      const spec = Math.round(f.specular * 255)
      m.fillStyle = `rgba(${spec},${spec},${spec},${Math.min(1, f.reflection / Math.max(f.specular, 0.01))})`
      m.fillRect(0, 0, size, size)
      m.drawImage(metalMask, 0, 0)
    }
    // рассеянный цвет металла приглушаем, эмаль оставляем как есть
    if (enamel) dimUnder(enamel, CHROME_DIFFUSE, true)
    if (metalMask) dimUnder(metalMask, METAL_DIFFUSE)
  }
  let glow: HTMLCanvasElement | null = null
  if (glowMask) {
    dimUnder(glowMask, GLOW_DIFFUSE)
    // свечение берёт только цвет: полупрозрачное (края, слабый слой) — по чёрному, иначе вспыхнет целиком
    const [gc, gg] = canvas2d(size)
    glow = gc
    gg.fillStyle = '#000'
    gg.fillRect(0, 0, size, size)
    gg.drawImage(glowMask, 0, 0)
  }
  const grain = design.finish === 'glitter' || design.finish === 'frost' ? design.finish : null
  let normal = height && soft ? normalMap(soft, size) : null
  if (grain) normal = grainNormals(normal, size, grain, S, g, metalMask)
  return { color, normal, metal, glow }
}

/**
 * Зерно на поверхности поверх карты нормалей (или плоской): блёстки — редкие крупинки
 * с сильным случайным наклоном (вспыхивают узким бликом, каждая под своим углом), в цвете
 * они чуть светлее; матовое стекло — мелкая частая рябь, рассеивает блик и отражение.
 * metal — маска металлических слоёв: на металле блёсток нет (он не смола).
 */
function grainNormals(base: HTMLCanvasElement | null, size: number, kind: 'glitter' | 'frost', S: number, color: Ctx, metal: HTMLCanvasElement | null = null): HTMLCanvasElement {
  const [out, o] = canvas2d(size, size, { willReadFrequently: true })
  if (base) o.drawImage(base, 0, 0)
  else {
    o.fillStyle = 'rgb(128,128,255)'
    o.fillRect(0, 0, size, size)
  }
  const img = o.getImageData(0, 0, size, size)
  const d = img.data
  const rand = rng(kind === 'glitter' ? 70707 : 31313)
  const put = (i: number, nx: number, ny: number) => {
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
    // смешать с тем, что было (гравировка не пропадает)
    const bx = d[i] / 127.5 - 1
    const by = d[i + 1] / 127.5 - 1
    const bz = d[i + 2] / 127.5 - 1
    let x = bx + nx
    let y = by + ny
    let z = bz * nz
    const l = Math.hypot(x, y, z) || 1
    x /= l
    y /= l
    z /= l
    d[i] = (x * 0.5 + 0.5) * 255
    d[i + 1] = (y * 0.5 + 0.5) * 255
    d[i + 2] = (z * 0.5 + 0.5) * 255
  }
  if (kind === 'frost') {
    for (let i = 0; i < d.length; i += 4) put(i, (rand() - 0.5) * 0.35, (rand() - 0.5) * 0.35)
  } else {
    // крупинка — квадратик 2×2 (на полке вдвое крупнее), одна нормаль на всю крупинку
    const px = Math.max(2, Math.round(2 * S))
    const count = Math.round((size * size) / (px * px) / 7)
    const col = color.getImageData(0, 0, size, size)
    const c = col.data
    const mask = metal?.getContext('2d')?.getImageData(0, 0, size, size).data ?? null
    for (let n = 0; n < count; n++) {
      const x0 = Math.floor(rand() * (size - px))
      const y0 = Math.floor(rand() * (size - px))
      const a = rand() * Math.PI * 2
      const t = 0.25 + rand() * 0.55
      // случайные числа взяты и для пропущенных: раскладка блёсток не зависит от металла
      if (mask && mask[(y0 * size + x0) * 4 + 3] > 128) continue
      const nx = Math.cos(a) * t
      const ny = Math.sin(a) * t
      // каждая десятая крупинка заметна и без блика: чуть светлее корпуса
      const lift = n % 10 === 0 ? 0.18 : 0
      for (let yy = 0; yy < px; yy++)
        for (let xx = 0; xx < px; xx++) {
          const i = ((y0 + yy) * size + x0 + xx) * 4
          put(i, nx, ny)
          if (lift) for (let k = 0; k < 3; k++) c[i + k] += (255 - c[i + k]) * lift
        }
    }
    color.putImageData(col, 0, 0)
  }
  o.putImageData(img, 0, 0)
  return out
}

/** Карта нормалей из карты высот (Собель) */
function normalMap(h: Ctx, size: number, strength = 3): HTMLCanvasElement {
  const src = h.getImageData(0, 0, size, size).data
  const [out, o] = canvas2d(size)
  const img = o.createImageData(size, size)
  const d = img.data
  const H = (x: number, y: number) => src[(Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))) * 4] / 255
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x - 1, y) - H(x - 1, y + 1)
      const dy = H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x, y - 1) - H(x + 1, y - 1)
      let nx = -dx * strength
      let ny = dy * strength
      let nz = 1
      const l = Math.hypot(nx, ny, nz)
      nx /= l
      ny /= l
      nz /= l
      const i = (y * size + x) * 4
      d[i] = (nx * 0.5 + 0.5) * 255
      d[i + 1] = (ny * 0.5 + 0.5) * 255
      d[i + 2] = (nz * 0.5 + 0.5) * 255
      d[i + 3] = 255
    }
  o.putImageData(img, 0, 0)
  return out
}

export const seed = () => Math.floor(Math.random() * 1e9)
export { rng }
