/**
 * Избранное: разделы, которые можно отмечать звёздочкой, — подпись, значок и адрес записи.
 */
import { Dices, FlaskConical } from 'lucide-react'
import { BackgroundsIcon, BestiaryIcon, ClassesIcon, EquipmentIcon, FeatsIcon, ItemsIcon, RacesIcon, SpellsIcon, TermsIcon } from '../ui/SectionIcons'
import type { LucideIcon } from 'lucide-react'

/** Разделы, которые можно отмечать звёздочкой: подпись группы и адрес записи */
export const FAVORITE_KINDS: { kind: string; label: string; icon: LucideIcon; href: (id: string) => string }[] = [
  { kind: 'spells', label: 'Заклинания', icon: SpellsIcon, href: (id) => `/spells/${id}` },
  { kind: 'creatures', label: 'Бестиарий', icon: BestiaryIcon, href: (id) => `/bestiary/${id}` },
  { kind: 'items', label: 'Магические предметы', icon: ItemsIcon, href: (id) => `/items/${id}` },
  { kind: 'equipment', label: 'Снаряжение', icon: EquipmentIcon, href: (id) => `/equipment/${id}` },
  { kind: 'feats', label: 'Черты', icon: FeatsIcon, href: (id) => `/feats/${id}` },
  { kind: 'backgrounds', label: 'Предыстории', icon: BackgroundsIcon, href: (id) => `/backgrounds/${id}` },
  { kind: 'races', label: 'Расы', icon: RacesIcon, href: (id) => `/races/${id}` },
  { kind: 'classes', label: 'Классы', icon: ClassesIcon, href: (id) => `/classes/${id}` },
  { kind: 'terms', label: 'Термины', icon: TermsIcon, href: (id) => `/terms/${id}` },
  { kind: 'homebrew', label: 'Своё', icon: FlaskConical, href: (id) => `/homebrew/${id}` },
  { kind: 'generators', label: 'Генераторы', icon: Dices, href: (id) => `/tools/generators/${id}` },
]

export const favoriteKind = (kind: string) => FAVORITE_KINDS.find((k) => k.kind === kind)
