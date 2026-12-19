/**
 * Дорога по дням: погода и случайные встречи на каждый день пути — по сезону, местности и правилам 5e
 * (погода и её последствия — как в Руководстве мастера). Всё от зерна: тот же маршрут и зерно — те же дни,
 * «Перебросить» меняет зерно.
 */
import { rng } from './noise'
import { DIFFICULT, mainTerrain, TERRAIN_LABEL, type DayLeg, type Plan, type Terrain } from './travel'

export type Season = 'spring' | 'summer' | 'autumn' | 'winter'

export const SEASONS: { id: Season; label: string }[] = [
  { id: 'spring', label: 'Весна' },
  { id: 'summer', label: 'Лето' },
  { id: 'autumn', label: 'Осень' },
  { id: 'winter', label: 'Зима' },
]

export type WeatherId = 'clear' | 'cloudy' | 'wind' | 'rain' | 'storm' | 'fog' | 'heat' | 'cold' | 'snow' | 'blizzard'

export interface Weather {
  id: WeatherId
  label: string
  /** что это значит по правилам; пусто — ничего особенного */
  rule: string
}

export const WEATHER: Record<WeatherId, Weather> = {
  clear: { id: 'clear', label: 'Ясно', rule: '' },
  cloudy: { id: 'cloudy', label: 'Пасмурно', rule: '' },
  wind: {
    id: 'wind',
    label: 'Сильный ветер',
    rule: 'Помеха на дальнобойные атаки оружием и Мудрость (Восприятие) на слух; открытый огонь гаснет, полёт без магии — посадка в конце хода.',
  },
  rain: { id: 'rain', label: 'Дождь', rule: 'Местность слабо заслонена: помеха на Мудрость (Восприятие) зрением.' },
  storm: {
    id: 'storm',
    label: 'Ливень с грозой',
    rule: 'Слабо заслонено, помеха на Восприятие зрением и на слух; огонь гаснет. Дороги размыты — мастер может вдвое срезать дневной переход.',
  },
  fog: { id: 'fog', label: 'Туман', rule: 'Местность слабо заслонена; легко сбиться с пути — СЛ навигации +5.' },
  heat: {
    id: 'heat',
    label: 'Сильная жара',
    rule: 'Без питья каждый час — спасбросок Телосложения СЛ 5 (+1 за каждый следующий час), провал — истощение; помеха в средних и тяжёлых доспехах.',
  },
  cold: {
    id: 'cold',
    label: 'Сильный холод',
    rule: 'Без тёплой одежды каждый час — спасбросок Телосложения СЛ 10, провал — истощение.',
  },
  snow: { id: 'snow', label: 'Снегопад', rule: 'Слабо заслонено: помеха на Восприятие зрением; снег — труднопроходимая местность.' },
  blizzard: {
    id: 'blizzard',
    label: 'Буран',
    rule: 'Сильный холод и ветер: спасбросок Телосложения СЛ 10 каждый час без тёплой одежды, видно на 30 футов. Лучше переждать.',
  },
}

type Weights = Partial<Record<WeatherId, number>>

const BY_SEASON: Record<Season, Weights> = {
  spring: { clear: 4, cloudy: 4, rain: 4, wind: 2, fog: 2, storm: 1 },
  summer: { clear: 7, cloudy: 3, rain: 2, storm: 2, wind: 1, heat: 2 },
  autumn: { clear: 3, cloudy: 5, rain: 4, wind: 3, fog: 3, storm: 1 },
  winter: { clear: 3, cloudy: 4, snow: 4, cold: 3, wind: 2, blizzard: 1, fog: 1 },
}

/** Как местность меняет погоду: пустыня сухая и жаркая, горы и снега холодные, болота туманные */
function weightsFor(season: Season, t: Terrain): Weights {
  const w: Weights = { ...BY_SEASON[season] }
  const mul = (id: WeatherId, k: number) => (w[id] = (w[id] ?? 0) * k)
  const add = (id: WeatherId, v: number) => (w[id] = (w[id] ?? 0) + v)
  if (t === 'desert') {
    mul('rain', 0.15)
    mul('storm', 0.2)
    mul('fog', 0)
    mul('snow', 0.2)
    if (season !== 'winter') add('heat', season === 'summer' ? 6 : 2)
    add('wind', 2)
  }
  if (t === 'mountain' || t === 'snow') {
    add('wind', 3)
    add('cold', season === 'summer' ? 1 : 3)
    if (season !== 'summer') add('snow', 3)
    if (season === 'winter') add('blizzard', 2)
    mul('heat', 0)
    // высоко дождь идёт снегом
    if (season !== 'summer') mul('rain', 0.3)
  }
  if (t === 'swamp' || t === 'water') add('fog', 3)
  if (t === 'forest') mul('wind', 0.5)
  return w
}

function pick<T extends string>(w: Partial<Record<T, number>>, r: number): T {
  const entries = (Object.entries(w) as [T, number][]).filter(([, v]) => v > 0)
  const total = entries.reduce((a, [, v]) => a + v, 0)
  let x = r * total
  for (const [k, v] of entries) {
    x -= v
    if (x < 0) return k
  }
  return entries[entries.length - 1][0]
}

