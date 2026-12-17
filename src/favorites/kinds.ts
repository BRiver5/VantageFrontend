/**
 * Избранное: разделы, которые можно отмечать звёздочкой, — подпись, значок и адрес записи.
 */
import { Award, Backpack, BookMarked, Dices, FlaskConical, Gem, Landmark, Skull, Sparkles, Swords, VenetianMask } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/** Разделы, которые можно отмечать звёздочкой: подпись группы и адрес записи */
export const FAVORITE_KINDS: { kind: string; label: string; icon: LucideIcon; href: (id: string) => string }[] = [
  { kind: 'spells', label: 'Заклинания', icon: Sparkles, href: (id) => `/spells/${id}` },
  { kind: 'creatures', label: 'Бестиарий', icon: Skull, href: (id) => `/bestiary/${id}` },
  { kind: 'items', label: 'Магические предметы', icon: Gem, href: (id) => `/items/${id}` },
  { kind: 'equipment', label: 'Снаряжение', icon: Backpack, href: (id) => `/equipment/${id}` },
  { kind: 'feats', label: 'Черты', icon: Award, href: (id) => `/feats/${id}` },
  { kind: 'backgrounds', label: 'Предыстории', icon: Landmark, href: (id) => `/backgrounds/${id}` },
  { kind: 'races', label: 'Расы', icon: VenetianMask, href: (id) => `/races/${id}` },
  { kind: 'classes', label: 'Классы', icon: Swords, href: (id) => `/classes/${id}` },
  { kind: 'terms', label: 'Термины', icon: BookMarked, href: (id) => `/terms/${id}` },
  { kind: 'homebrew', label: 'Своё', icon: FlaskConical, href: (id) => `/homebrew/${id}` },
  { kind: 'generators', label: 'Генераторы', icon: Dices, href: (id) => `/tools/generators/${id}` },
]

export const favoriteKind = (kind: string) => FAVORITE_KINDS.find((k) => k.kind === kind)
