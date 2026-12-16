/**
 * Пресеты звука: пакет музыки + атмосфера к нему (таверна — гомон, камин, стаканы).
 * Название, значок и атмосферу отдаёт сервер (app/music/names.py); старые английские названия — запасной путь.
 */
import {
  Anchor,
  Armchair,
  Beer,
  Building2,
  Castle,
  Cross,
  DoorOpen,
  Flower2,
  Hammer,
  Home,
  Landmark,
  Moon,
  Mountain,
  Music2,
  Orbit,
  Pickaxe,
  Skull,
  Sprout,
  Sun,
  Tornado,
  Trees,
  TreePine,
  Waves,
  Wheat,
  type LucideIcon,
} from 'lucide-react'

export type Preset = { title: string; icon: LucideIcon; mix?: string; order: number }

/** значки пресетов: сервер называет их по имени lucide (app/music/names.py) */
const ICONS: Record<string, LucideIcon> = {
  Anchor,
  Armchair,
  Beer,
  Building2,
  Castle,
  Cross,
  DoorOpen,
  Flower2,
  Hammer,
  Home,
  Landmark,
  Moon,
  Mountain,
  Orbit,
  Pickaxe,
  Skull,
  Sprout,
  Sun,
  Tornado,
  Trees,
  TreePine,
  Waves,
  Wheat,
}

/** пока сервер не переименовал пакеты (миграция 0005): английское название → русское, значок, атмосфера */
const LEGACY: Record<string, [string, string, string?]> = {
  Tavern: ['Таверна', 'Beer', 'Таверна'],
  City: ['Город', 'Building2'],
  Town: ['Городок', 'Landmark'],
  Village: ['Деревня', 'Home'],
  'Dark Streets': ['Тёмные улочки', 'Moon'],
  Nook: ['Уютный угол', 'Armchair'],
  Garden: ['Сад', 'Flower2'],
  Plains: ['Равнины', 'Wheat'],
  Springvale: ['Весенняя долина', 'Sprout', 'Лес днём'],
  Forest: ['Лес', 'TreePine', 'Лес днём'],
  'Ancient Grove': ['Древняя роща', 'Trees', 'Лес днём'],
  Swamp: ['Болото', 'Waves', 'Ночь в лесу'],
  Graveyard: ['Кладбище', 'Cross', 'Ночь в лесу'],
  Mountains: ['Горы', 'Mountain'],
  'Dwarven Kingdom': ['Гномье царство', 'Hammer', 'Пещера'],
  Cave: ['Пещера', 'Pickaxe', 'Пещера'],
  'Dungeon Entrance': ['Вход в подземелье', 'DoorOpen', 'Подземелье'],
  'Dungeon Corridors': ['Подземелье', 'Castle', 'Подземелье'],
  'Dungeon Lair': ['Логово', 'Skull', 'Подземелье'],
  Desert: ['Пустыня', 'Sun'],
  'Shipwreck Cove': ['Бухта', 'Anchor', 'Морской берег'],
  Maelstrom: ['Шторм', 'Tornado', 'Шторм на корабле'],
  'Deep Space': ['Космос', 'Orbit'],
}
const LEGACY_ORDER = Object.keys(LEGACY)

type PackLike = { title: string; icon?: string | null; atmosphere?: string | null }

export function presetOf(pack: PackLike): Preset {
  const old = LEGACY[pack.title]
  const icon = (pack.icon && ICONS[pack.icon]) || (old && ICONS[old[1]]) || Music2
  const at = LEGACY_ORDER.indexOf(pack.title)
  return { title: old ? old[0] : pack.title, icon, mix: pack.atmosphere ?? old?.[2], order: at < 0 ? LEGACY_ORDER.length : at }
}

/** атмосферы, которые уже входят в какой-то пресет */
export const presetMixes = (packs: readonly PackLike[]) => new Set(packs.flatMap((p) => presetOf(p).mix ?? []))
