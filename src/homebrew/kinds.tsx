/** Иконки и подсказки видов своего контента: карточки, меню «Создать», фильтр «Мастерской» */
import { Award, BookOpen, Gem, GitBranch, Globe2, ScrollText, Skull, Sparkles, VenetianMask } from 'lucide-react'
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
}

/** Одна строка под пунктом меню «Создать»: зачем это мастеру */
export const KIND_HINT: Record<HomebrewKind, string> = {
  creature: 'Статблок — сразу в трекер инициативы',
  item: 'Артефакт, который найдут игроки',
  spell: 'Для волшебника или злодея',
  race: 'Народ для конструктора героя',
  subclass: 'Особенности по уровням',
  feat: 'Черта для героя',
  background: 'Навыки, инструменты, умение',
  book: 'Приключение: главы, монстры, добыча',
  setting: 'Вики мира: места, фракции, карта',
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
}
