/** Иконки и подсказки видов своего контента: карточки, меню «Создать», фильтр «Мастерской» */
import { Award, BookOpen, Gem, GitBranch, Globe2, Pin, ScrollText, Skull, Sparkles, VenetianMask } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { HomebrewKind } from '../api'

export const KIND_ICON: Record<HomebrewKind, LucideIcon> = {
  creature: Skull,
  spell: Sparkles,
  item: Gem,
  race: VenetianMask,
  subclass: GitBranch,
  feat: Award,
  background: ScrollText,
  book: BookOpen,
  setting: Globe2,
  quest: Pin,
}

/** Короткое имя вида — для карт колоды «Создать» и колонки разделов */
export const KIND_SHORT: Record<HomebrewKind, string> = {
  creature: 'Монстр',
  spell: 'Заклинание',
  item: 'Предмет',
  race: 'Раса',
  subclass: 'Подкласс',
  feat: 'Черта',
  background: 'Предыстория',
  book: 'Книга',
  setting: 'Мир',
  quest: 'Задание',
}
