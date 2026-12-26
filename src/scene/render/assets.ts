/**
 * Картинки сцены для SceneRenderer: текстуры по URL (Pixi Assets) и ссылки биома → URL и размеры.
 * Из каждой картинки один раз извлекается то, что нужно слоям: средний цвет (подложка под
 * полупрозрачную землю), доля плотной полосы (видимая ширина тропы), «высота» травинок (смешивание
 * травы с грунтом путей). Пока картинка или ссылка грузится, отдаётся null; догрузилась — changed().
 */
import { Assets, Texture } from 'pixi.js'
import { textureUrl } from '../../api/devMedia'
import { canvas2d } from '../../lib/canvas'
import { cellsPerTile, resolveRef, type BiomeSet, type Resolved } from '../biome'
import { heightCanvas } from '../ground'

/** Средний цвет по видимым пикселям (вес — альфа). Пустая/прозрачная картинка → null. */
export function meanColor(rgba: ArrayLike<number>): number | null {
  let r = 0,
    g = 0,
    b = 0,
    n = 0
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const a = rgba[i + 3] / 255
    r += rgba[i] * a
    g += rgba[i + 1] * a
    b += rgba[i + 2] * a
    n += a
  }
  if (n < 1e-3) return null
  return (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n)
}

/**
 * Доля высоты полосы, где она плотная (средняя альфа строки ≥ 45 % от максимума). У троп из паков
 * плотная середина — 25–40 % высоты, остальное — прозрачная рваная кромка.
 */
export function denseBand(rowAlpha: number[]): number {
  const max = Math.max(0, ...rowAlpha)
  if (max <= 0) return 1
  return Math.max(0.15, rowAlpha.filter((a) => a >= max * 0.45).length / rowAlpha.length)
}

function textureBand(t: Texture): number {
  const src = t.source.resource as CanvasImageSource | undefined
  if (!src || typeof document === 'undefined') return 1
  try {
    const [, ctx] = canvas2d(64, 128, { willReadFrequently: true })
    ctx.drawImage(src, 0, 0, 64, 128)
    const d = ctx.getImageData(0, 0, 64, 128).data
    const rows: number[] = []
    for (let y = 0; y < 128; y++) {
      let sum = 0
      for (let x = 0; x < 64; x++) sum += d[(y * 64 + x) * 4 + 3]
      rows.push(sum / 64)
    }
    return denseBand(rows)
  } catch {
    return 1
  }
}

/** Средний цвет картинки текстуры: уменьшаем до 32×32 и усредняем. */
function textureMean(t: Texture): number | null {
  const src = t.source.resource as CanvasImageSource | undefined
  if (!src || typeof document === 'undefined') return null
  try {
    const [, ctx] = canvas2d(32, 32, { willReadFrequently: true })
    ctx.drawImage(src, 0, 0, 32, 32)
    return meanColor(ctx.getImageData(0, 0, 32, 32).data)
  } catch {
    return null
  }
}

/** tile_px по умолчанию у сцены (сервер не даёт 0): им же помечено «как задумано в паке» */
export const DEFAULT_TILE = 512

/** Размер плитки в пикселях карты: заданный вручную или по паку (клеток на плитку × клетка). */
export function tileOf(tilePx: number | null | undefined, res: Pick<Resolved, 'cells' | 'tile_px'>, cellPx: number, fallback: number): number {
  if (tilePx && tilePx !== DEFAULT_TILE) return tilePx
  if (res.cells) return res.cells * cellPx
  return tilePx || res.tile_px || fallback
}

/** сколько ждать перед повтором: картинка могла не дойти из-за сети */
const RETRY_MS = [1500, 5000]

async function loadTexture(url: string): Promise<Texture> {
  const src = textureUrl(url)
  for (let i = 0; ; i++) {
    try {
      // у повтора свой адрес: Pixi помнит и неудачную загрузку
      return await Assets.load<Texture>({
        src: i ? `${src}${src.includes('?') ? '&' : '?'}try=${i}` : src,
        parser: 'loadTextures',
        data: { crossOrigin: 'anonymous' },
      })
    } catch (e) {
      if (i >= RETRY_MS.length || !/^(https?:|\/)/.test(src)) throw e
      await new Promise((r) => setTimeout(r, RETRY_MS[i]))
    }
  }
}

export class SceneAssets {
  private textures = new Map<string, Texture>()
  /** средний цвет текстуры — подложка под полупрозрачную землю (как цвет фона в Dungeondraft) */
  private means = new Map<string, number | null>()
  /** доля плотной середины у полос (троп): ширина пути — видимая ширина */
  private bands = new Map<string, number>()
  /** «высота» травинок по текстуре травы (для смешивания с грунтом путей) */
  private heights = new Map<string, Texture | null>()
  private loading = new Map<string, Promise<Texture | null>>()
  private failed = new Set<string>()
  private refs = new Map<string, Promise<Resolved | null>>()
  private resolved = new Map<string, Resolved | null>()
  /** догрузилась картинка или ссылка: сцену надо пересобрать */
  private readonly changed: () => void

  constructor(changed: () => void) {
    this.changed = changed
  }

  /** Текстура по URL; ещё не загружена (или не загрузилась) — null. */
  texture(url: string): Texture | null {
    const have = this.textures.get(url)
    if (have) return have
    if (!this.loading.has(url)) {
      const p = loadTexture(url)
        .then((t) => {
          t.source.addressMode = 'repeat'
          t.source.style.update()
          this.means.set(url, textureMean(t))
          this.bands.set(url, textureBand(t))
          this.textures.set(url, t)
          this.changed()
          return t
        })
        .catch(() => {
          this.failed.add(url)
          this.changed()
          return null
        })
      this.loading.set(url, p)
    }
    return null
  }

  /** Ключ биома или id ассета → URL и размеры. Ключ из набора биома — сразу, иначе — запросом. */
  ref(ref: string | null | undefined, biome: BiomeSet | null): Resolved | null {
    if (!ref) return null
    const b = biome?.assets[ref]
    if (b)
      return {
        url: b.urls.original,
        tile_px: b.data?.tile_px,
        cells: cellsPerTile(b.data),
        strip_h: b.data?.strip_h,
        w: b.w,
        h: b.h,
        strip: !!(ref.startsWith('paths/') || b.data?.mode === 'path' || b.data?.strip_h),
      }
    const k = `${biome?.id ?? ''}|${ref}`
    if (this.resolved.has(k)) return this.resolved.get(k) ?? null
    if (!this.refs.has(k)) {
      this.refs.set(
        k,
        resolveRef(ref, biome).then((r) => {
          this.resolved.set(k, r)
          if (r) this.changed()
          return r
        }),
      )
    }
    return null
  }

  /** Средний цвет загруженной текстуры (undefined — не загружена, null — прозрачная). */
  mean(url: string): number | null | undefined {
    return this.means.get(url)
  }

  /** Доля плотной полосы у загруженной текстуры (undefined — не загружена). */
  band(url: string): number | undefined {
    return this.bands.get(url)
  }

  /** Карта «высоты» травинок для текстуры травы (считается один раз на URL). */
  heightOf(url: string, tex: Texture): Texture | null {
    if (this.heights.has(url)) return this.heights.get(url) ?? null
    const src = tex.source.resource as CanvasImageSource | undefined
    const c = src ? heightCanvas(src, tex.source.pixelWidth, tex.source.pixelHeight) : null
    const t = c ? Texture.from(c) : null
    if (t) {
      t.source.addressMode = 'repeat'
      t.source.style.update()
    }
    this.heights.set(url, t)
    return t
  }
}
