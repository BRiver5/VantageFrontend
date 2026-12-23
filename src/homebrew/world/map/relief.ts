/**
 * Масштаб и вид рельефа карты мира: сколько километров в пикселе (выбор «остров / страна / континент»),
 * линейка масштаба, снеговая линия и шаг горизонталей. Всё — чистые функции, без холста, кроме линейки.
 */
import { HEIGHT_MAX } from './height'
import type { MapStyle } from './terrainGL'

export type ScaleId = 'island' | 'country' | 'continent' | 'world'

/** Заготовки масштаба: ширина всей карты в км и с чем сравнить */
export const SCALES: { id: ScaleId; label: string; like: string; km: number }[] = [
  { id: 'island', label: 'Остров', like: 'как Майорка', km: 100 },
  { id: 'country', label: 'Страна', like: 'как Британия', km: 1000 },
  { id: 'continent', label: 'Континент', like: 'как Европа', km: 4000 },
  { id: 'world', label: 'Весь мир', like: 'от полюса до полюса', km: 28000 },
]

export const MIN_WIDTH_KM = 1
export const MAX_WIDTH_KM = 40000

export const kmPerPxFor = (widthKm: number, mapW: number) => Math.min(MAX_WIDTH_KM, Math.max(MIN_WIDTH_KM, widthKm)) / mapW

/** Заготовка, к которой масштаб ближе всего (±15%), иначе null — свой */
export function scaleOf(kmPerPx: number | null | undefined, mapW: number): ScaleId | null {
  if (!kmPerPx) return null
  const km = kmPerPx * mapW
  return SCALES.find((s) => Math.abs(km / s.km - 1) <= 0.15)?.id ?? null
}

/** «1 000 км», «2,5 км» */
export function fmtKm(km: number): string {
  const v = km >= 100 ? Math.round(km) : km >= 10 ? Math.round(km * 10) / 10 : Math.round(km * 100) / 100
  return `${v.toLocaleString('ru-RU')} км`
}

/** Круглая длина линейки (1, 2, 5 × 10ⁿ км), не длиннее maxPx */
export function scaleBar(kmPerPx: number, maxPx: number): { km: number; px: number } {
  const maxKm = kmPerPx * maxPx
  const p = Math.pow(10, Math.floor(Math.log10(maxKm)))
  const km = [5, 2, 1].map((k) => k * p).find((k) => k <= maxKm) ?? p
  return { km, px: km / kmPerPx }
}

/** Снеговая линия по умолчанию, м; значение ≥ SNOW_OFF — снега по высоте нет */
export const SNOW_AUTO = 3200
export const SNOW_OFF = HEIGHT_MAX
export const snowLineOf = (v: number | null | undefined) => v ?? SNOW_AUTO

/** Шаги горизонталей, м (null — без горизонталей) */
export const CONTOUR_STEPS: (number | null)[] = [null, 50, 100, 200, 500, 1000]

/** Линейка масштаба в левом нижнем углу: чередующиеся отрезки и подпись */
export function drawScaleBar(ctx: CanvasRenderingContext2D, kmPerPx: number, W: number, H: number, style: MapStyle) {
  const { km, px } = scaleBar(kmPerPx, Math.max(60, W * 0.16))
  const x = Math.round(W * 0.025)
  const y = Math.round(H - H * 0.035)
  const h = Math.max(5, Math.round(W / 300))
  const ink = style === 'parchment' ? '#3a2b1c' : '#1d1a14'
  const paper = style === 'parchment' ? '#efe3c4' : '#f3eee0'
  ctx.save()
  ctx.lineWidth = Math.max(1, h / 4)
  ctx.strokeStyle = ink
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? paper : ink
    ctx.fillRect(x + (px / 4) * i, y, px / 4, h)
  }
  ctx.strokeRect(x, y, px, h)
  const fs = Math.max(14, Math.round(W / 64))
  ctx.font = `700 ${fs}px Cormorant, serif`
  ctx.textBaseline = 'bottom'
  ctx.lineJoin = 'round'
  ctx.lineWidth = fs / 4
  ctx.strokeStyle = paper
  ctx.fillStyle = ink
  const put = (t: string, tx: number, align: CanvasTextAlign) => {
    ctx.textAlign = align
    ctx.strokeText(t, tx, y - fs * 0.25)
    ctx.fillText(t, tx, y - fs * 0.25)
  }
  put('0', x, 'left')
  put(fmtKm(km), x + px, 'right')
  ctx.restore()
}
