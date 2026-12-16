/**
 * Значок звука по его названию и разделу библиотеки. Название — в pad.icon, чтобы кнопка
 * на ширме рисовалась без запроса к библиотеке.
 */
import {
  Anchor,
  AudioLines,
  Axe,
  Beer,
  Bell,
  Bird,
  Bomb,
  BookOpen,
  Bug,
  Castle,
  Church,
  CloudLightning,
  CloudRain,
  Coins,
  Crosshair,
  DoorClosed,
  Dog,
  Droplet,
  Droplets,
  Drum,
  Feather,
  Flame,
  FlaskConical,
  Footprints,
  Ghost,
  Hammer,
  Hand,
  Heart,
  HeartPulse,
  Key,
  Laugh,
  Link,
  Lock,
  Mountain,
  Package,
  Rat,
  Ship,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Sword,
  Swords,
  Trees,
  Users,
  Wand,
  Waves,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react'

const ICONS = {
  Anchor,
  AudioLines,
  Axe,
  Beer,
  Bell,
  Bird,
  Bomb,
  BookOpen,
  Bug,
  Castle,
  Church,
  CloudLightning,
  CloudRain,
  Coins,
  Crosshair,
  DoorClosed,
  Dog,
  Droplet,
  Droplets,
  Drum,
  Feather,
  Flame,
  FlaskConical,
  Footprints,
  Ghost,
  Hammer,
  Hand,
  Heart,
  HeartPulse,
  Key,
  Laugh,
  Link,
  Lock,
  Mountain,
  Package,
  Rat,
  Ship,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Sword,
  Swords,
  Trees,
  Users,
  Wand,
  Waves,
  Wind,
  Zap,
} satisfies Record<string, LucideIcon>
export type SoundIconName = keyof typeof ICONS

/** первое совпадение побеждает: частное — выше общего */
const WORDS: [RegExp, SoundIconName][] = [
  [/кружек|таверн|трактир|приют/, 'Beer'],
  [/смех/, 'Laugh'],
  [/толп|ликован|шёпот|крик/, 'Users'],
  [/шаги/, 'Footprints'],
  [/лук|стрел|арбалет/, 'Crosshair'],
  [/топор/, 'Axe'],
  [/щит|доспех|барьер/, 'Shield'],
  [/меч|клинк/, 'Swords'],
  [/кулак|кнут|падение/, 'Hand'],
  [/рог|набат|гонг|колокол/, 'Bell'],
  [/барабан/, 'Drum'],
  [/взрыв|огненный шар|обвал|землетряс/, 'Bomb'],
  [/молни|гром|гроза|буря/, 'CloudLightning'],
  [/дожд|ливень/, 'CloudRain'],
  [/метел|зимн|лёд/, 'Snowflake'],
  [/ветер|ветр/, 'Wind'],
  [/вулкан/, 'Mountain'],
  [/костёр|очаг|огонь|пожар|факел|камин|кузниц|наковальн/, 'Flame'],
  [/капл|капель/, 'Droplet'],
  [/прибой|морск|озеро|ручей|водопад|под водой|канализ/, 'Waves'],
  [/корабл|порт|шторм|чайк/, 'Ship'],
  [/сверчк|болото|джунгл/, 'Bug'],
  [/лес|луг|роща/, 'Trees'],
  [/пещер|гор/, 'Mountain'],
  [/подземел|темниц|решётк|каменная дверь/, 'Castle'],
  [/храм|церков/, 'Church'],
  [/цеп/, 'Link'],
  [/ловушк|рычаг|замк|замок/, 'Lock'],
  [/ключ/, 'Key'],
  [/двер/, 'DoorClosed'],
  [/монет/, 'Coins'],
  [/сундук/, 'Package'],
  [/зель|пробк|глоток|яд/, 'FlaskConical'],
  [/перо/, 'Feather'],
  [/страниц|свит|бумаг/, 'BookOpen'],
  [/стекл/, 'Sparkles'],
  [/исцелен/, 'Heart'],
  [/сердцебиен/, 'HeartPulse'],
  [/крыс/, 'Rat'],
  [/волк|собак|медвед|конь|лошад/, 'Dog'],
  [/ворон|сов|ястреб|крыль/, 'Bird'],
  [/дракон|чудовищ|гоблин|зомби/, 'Skull'],
  [/призрак|жутк|тишин/, 'Ghost'],
  [/телепорт|магич|заклин|тёмная магия/, 'Wand'],
  [/разряд/, 'Zap'],
]

export function soundIconName(title: string, category = ''): SoundIconName {
  const t = title.toLowerCase()
  for (const [re, name] of WORDS) if (re.test(t)) return name
  if (/Магия/.test(category)) return 'Sparkles'
  if (/Бой/.test(category)) return 'Swords'
  if (/Звери/.test(category)) return 'Bird'
  if (/Чудовища|Мистика/.test(category)) return 'Ghost'
  if (/Люди|Город/.test(category)) return 'Users'
  return 'AudioLines'
}

export const soundIcon = (name: string | null | undefined): LucideIcon => (name && name in ICONS ? ICONS[name as SoundIconName] : AudioLines)

/** «Меч из ножен 2» → «Меч из ножен»: варианты одного звука — одна кнопка */
export const baseTitle = (title: string) => title.replace(/\s+\d+$/, '').trim()

/** раздел библиотеки без «Звуки / »; записи Tabletop Audio — целые сцены */
export const shortCategory = (c: string) => {
  const s = c.replace(/^(Звуки|Атмосфера)\s*\/\s*/, '')
  return s === 'Tabletop Audio' ? 'Сцены' : s
}

/** «Буря: ливень и молнии» → «Буря» */
export const shortTitle = (t: string) => t.split(':')[0].trim()
