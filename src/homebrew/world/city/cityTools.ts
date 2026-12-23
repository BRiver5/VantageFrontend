/** Карта города: инструменты левой колонки, виды подписей и шаги «Создать само». */
import { Building, MapPin, MousePointer2, Shapes, Type, type LucideIcon } from 'lucide-react'

import type { MapLabelStyle } from '../../../api'
import type { WardKind } from './cityGen'

export type CityTool = 'select' | 'wards' | 'houses' | 'places' | 'label'

export const CITY_TOOLS: { id: CityTool; label: string; icon: LucideIcon; key: string; hint: string }[] = [
  { id: 'select', label: 'Выбор', icon: MousePointer2, key: 'V', hint: 'Щёлкните квартал, ещё раз — дом в нём. Места и подписи можно тащить' },
  { id: 'wards', label: 'Кварталы', icon: Shapes, key: 'B', hint: 'Ведите по плану — кварталы перекрасятся. Правая кнопка вернёт как было' },
  { id: 'houses', label: 'Дома', icon: Building, key: 'X', hint: 'Щёлкните дом или ведите по улице. Правая кнопка возвращает' },
  { id: 'places', label: 'Места', icon: MapPin, key: 'P', hint: 'Щёлкните дом или любую точку плана' },
  { id: 'label', label: 'Подпись', icon: Type, key: 'T', hint: 'Щёлкните, где подписать' },
]

/** Чем красит кисть кварталов */
export type WardBrush = { op: 'ward'; kind: WardKind } | { op: 'density' | 'trees'; value: number }

export type CitySel =
  { kind: 'place'; id: string } | { kind: 'label'; id: string } | { kind: 'ward'; id: string } | { kind: 'house'; id: string; ward: string } | null

export type CityLabelKind = 'street' | 'square' | 'bridge' | 'gate' | 'district' | 'water' | 'text'
/** gen — генератор имён (/api/namegen); размер — для плана в 2000 м */
export const CITY_LABELS: { id: CityLabelKind; label: string; gen: string | null; style: MapLabelStyle; size: number }[] = [
  { id: 'street', label: 'Улица', gen: 'settlements-street', style: 'city', size: 0.9 },
  { id: 'square', label: 'Площадь', gen: 'settlements-square', style: 'city', size: 1.1 },
  { id: 'bridge', label: 'Мост', gen: 'settlements-bridge', style: 'city', size: 0.8 },
  { id: 'gate', label: 'Ворота', gen: 'settlements-gate', style: 'city', size: 0.9 },
  { id: 'district', label: 'Район', gen: 'settlements-district', style: 'region', size: 1.1 },
  { id: 'water', label: 'Вода', gen: 'geography-river', style: 'sea', size: 0.9 },
  { id: 'text', label: 'Свой текст', gen: null, style: 'city', size: 1 },
]

export type CityPanelId = 'generate' | 'view' | 'about' | 'keys'
export type CityStep = 'plan' | 'water' | 'life' | 'places' | 'article'
export const CITY_STEPS: { id: CityStep; label: string }[] = [
  { id: 'plan', label: 'План' },
  { id: 'water', label: 'Вода' },
  { id: 'life', label: 'Чем живёт' },
  { id: 'places', label: 'Места' },
  { id: 'article', label: 'Статья' },
]

/** Что видно в редакторе */
export interface CityShow {
  places: boolean
  labels: boolean
  names: boolean
  ghosts: boolean
}

/** Отметка в браузере: город только что создан с карты мира и ещё не сохранён — откроется населённым */
export const freshKey = (cityId: string) => `vantage.city.fresh.${cityId}`
