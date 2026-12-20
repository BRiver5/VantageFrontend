/** Готовые наборы-заготовки: открываются на столе и правятся как свои */
import type { DiceDesign } from './types'
import { artificer, barbarian, bard, cleric, druid, fighter, monk, paladin, ranger, rogue, sakura, sorcerer, warlockEye, wizard } from './sets/classes'
import { alchemist, bloodHunter, crystalHeart, dragonEye, grove, liquidChrome, phoenix, prism, ruby, undyingSoul } from './sets/special'

export const PRESETS: { id: string; title: string; make: () => DiceDesign; admin?: boolean; secret?: boolean }[] = [
  { id: 'barbarian', title: 'Ярость варвара', make: barbarian },
  { id: 'wizard', title: 'Аркана волшебника', make: wizard },
  { id: 'bard', title: 'Вишнёвая баллада', make: bard },
  { id: 'rogue', title: 'Тень в переулке', make: rogue },
  { id: 'monk', title: 'Шафрановый храм', make: monk },
  { id: 'warlock', title: 'Око бездны', make: warlockEye },
  { id: 'fighter', title: 'Щит и сталь', make: fighter },
  { id: 'druid', title: 'Сердце рощи', make: druid },
  { id: 'cleric', title: 'Свет веры', make: cleric },
  { id: 'paladin', title: 'Клятва света', make: paladin },
  { id: 'ranger', title: 'Тропа следопыта', make: ranger },
  { id: 'sorcerer', title: 'Дикая искра', make: sorcerer },
  { id: 'artificer', title: 'Механизм изобретателя', make: artificer },
  { id: 'blood-hunter', title: 'Клятва крови', make: bloodHunter },
  { id: 'alchemist', title: 'Ядовитая колба', make: alchemist },
  { id: 'undying-soul', title: 'Блуждающий огонёк', make: undyingSoul },
  { id: 'liquid-chrome', title: 'Жидкий хром', make: liquidChrome, admin: true },
  { id: 'sakura', title: 'Сакура', make: sakura, admin: true },
  // секретный: в редакторе не показывается никому, даже админу
  { id: 'phoenix', title: 'Феникс', make: phoenix, secret: true },
  { id: 'prism', title: 'Призма', make: prism, secret: true },
  { id: 'dragon-eye', title: 'Глаз дракона', make: dragonEye, secret: true },
  { id: 'ruby', title: 'Лунный рубин', make: ruby, secret: true },
  { id: 'grove', title: 'Корни древа', make: grove, secret: true },
  { id: 'crystal', title: 'Хрусталь', make: crystalHeart, admin: true },
]
