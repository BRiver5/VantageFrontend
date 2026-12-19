/** Слои редактора карты: что видно и что можно трогать. Только в редакторе — на страницу мира не влияют. */
import { Castle, Crown, Flag, Mountain, Pencil, Route, Trees, Waves, type LucideIcon } from 'lucide-react'
import type { HomebrewMapLabel, HomebrewMapLine, MapLabelStyle } from '../../../api'
import { isBrush, type Tool, type Vec } from './painterTools'

export type LayerId = 'terrain' | 'rivers' | 'roads' | 'borders' | 'realms' | 'nature' | 'places' | 'sketch'

export const LAYERS: { id: LayerId; label: string; hint: string; icon: LucideIcon }[] = [
  { id: 'places', label: 'Города и места', hint: 'Метки и подписи городов', icon: Castle },
  { id: 'realms', label: 'Государства', hint: 'Подписи королевств', icon: Crown },
  { id: 'nature', label: 'Названия земель', hint: 'Моря, горы, леса, области', icon: Trees },
  { id: 'borders', label: 'Границы', hint: 'Линии границ', icon: Flag },
  { id: 'roads', label: 'Дороги', hint: 'Дороги и мосты', icon: Route },
  { id: 'rivers', label: 'Реки и ущелья', hint: 'Реки, родники, разломы', icon: Waves },
  { id: 'terrain', label: 'Ландшафт', hint: 'Суша, горы, леса, рельеф — кисти', icon: Mountain },
  { id: 'sketch', label: 'Набросок', hint: 'Заметки карандашом', icon: Pencil },
]

export interface LayerState {
  hidden: boolean
  locked: boolean
}
export type Layers = Record<LayerId, LayerState>

export const DEFAULT_LAYERS = Object.fromEntries(LAYERS.map((l) => [l.id, { hidden: false, locked: false }])) as Layers

export const layerOfLine = (l: Pick<HomebrewMapLine, 'kind'>): LayerId => (l.kind === 'road' ? 'roads' : l.kind === 'border' ? 'borders' : 'rivers')
export const layerOfStyle = (s: MapLabelStyle): LayerId => (s === 'realm' ? 'realms' : s === 'city' ? 'places' : 'nature')
export const layerOfLabel = (lb: Pick<HomebrewMapLabel, 'style'>): LayerId => layerOfStyle(lb.style)

/** Слой, в котором работает инструмент; подпись — по её виду, поэтому null (проверяется при выборе вида) */
export function layerOfTool(t: Tool): LayerId | null {
  if (isBrush(t) || t === 'lake') return 'terrain'
  if (t === 'spring' || t === 'river' || t === 'canyon') return 'rivers'
  if (t === 'road') return 'roads'
  if (t === 'border') return 'borders'
  if (t === 'pin') return 'places'
  if (t === 'sketch') return 'sketch'
  return null
}

/** Можно ли работать в слое: виден и не заперт */
export const open = (ls: Layers, id: LayerId) => !ls[id].hidden && !ls[id].locked

/** Векторы без скрытых слоёв (или без скрытых и запертых — для выбора мышью) */
export function filterVec(v: Vec, ls: Layers, pickable = false): Vec {
  const ok = (id: LayerId) => !ls[id].hidden && !(pickable && ls[id].locked)
  if (LAYERS.every((l) => ok(l.id))) return v
  return {
    pins: ok('places') ? v.pins : [],
    labels: v.labels.filter((lb) => ok(layerOfLabel(lb))),
    lines: v.lines.filter((l) => ok(layerOfLine(l))),
    sketch: ok('sketch') ? v.sketch : [],
    fords: v.fords,
    realms: v.realms,
  }
}

const KEY = 'vantage-map-layers'
export function loadLayers(): Layers {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Layers> | null
    if (!raw) return DEFAULT_LAYERS
    return Object.fromEntries(LAYERS.map((l) => [l.id, { hidden: !!raw[l.id]?.hidden, locked: !!raw[l.id]?.locked }])) as Layers
  } catch {
    return DEFAULT_LAYERS
  }
}
export function storeLayers(ls: Layers) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ls))
  } catch {
    /* без памяти — слои сбросятся при следующем открытии */
  }
}
