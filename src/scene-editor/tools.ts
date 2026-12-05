/** Список инструментов редактора сцены: подпись, клавиша по умолчанию, значок, группа (рисование / игровое) */
import { DoorOpen, Gem, Globe2, Lamp, MapPin, Mountain, MousePointer2, Route, Shapes, SquareDashed, User, Volume2, Wallpaper, AppWindow } from 'lucide-react'
import type { Tool } from './types'

export const TOOLS: { id: Tool; label: string; key: string; icon: typeof MousePointer2; group: 'art' | 'game' }[] = [
  { id: 'select', label: 'Выбор', key: 'V', icon: MousePointer2, group: 'art' },
  { id: 'object', label: 'Объекты', key: 'O', icon: Shapes, group: 'art' },
  { id: 'wall', label: 'Стены', key: 'W', icon: Wallpaper, group: 'art' },
  { id: 'path', label: 'Пути', key: 'P', icon: Route, group: 'art' },
  { id: 'world', label: 'Мир и биом', key: 'B', icon: Globe2, group: 'art' },
  { id: 'door', label: 'Дверь', key: 'D', icon: DoorOpen, group: 'game' },
  { id: 'window', label: 'Окно', key: 'N', icon: AppWindow, group: 'game' },
  { id: 'light', label: 'Свет', key: 'L', icon: Lamp, group: 'game' },
  { id: 'token', label: 'Жетон', key: 'T', icon: User, group: 'game' },
  { id: 'zone', label: 'Зона', key: 'Z', icon: SquareDashed, group: 'game' },
  { id: 'item', label: 'Находка', key: 'I', icon: Gem, group: 'game' },
  { id: 'note', label: 'Метка', key: 'M', icon: MapPin, group: 'game' },
  { id: 'sound', label: 'Звук', key: 'A', icon: Volume2, group: 'game' },
  { id: 'rules', label: 'Правила местности', key: 'H', icon: Mountain, group: 'game' },
]
