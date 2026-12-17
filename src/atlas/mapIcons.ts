/** Значки атласа на Leaflet: булавка слоя, подпись земли, имя места; LayerInfo — слой с вычисленной ступенью и стилем */
import L from 'leaflet'
import type { AtlasLayer, AtlasMarker } from '../api/atlas'

export const placeName = (m: AtlasMarker) => m.name_ru ?? m.name
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** экранных пикселей до метки, на которых точка маршрута к ней «примагничивается» */
export const SNAP_PX = 22

export function pinSvg(color: string, scale = 1): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${26 * scale}" height="${34 * scale}" viewBox="0 0 26 34">` +
    `<path d="M13 1C6.4 1 1 6.4 1 13c0 9 12 20 12 20s12-11 12-20C25 6.4 19.6 1 13 1z" fill="${color}" stroke="#1a1510" stroke-width="1.5"/>` +
    `<circle cx="13" cy="13" r="4.5" fill="#f5eeda"/></svg>`
  )
}

export function pin(color: string, selected: boolean): L.DivIcon {
  const s = selected ? 1.35 : 1
  return L.divIcon({
    className: `atlas-pin${selected ? ' is-selected' : ''}`,
    html: pinSvg(color, s),
    iconSize: [26 * s, 34 * s],
    iconAnchor: [13 * s, 33 * s],
    tooltipAnchor: [0, -30 * s],
  })
}

/** Подпись земли поверх нарисованной на карте: золотой текст на тёмной плашке, центр — точка метки */
export function areaLabel(text: string, layer: string, selected: boolean): L.DivIcon {
  return L.divIcon({
    className: `atlas-area is-${layer}${selected ? ' is-selected' : ''}`,
    html: `<span>${esc(text)}</span>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  })
}

export interface LayerInfo extends AtlasLayer {
  tier: number
  style: 'pin' | 'label'
  /** номер порога подписи булавок (класс show-tN у карты) */
  labelIdx: number
}
