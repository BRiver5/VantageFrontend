/**
 * Не-компоненты панелей редактора кубиков: тёмный оттенок цвета, названия фигур, новый слой-узор,
 * CSS-фон образца краски. Отдельно от .tsx с компонентами — чтобы работала горячая перезагрузка.
 */
import { solid, uid, type Paint, type PatternId, type PatternLayer, type ShapeKind } from '../design/types'

/** Чуть темнее — второй цвет градиента по умолчанию */
export function shade(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  const c = (s: number) => Math.round(((n >> s) & 255) * 0.45)
  return `#${((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, '0')}`
}

export const SHAPE_TITLES: Record<ShapeKind, string> = {
  circle: 'Круг',
  ring: 'Кольцо',
  triangle: 'Треугольник',
  square: 'Квадрат',
  diamond: 'Ромб',
  pentagon: 'Пятиугольник',
  hexagon: 'Шестиугольник',
  star: 'Звезда',
  cross: 'Крест',
  crescent: 'Полумесяц',
  line: 'Линия',
  arc: 'Дуга',
  rect: 'Прямоугольник',
}

export function newPattern(pattern: PatternId): PatternLayer {
  const dense = pattern === 'deco-fan' || pattern === 'dwarf-hexes' || pattern === 'deco-chevron'
  return {
    id: uid(),
    t: 'pattern',
    pattern,
    paint: solid('#d8b25a'),
    width: dense ? 0.03 : 0.05,
    density: 2,
    inset: pattern.startsWith('dwarf') || pattern === 'deco-steps' || pattern === 'elf-filigree' ? 0.1 : 0,
    rot: 0,
    seed: Math.floor(Math.random() * 1e9),
    mode: 'paint',
    blend: 'source-over',
    opacity: 1,
  }
}

/** CSS-фон для образца краски (корпус в списке наборов) */
export function paintCss(p: Paint): string {
  if (p.kind === 'solid') return p.color
  const stops = p.stops.map((s) => `${s.color} ${Math.round(s.at * 100)}%`).join(', ')
  return p.kind === 'linear' ? `linear-gradient(${90 - p.angle}deg, ${stops})` : `radial-gradient(circle, ${stops})`
}
