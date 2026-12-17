/** Палитра и форматы чисел статьи «Как считается сложность боя» */
import type { StackPart } from '../guideCharts'

/** Палитра графиков: проверена валидатором на тёмном фоне сайта (#131519) */
export const C1 = '#b88f30'
export const C2 = '#6a93d8'
/** исходы боя — цвета состояний сайта (хорошо → плохо), всегда с подписями */
export const OUTCOMES: StackPart[] = [
  { key: 'clean', label: 'Победа без потерь', color: 'var(--success)' },
  { key: 'win', label: 'Победа с упавшими', color: '#e3b341' },
  { key: 'stall', label: 'Затяжной бой', color: 'var(--silver-1)' },
  { key: 'wipe', label: 'Гибель партии', color: 'var(--danger)' },
]

export const pct = (x: number) => `${Math.round(x * 100)}%`
export const pct1 = (x: number) => `${(x * 100).toLocaleString('ru-RU', { maximumFractionDigits: 1 })}%`
