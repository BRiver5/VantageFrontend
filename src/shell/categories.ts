/**
 * Разделы каталога для меню и нижних вкладок: путь, название, значок.
 */
import { FlaskConical, ScrollText, Star } from 'lucide-react'
import {
  BackgroundsIcon,
  BestiaryIcon,
  ClassesIcon,
  EquipmentIcon,
  FeatsIcon,
  ItemsIcon,
  LanguagesIcon,
  RacesIcon,
  SpellsIcon,
  TermsIcon,
  ToolsIcon,
} from '../ui/SectionIcons'

/* ---------- Разделы каталога ---------- */

export const CATEGORIES = [
  { path: '/classes', label: 'Классы', icon: ClassesIcon },
  { path: '/races', label: 'Расы', icon: RacesIcon },
  { path: '/backgrounds', label: 'Предыстории', icon: BackgroundsIcon },
  { path: '/feats', label: 'Черты', icon: FeatsIcon },
  { path: '/spells', label: 'Заклинания', icon: SpellsIcon },
  { path: '/equipment', label: 'Снаряжение', icon: EquipmentIcon },
  { path: '/items', label: 'Предметы', icon: ItemsIcon },
  { path: '/bestiary', label: 'Бестиарий', icon: BestiaryIcon },
  { path: '/tools', label: 'Инструменты', icon: ToolsIcon },
  { path: '/homebrew', label: 'Своё', icon: FlaskConical },
  { path: '/favorites', label: 'Избранное', icon: Star },
  { path: '/terms', label: 'Термины', icon: TermsIcon },
  { path: '/languages', label: 'Языки', icon: LanguagesIcon },
  { path: '/characters', label: 'Персонажи', icon: ScrollText },
] as const

// «Персонажи» и «Комнаты» — не справочник: у них свои вкладки внизу и пункты в меню
export const CODEX = CATEGORIES.filter((c) => c.path !== '/characters')