/** Встречи по местности: опасность, находка или люди — у мастера будет с чем работать */
export const ENCOUNTERS: Record<Terrain, string[]> = {
  road: [
    'Разбойники перегородили дорогу и требуют «пошлину»',
    'Купеческий обоз со сломанным колесом просит помочь',
    'Патруль стражи проверяет подорожные',
    'Паломники идут к святыне и зовут с собой',
    'Бродячий лудильщик торгует всякой всячиной — и слухами',
    'На обочине — перевёрнутая карета, следы борьбы',
  ],
  open: [
    'Стая волков идёт по следу',
    'Пастух ищет пропавших овец — следы ведут к оврагу',
    'Кентавр-гонец мчится с вестью',
    'Одинокий курган, в склоне — свежий подкоп',
    'Гнездо гиппогрифов на старом дубе',
    'Отряд наёмников возвращается с войны',
  ],
  hills: [
    'Гоблины устроили засаду у перевала',
    'Заброшенная сторожевая башня, на ней свежий флаг',
    'Огр-отшельник предлагает обмен',
    'Пещера, из которой тянет дымом',
    'Камнепад перекрыл тропу — обход или разбор завала',
    'Холм фей: в сумерках слышна музыка',
  ],
  forest: [
    'Стая волков кружит у лагеря',
    'Разбойники с луками в кронах',
    'Раненый охотник просит довести до деревни',
    'Заросшее святилище старых богов',
    'Совомедведь роет землю у тропы',
    'Дриада наблюдает и не пускает рубить деревья',
    'Гигантские пауки затянули тропу паутиной',
  ],
  swamp: [
    'Блуждающие огоньки уводят с гати',
    'Ведьмина хижина на сваях — горит свет',
    'Ящеролюди требуют дань за проход',
    'Гнилая гать проваливается — Ловкость СЛ 12',
    'Утонувший обоз, сундук ещё виден',
    'Гигантская жаба охотится у воды',
  ],
  desert: [
    'Песчаная буря на горизонте — укрытие нужно за час',
    'Караван у высохшего колодца',
    'Мираж: оазис, которого нет — или есть?',
    'Гигантский скорпион под камнями',
    'Руины древнего храма полузасыпаны песком',
    'Кочевники предлагают воду в обмен на вести',
  ],
  snow: [
    'Йети идёт по следам отряда',
    'Замёрзший путник с картой в руке',
    'Лёд трескается — переправа через озеро',
    'Белые волки окружают ночью',
    'Хижина охотников, дверь распахнута',
    'Лавина сходит рядом — Ловкость СЛ 13',
  ],
  mountain: [
    'Гарпии кружат над перевалом',
    'Дварфы-рудокопы закрыли проход',
    'Узкий карниз: Сила (Атлетика) СЛ 12 или верёвка',
    'Логово виверны выше по склону',
    'Камнепад — Ловкость СЛ 13',
    'Монастырь на скале, монахи зовут переждать',
  ],
  water: [
    'Пираты на горизонте',
    'Обломки корабля и выживший на доске',
    'Морской змей проходит под килем',
    'Штиль: день без хода',
    'Русалки поют у рифов',
    'Торговое судно просит сопровождения',
  ],
}

/** Шанс встречи за день: в глуши выше, на дороге ниже; ночёвка в лагере — ещё бросок */
const DANGER: Record<Terrain, number> = { road: 0.15, open: 0.25, hills: 0.3, forest: 0.35, swamp: 0.4, desert: 0.3, snow: 0.3, mountain: 0.35, water: 0.2 }

export interface DayLog {
  day: number
  terrain: Terrain
  km: number
  weather: Weather
  /** встреча днём */
  encounter: string | null
  /** встреча ночью в лагере */
  night: string | null
  /** где отряд к вечеру (доли карты) */
  x: number
  y: number
  /** где ночует: «в «Белой Гавани»», «лагерь: лес»; у последнего дня — пусто */
  where: string
}

export function journey(p: Plan, o: { season: Season; seed: number }): DayLog[] {
  const r = rng(o.seed >>> 0 || 1)
  return p.dayLegs.map((d: DayLeg, k) => {
    const t = mainTerrain(d)
    const weather = WEATHER[pick(weightsFor(o.season, t), r())]
    const table = ENCOUNTERS[t]
    const enc = r() < DANGER[t] ? table[Math.floor(r() * table.length)] : null
    const n = p.nights[k]
    const camp = n && !n.town && n.where !== 'на борту'
    const nightRoll = r()
    const night = camp && nightRoll < DANGER[t] * 0.5 ? table[Math.floor(r() * table.length)] : null
    return { day: d.day, terrain: t, km: d.km, weather, encounter: enc, night, x: d.x, y: d.y, where: n ? n.where : '' }
  })
}

/** «лес, тяжело» — подпись дня */
export const terrainNote = (t: Terrain) => `${TERRAIN_LABEL[t]}${DIFFICULT.has(t) ? ' (труднопроходимо)' : ''}`
