/**
 * Инструменты редактора сцены: подпись, клавиша по умолчанию, значок, группа.
 * art — рисование, всегда на виду в колонке слева; game — игровое, спрятано в меню «Игровое» той же колонки.
 */
import { DoorOpen, Gem, Globe2, House, Lamp, MapPin, Mountain, MountainSnow, MousePointer2, Route, Shapes, SquareDashed, User, Volume2, Wallpaper, AppWindow, Waves } from 'lucide-react'
import type { Tool } from './types'

export type ToolDef = { id: Tool; label: string; key: string; icon: typeof MousePointer2; group: 'art' | 'game' }

export const TOOLS: ToolDef[] = [
  { id: 'select', label: 'Выбор', key: 'V', icon: MousePointer2, group: 'art' },
  { id: 'object', label: 'Объекты', key: 'O', icon: Shapes, group: 'art' },
  { id: 'wall', label: 'Стены', key: 'W', icon: Wallpaper, group: 'art' },
  { id: 'path', label: 'Пути', key: 'P', icon: Route, group: 'art' },
  { id: 'relief', label: 'Рельеф: утёсы', key: 'U', icon: MountainSnow, group: 'art' },
  { id: 'water', label: 'Вода', key: 'G', icon: Waves, group: 'art' },
  { id: 'room', label: 'Помещения: крыша над стенами', key: 'F', icon: House, group: 'art' },
  { id: 'light', label: 'Свет', key: 'L', icon: Lamp, group: 'art' },
  { id: 'world', label: 'Мир и биом', key: 'B', icon: Globe2, group: 'art' },
  { id: 'door', label: 'Дверь', key: 'D', icon: DoorOpen, group: 'game' },
  { id: 'window', label: 'Окно', key: 'N', icon: AppWindow, group: 'game' },
  { id: 'token', label: 'Жетон', key: 'T', icon: User, group: 'game' },
  { id: 'zone', label: 'Зона', key: 'Z', icon: SquareDashed, group: 'game' },
  { id: 'item', label: 'Находка', key: 'I', icon: Gem, group: 'game' },
  { id: 'note', label: 'Метка', key: 'M', icon: MapPin, group: 'game' },
  { id: 'sound', label: 'Звук', key: 'A', icon: Volume2, group: 'game' },
  { id: 'rules', label: 'Правила местности', key: 'H', icon: Mountain, group: 'game' },
]

export const ART_TOOLS = TOOLS.filter((t) => t.group === 'art')
export const GAME_TOOLS = TOOLS.filter((t) => t.group === 'game')
