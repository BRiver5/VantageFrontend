/** Шаги «Создать само» по порядку. */
export type GenStep = 'world' | 'climate' | 'rivers' | 'people' | 'articles'
export const GEN_STEPS: { id: GenStep; label: string }[] = [
  { id: 'world', label: 'Мир' },
  { id: 'climate', label: 'Климат и размер' },
  { id: 'rivers', label: 'Реки' },
  { id: 'people', label: 'Жители' },
  { id: 'articles', label: 'Статьи' },
]
/** Шаги, где можно работать по закрашенной области */
export const inScope = (s: GenStep) => s === 'climate' || s === 'rivers' || s === 'people'
