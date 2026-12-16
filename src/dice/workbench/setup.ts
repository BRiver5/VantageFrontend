/**
 * Постоянные редактора кубиков: кнопки рельса (инструменты и панели), запрос «телефон»,
 * настройки кисти по умолчанию, сохранённый свет превью, старшая грань кубика.
 */
import { Brush, Eraser, Hash, MousePointer2, PaintBucket, PenLine, Shapes, Sparkles } from 'lucide-react'
import { layoutOf, type Models } from '../design/render'
import { solid, type DieKind, type DiceDesign } from '../design/types'
import { readString } from '../../lib/storage'
import type { Tool, ToolOpts } from './FaceCanvas'
import { STAGES, type Stage } from './stage'

/** Панель правой колонки, которая не инструмент рисования */
export type Panel = 'tool' | 'patterns' | 'numbers' | 'body'

export const RAIL: { id: Tool | Panel; title: string; key: string; icon: typeof Brush }[] = [
  { id: 'select', title: 'Выбор и перемещение', key: 'V', icon: MousePointer2 },
  { id: 'brush', title: 'Кисть', key: 'B', icon: Brush },
  { id: 'eraser', title: 'Ластик', key: 'E', icon: Eraser },
  { id: 'shape', title: 'Фигуры', key: 'S', icon: Shapes },
  { id: 'patterns', title: 'Узоры', key: 'P', icon: Sparkles },
  { id: 'numbers', title: 'Числа', key: 'N', icon: Hash },
  { id: 'glyph', title: 'Нарисовать свой знак числа', key: 'G', icon: PenLine },
  { id: 'body', title: 'Корпус и отделка', key: 'C', icon: PaintBucket },
]
export const PANELS = new Set<string>(['patterns', 'numbers', 'body'])

/** Телефон: узкий экран или телефон боком (низкий экран с пальцем вместо мыши) */
export const PHONE_QUERY = '(max-width: 760px), (pointer: coarse) and (max-height: 560px)'

export const DEFAULT_OPTS: ToolOpts = {
  brush: { size: 0.12, noise: 0, softness: 0, paint: solid('#d8b25a'), mix: null, seed: 1 },
  mode: 'paint',
  blend: 'source-over',
  opacity: 1,
  shape: 'circle',
  fill: null,
  stroke: { paint: solid('#d8b25a'), width: 0.06 },
  symmetry: 'none',
  material: 'paint',
}

export const STAGE_KEY = 'vantage-dice-stage'
export const readStage = (): Stage => {
  const v = readString(STAGE_KEY)
  return (STAGES as readonly string[]).includes(v ?? '') ? (v as Stage) : 'studio'
}

/** Индекс грани с наибольшим числом — её узнают по кубику, с неё и начинаем */
export function topFace(models: Models, die: DieKind, design: DiceDesign): number {
  const faces = layoutOf(models, die, design.dice[die].shape).faces
  return faces.reduce((best, f, i) => (f.value > faces[best].value ? i : best), 0)
}
