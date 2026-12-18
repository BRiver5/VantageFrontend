/** Что за подпись ставят на карту: меню у курсора перед созданием — вид шрифта и генератор названия. */
import { Building2, Crown, Droplets, Map as MapIcon, Mountain, Sun, TreePalm, Trees, Waves, type LucideIcon } from 'lucide-react'
import type { MapLabelStyle } from '../../../api'

export interface LabelKind {
  id: string
  label: string
  style: MapLabelStyle
  /** генератор имён (/api/namegen) */
  gen: string
  icon: LucideIcon
  /** если генератор не ответил */
  fallback: string
  /** множитель размера: озеро мельче моря */
  size?: number
}

export const LABEL_KINDS: LabelKind[] = [
  { id: 'kingdom', label: 'Королевство', style: 'realm', gen: 'geography-kingdom', icon: Crown, fallback: 'Королевство' },
  { id: 'region', label: 'Область', style: 'region', gen: 'geography-region', icon: MapIcon, fallback: 'Область' },
  { id: 'sea', label: 'Море', style: 'sea', gen: 'geography-sea', icon: Waves, fallback: 'Море' },
  { id: 'lake', label: 'Озеро', style: 'sea', gen: 'geography-lake', icon: Droplets, fallback: 'Озеро', size: 0.7 },
  { id: 'river', label: 'Река', style: 'sea', gen: 'geography-river', icon: Waves, fallback: 'Река', size: 0.6 },
  { id: 'range', label: 'Горы', style: 'mountains', gen: 'geography-range', icon: Mountain, fallback: 'Горы' },
  { id: 'forest', label: 'Лес', style: 'forest', gen: 'geography-forest', icon: Trees, fallback: 'Лес' },
  { id: 'desert', label: 'Пустыня', style: 'region', gen: 'geography-desert', icon: Sun, fallback: 'Пустыня', size: 0.9 },
  { id: 'swamp', label: 'Болото', style: 'region', gen: 'geography-swamp', icon: Droplets, fallback: 'Болото', size: 0.75 },
  { id: 'island', label: 'Остров', style: 'region', gen: 'geography-island', icon: TreePalm, fallback: 'Остров', size: 0.8 },
  { id: 'city', label: 'Город', style: 'city', gen: 'settlements-city', icon: Building2, fallback: 'Город' },
]
