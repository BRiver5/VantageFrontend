/**
 * Генераторы для мастера: имена, НИП, таверны. Всё в браузере, всё оригинальное.
 * Каждая функция принимает rng (по умолчанию Math.random) — в тестах подставляется
 * сидированный генератор, и результат детерминирован.
 */

export type Rng = () => number

/** Сидированный ГПСЧ mulberry32: [0, 1) */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function pick<T>(list: readonly T[], rng: Rng = Math.random): T {
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))]
}

function int(min: number, max: number, rng: Rng): number {
  return min + Math.min(max - min, Math.floor(rng() * (max - min + 1)))
}

/** n разных элементов списка (или все, если их меньше) */
function pickSome<T>(list: readonly T[], n: number, rng: Rng): T[] {
  const pool = [...list]
  const out: T[] = []
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0])
  return out
}

/* ============================================================
   Род и согласование
   ============================================================ */

export type Sex = 'm' | 'f'
export type GenderChoice = Sex | 'any'
export type NounGender = 'm' | 'f' | 'n'

/** Строка, одинаковая для обоих полов, или пара [мужская, женская] */
type Gendered = string | readonly [string, string]
const bySex = (v: Gendered, sex: Sex) => (typeof v === 'string' ? v : v[sex === 'm' ? 0 : 1])

export function resolveSex(choice: GenderChoice, rng: Rng = Math.random): Sex {
  return choice === 'any' ? (rng() < 0.5 ? 'm' : 'f') : choice
}

/** Полное прилагательное мужского рода (-ый/-ой/-ий) → нужный род */
export function agree(adjM: string, gender: NounGender): string {
  if (gender === 'm') return adjM
  const stem = adjM.slice(0, -2)
  const end = adjM.slice(-2)
  const last = stem.slice(-1).toLowerCase()
  if (end === 'ий') {
    if ('гкх'.includes(last)) return stem + (gender === 'f' ? 'ая' : 'ое')
    if ('жшщч'.includes(last)) return stem + (gender === 'f' ? 'ая' : 'ее')
    return stem + (gender === 'f' ? 'яя' : 'ее') // мягкие: синий, последний
  }
  return stem + (gender === 'f' ? 'ая' : 'ое')
}

export interface Noun {
  w: string
  g: NounGender
}

/** «Прилагательное Существительное» с согласованием по роду */
export function phrase(adjM: string, noun: Noun): string {
  return `${agree(adjM, noun.g)} ${noun.w}`
}

/* ============================================================
   Фильтр неудачных сочетаний
   ============================================================ */

/** Подстроки, которые не должны случайно сложиться в имени (сравнение без регистра, ё → е) */
export const BLOCKLIST = [
  'хуй', 'хуе', 'хуя', 'хер', 'пизд', 'бля', 'еба', 'ебу', 'ебл', 'еби', 'ебн', 'муда', 'мудо', 'сука', 'суки', 'сучк',
  'жоп', 'говн', 'дерьм', 'срак', 'сран', 'ссак', 'перд', 'пердь', 'залуп', 'шлюх', 'гондон', 'гандон', 'дроч',
  'манд', 'пидо', 'пидр', 'педик', 'член', 'секс', 'пися', 'писю', 'кака', 'блев', 'тупиц', 'дебил', 'идиот', 'урод',
  'лох', 'чмо', 'дурак', 'дура', 'кал', 'гов',
]

export function isBlocked(word: string): boolean {
  const s = word.toLowerCase().replace(/ё/g, 'е')
  return BLOCKLIST.some((b) => s.includes(b))
}

const VOWELS = 'аеёиоуыэюя'

/** Имя выглядит произносимым: без гласных/согласных «завалов», повторов и стоп-слов */
export function isPronounceable(name: string): boolean {
  const s = name.toLowerCase()
  if (s.length < 3 || s.length > 13) return false
  if ('ьъйы'.includes(s[0])) return false
  let vowels = 0
  let consonants = 0
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (i >= 2 && ch === s[i - 1] && ch === s[i - 2]) return false
    if (VOWELS.includes(ch)) {
      if (i > 0 && s[i - 1] === ch) return false // «аа», «ии»
      vowels++
      consonants = 0
      if (vowels >= 3) return false
    } else if (ch === 'ь' || ch === 'ъ') {
      if (i > 0 && 'ьъй'.includes(s[i - 1])) return false
    } else {
      consonants++
      vowels = 0
      if (consonants >= 4) return false
    }
  }
  // один и тот же слог дважды подряд («хильхильд») — некрасиво
  for (let i = 0; i + 3 <= s.length; i++) if (s.indexOf(s.slice(i, i + 3), i + 3) !== -1) return false
  return !isBlocked(s)
}

/* ============================================================
   Имена
   ============================================================ */

export type People = 'human' | 'elf' | 'dwarf' | 'halfling' | 'gnome' | 'orc' | 'tiefling' | 'dragonborn'

interface Syllables {
  pre: readonly string[]
  mid: readonly string[]
  suf: readonly string[]
}

interface PeopleDef {
  label: string
  /** вероятность вставить средний слог */
  midChance: number
  m: Syllables
  f: Syllables
  /** фамилия / клан / прозвище — уже в том виде, как пишется после имени */
  family: (sex: Sex, rng: Rng) => string
}

const compound = (a: readonly string[], b: readonly string[], rng: Rng) => {
  for (let i = 0; i < 20; i++) {
    const w = pick(a, rng) + pick(b, rng)
    if (!isBlocked(w) && !w.toLowerCase().slice(0, -2).includes(w.slice(-3))) return w
  }
  return pick(a, rng) + pick(b, rng)
}

const HALFLING_ADJ = ['Тёплый', 'Сытый', 'Медовый', 'Зелёный', 'Круглый', 'Мягкий', 'Ленивый', 'Пушистый', 'Добрый', 'Сладкий', 'Свежий', 'Тихий']
const HALFLING_NOUNS: Noun[] = [
  { w: 'Нора', g: 'f' }, { w: 'Холм', g: 'm' }, { w: 'Котёл', g: 'm' }, { w: 'Кружка', g: 'f' },
  { w: 'Окошко', g: 'n' }, { w: 'Пирог', g: 'm' }, { w: 'Тропка', g: 'f' }, { w: 'Луг', g: 'm' },
  { w: 'Крыльцо', g: 'n' }, { w: 'Грядка', g: 'f' }, { w: 'Сено', g: 'n' }, { w: 'Очаг', g: 'm' },
]
const ORC_EPITHETS = ['Свирепый', 'Хромой', 'Беспощадный', 'Красноглазый', 'Громкий', 'Неспящий', 'Щербатый', 'Железнорукий', 'Седой', 'Быстрый', 'Тихий', 'Однорогий', 'Бешеный', 'Последний']
const TIEFLING_VIRTUES = ['Пепел', 'Надежда', 'Тоска', 'Песнь', 'Отрада', 'Вера', 'Шрам', 'Полночь', 'Искра', 'Стойкость', 'Завет', 'Тишина', 'Жажда', 'Милость', 'Скорбь']

export const PEOPLES: Record<People, PeopleDef> = {
  human: {
    label: 'Человек',
    midChance: 0.15,
    m: {
      pre: ['Бор', 'Вел', 'Гор', 'Рад', 'Ал', 'Ми', 'Ост', 'Свят', 'Тар', 'Яр', 'Вол', 'Степ', 'Кир', 'Мар', 'Ро', 'Бран', 'Дем', 'Лев', 'Тим'],
      mid: ['ри', 'до', 'ве', 'ла'],
      suf: ['ислав', 'омир', 'ан', 'ен', 'ар', 'ик', 'ош', 'им', 'ей', 'ин', 'од', 'ер', 'ет', 'ольд'],
    },
    f: {
      pre: ['Бо', 'Ве', 'Го', 'Да', 'Ла', 'Ми', 'Ра', 'Све', 'Та', 'Яр', 'Ле', 'Мар', 'Ро', 'Ан', 'Эл', 'Ки', 'Ва', 'Не'],
      mid: ['ри', 'ле', 'до'],
      suf: ['слава', 'мира', 'на', 'ина', 'ена', 'ара', 'ета', 'ица', 'ея', 'ия', 'ора', 'ана', 'ольда'],
    },
    family: (sex, rng) => {
      if (rng() < 0.3) return 'из ' + pick(['Ольхового Брода', 'Серой Пристани', 'Трёх Мельниц', 'Ковыльной Пади', 'Медвежьего Лога', 'Северных Ворот', 'Кривой Балки', 'Соляного Тракта'], rng)
      const stem = pick(['Ковыл', 'Ольх', 'Сокол', 'Мельник', 'Бондар', 'Ясен', 'Курган', 'Камыш', 'Терн', 'Брод', 'Вереск', 'Ветл', 'Жаворонк', 'Плотник'], rng)
      return stem + (sex === 'm' ? 'ов' : 'ова')
    },
  },
  elf: {
    label: 'Эльф',
    midChance: 0.45,
    m: {
      pre: ['Аэ', 'Эл', 'Ла', 'Ил', 'Фа', 'Се', 'Тал', 'Ри', 'Ке', 'Ве', 'Ан', 'Ми', 'Эр', 'Сил'],
      mid: ['ла', 'ри', 'лен', 'фи', 'на', 'ре', 'ли'],
      suf: ['ндор', 'рил', 'линор', 'ион', 'эль', 'ас', 'ит', 'ран', 'вин', 'риэн', 'тар', 'дил'],
    },
    f: {
      pre: ['Аэ', 'Эл', 'Ла', 'Ил', 'Фа', 'Се', 'Ти', 'Ри', 'Ке', 'Ве', 'Ан', 'Ми', 'Ни', 'Сил'],
      mid: ['ла', 'ри', 'фи', 'на', 'ре', 'ли', 'ве'],
      suf: ['ниэль', 'риэль', 'лия', 'энна', 'ара', 'вэн', 'исса', 'ира', 'этта', 'эль', 'ндра', 'риса'],
    },
    family: (_sex, rng) =>
      compound(
        ['Луно', 'Звездо', 'Росо', 'Сребро', 'Тихо', 'Ясно', 'Ветро', 'Злато', 'Ночно', 'Листо'],
        ['лист', 'крон', 'свет', 'струй', 'цвет', 'шёпот', 'тень', 'вей', 'брег', 'плёт'],
        rng,
      ),
  },
  dwarf: {
    label: 'Дварф',
    midChance: 0.1,
    m: {
      pre: ['Бор', 'Даг', 'Гим', 'Тор', 'Бруд', 'Хар', 'Гром', 'Бал', 'Кил', 'Тург', 'Ор', 'Ульф', 'Ран', 'Фрег', 'Дунн'],
      mid: ['го', 'ра', 'ду'],
      suf: ['ин', 'ак', 'рим', 'дек', 'грим', 'бар', 'ур', 'ан', 'ок', 'гар', 'ден', 'нар'],
    },
    f: {
      pre: ['Хиль', 'Бри', 'Дис', 'Тор', 'Гун', 'Ва', 'Ер', 'Ауд', 'Хель', 'Ри', 'Ке', 'Сиг'],
      mid: ['ра', 'ве'],
      suf: ['да', 'на', 'ва', 'грид', 'мира', 'ла', 'ра', 'хильд', 'дис', 'рун', 'гит'],
    },
    family: (_sex, rng) =>
      'из клана ' +
      compound(
        ['Камне', 'Железно', 'Медно', 'Угле', 'Горно', 'Крепко', 'Рудо', 'Молото', 'Гранито', 'Стале', 'Глыбо'],
        ['борот', 'бород', 'грыз', 'лом', 'щит', 'рук', 'бой', 'дел', 'кров', 'ков', 'плав'],
        rng,
      ),
  },
  halfling: {
    label: 'Полурослик',
    midChance: 0.15,
    m: {
      pre: ['Бил', 'Пер', 'Мер', 'Тоб', 'Ло', 'Фил', 'Сэм', 'Ро', 'Мил', 'Дод', 'Кол', 'Вил', 'Хэм'],
      mid: ['ли', 'бо', 'ри'],
      suf: ['ко', 'бо', 'ри', 'лин', 'си', 'фред', 'ли', 'ди', 'мон', 'ти', 'вин'],
    },
    f: {
      pre: ['Ро', 'Ли', 'Ма', 'Бел', 'Ди', 'Мэ', 'По', 'Ти', 'Ка', 'Фи', 'Ле', 'Мо'],
      mid: ['ли', 'ри'],
      suf: ['зи', 'ла', 'рин', 'лина', 'ни', 'бель', 'ри', 'ппи', 'мия', 'тта', 'рис'],
    },
    family: (_sex, rng) => phrase(pick(HALFLING_ADJ, rng), pick(HALFLING_NOUNS, rng)),
  },
  gnome: {
    label: 'Гном',
    midChance: 0.25,
    m: {
      pre: ['Зим', 'Бим', 'Фиц', 'Ник', 'Тик', 'Олл', 'Ворт', 'Гим', 'Брим', 'Дим', 'Пип', 'Фен'],
      mid: ['бле', 'ли', 'до', 'ки'],
      suf: ['бл', 'ик', 'блок', 'ли', 'вин', 'ус', 'икс', 'бер', 'кус', 'вик', 'ни'],
    },
    f: {
      pre: ['Ни', 'Ли', 'Зи', 'Бри', 'Ке', 'Ор', 'Ми', 'Ве', 'Фен', 'Тин', 'Пип'],
      mid: ['ли', 'ки', 'ве'],
      suf: ['мми', 'бби', 'ла', 'на', 'сса', 'лия', 'тти', 'ппа', 'ви', 'ринн'],
    },
    family: (_sex, rng) =>
      compound(
        ['Искро', 'Шестерне', 'Винто', 'Пружино', 'Свисто', 'Звоно', 'Колёсо', 'Огне', 'Медно', 'Стекло'],
        ['вёрт', 'хват', 'крут', 'щёлк', 'чих', 'скок', 'дуй', 'звон', 'мах'],
        rng,
      ),
  },
  orc: {
    label: 'Полуорк / орк',
    midChance: 0.1,
    m: {
      pre: ['Гро', 'Ург', 'Каз', 'Мор', 'Шаг', 'Дру', 'Тар', 'Зуг', 'Гор', 'Рок', 'Бруг', 'Нар', 'Хаг'],
      mid: ['га', 'ру'],
      suf: ['аш', 'ук', 'рак', 'гаш', 'ог', 'ар', 'муг', 'душ', 'баз', 'ронг', 'зар', 'тух'],
    },
    f: {
      pre: ['Ша', 'Ург', 'Ба', 'Ко', 'Ми', 'Гро', 'Зу', 'Ве', 'Ар', 'Ен', 'Хо', 'Гру'],
      mid: ['га', 'ру'],
      suf: ['ла', 'рша', 'гра', 'ка', 'на', 'рга', 'ха', 'та', 'ва', 'зна', 'ггу'],
    },
    family: (sex, rng) => agree(pick(ORC_EPITHETS, rng), sex),
  },
  tiefling: {
    label: 'Тифлинг',
    midChance: 0.35,
    m: {
      pre: ['Ак', 'Мал', 'Зар', 'Ка', 'Ам', 'Да', 'Мор', 'Ле', 'Ор', 'Баль', 'Ве', 'Аз', 'Сей'],
      mid: ['ме', 'ри', 'за', 'ка', 'мо'],
      suf: ['кай', 'ос', 'ион', 'рот', 'зар', 'мон', 'ет', 'ак', 'ис', 'фер', 'мир'],
    },
    f: {
      pre: ['Ак', 'Ли', 'Ни', 'Зе', 'Ка', 'Ори', 'Бри', 'Ма', 'Ре', 'Ан', 'Се', 'Ве'],
      mid: ['ме', 'ри', 'за', 'ли'],
      suf: ['ра', 'та', 'зира', 'ния', 'кис', 'мея', 'лит', 'рия', 'ва', 'стра', 'сса'],
    },
    family: (_sex, rng) => `по прозвищу ${pick(TIEFLING_VIRTUES, rng)}`,
  },
  dragonborn: {
    label: 'Драконорождённый',
    midChance: 0.2,
    m: {
      pre: ['Ар', 'Бал', 'Дра', 'Кор', 'Кри', 'Мех', 'Нар', 'Ро', 'Шам', 'Тор', 'Вар', 'Зен'],
      mid: ['ка', 'ра', 'до'],
      suf: ['жан', 'дар', 'ас', 'хан', 'кул', 'отар', 'ин', 'зар', 'ракс', 'гос', 'тек'],
    },
    f: {
      pre: ['Ак', 'Би', 'Дай', 'Фар', 'Хар', 'Кай', 'Мис', 'Сул', 'Та', 'Ур', 'Зо', 'Не'],
      mid: ['ри', 'са', 'ла'],
      suf: ['ра', 'ри', 'ша', 'нна', 'риль', 'ва', 'зия', 'лин', 'мира', 'дра', 'тис'],
    },
    family: (_sex, rng) => {
      const clan = pick(['Кел', 'Дар', 'Ир', 'Ок', 'Шан', 'Вим', 'Тар', 'Яр', 'Зор', 'Мет'], rng) + (rng() < 0.6 ? pick(['ре', 'а', 'и', 'о'], rng) : '') + pick(['дакс', 'ниш', 'торн', 'вис', 'рах', 'дем', 'жал', 'кет'], rng)
      return `из клана ${clan}`
    },
  },
}

export const PEOPLE_KEYS = Object.keys(PEOPLES) as People[]

export interface GeneratedName {
  people: People
  sex: Sex
  given: string
  /** фамилия/клан/прозвище, '' если не просили */
  family: string
  full: string
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()

/** Одно личное имя из слогов народа */
export function givenName(people: People, sex: Sex, rng: Rng = Math.random): string {
  const def = PEOPLES[people]
  const syl = def[sex]
  let last = ''
  for (let i = 0; i < 40; i++) {
    const mid = rng() < def.midChance ? pick(syl.mid, rng) : ''
    last = capitalize(pick(syl.pre, rng) + mid + pick(syl.suf, rng))
    if (isPronounceable(last)) return last
  }
  // практически недостижимо, но имя всё равно нужно — берём первые слоги без середины
  return capitalize(syl.pre[0] + syl.suf[0])
}

export function generateName(
  people: People,
  gender: GenderChoice,
  rng: Rng = Math.random,
  withFamily = true,
): GeneratedName {
  const sex = resolveSex(gender, rng)
  const given = givenName(people, sex, rng)
  const family = withFamily ? PEOPLES[people].family(sex, rng) : ''
  return { people, sex, given, family, full: family ? `${given} ${family}` : given }
}

/** count разных имён (по возможности без повторов) */
export function generateNames(
  people: People,
  gender: GenderChoice,
  count = 10,
  rng: Rng = Math.random,
  withFamily = true,
): GeneratedName[] {
  const out: GeneratedName[] = []
  const seen = new Set<string>()
  for (let i = 0; i < count * 8 && out.length < count; i++) {
    const n = generateName(people, gender, rng, withFamily)
    if (seen.has(n.given)) continue
    seen.add(n.given)
    out.push(n)
  }
  while (out.length < count) out.push(generateName(people, gender, rng, withFamily))
  return out
}

/* ============================================================
   НИП
   ============================================================ */

const OCCUPATIONS: Gendered[] = [
  'кузнец', ['трактирщик', 'трактирщица'], ['стражник', 'стражница'], ['травник', 'травница'], ['рыбак', 'рыбачка'],
  'писарь', ['лодочник', 'лодочница'], 'пекарь', 'гонец', 'скорняк', ['ростовщик', 'ростовщица'],
  ['бродячий жрец', 'бродячая жрица'], ['гробовщик', 'гробовщица'], 'конюх', 'картограф', ['контрабандист', 'контрабандистка'],
  ['ткач', 'ткачиха'], ['свечник', 'свечница'], ['охотник за головами', 'охотница за головами'],
  ['сборщик податей', 'сборщица податей'], 'уличный музыкант', ['отставной наёмник', 'отставная наёмница'],
  ['пастух', 'пастушка'], 'алхимик-недоучка', ['смотритель маяка', 'смотрительница маяка'], ['гадатель', 'гадалка'],
  ['мельник', 'мельничиха'], ['повар', 'повариха'], 'каменщик', ['переписчик книг', 'переписчица книг'], 'аптекарь',
  ['торговец пряностями', 'торговка пряностями'], ['паромщик', 'паромщица'],
]

const APPEARANCES = [
  'шрам через левую бровь', 'седая прядь в тёмных волосах', 'глаза разного цвета', 'руки в застарелых ожогах',
  'безупречно начищенные сапоги', 'нос, сломанный не меньше двух раз', 'татуировка змеи на шее',
  'вечно испачканные чернилами пальцы', 'заплатанный, но очень чистый плащ', 'золотой зуб, заметный при улыбке',
  'высокий рост и привычка сутулиться', 'веснушки по всему лицу', 'повязка на одном глазу', 'серьга из чешуи какого-то ящера',
  'запах дыма и можжевельника', 'одежда явно на размер больше', 'тонкие нервные пальцы', 'кольцо с треснувшим камнем',
  'шапка, которую никогда не снимает', 'загар моряка и обветренное лицо', 'аккуратно заплетённая борода или коса с бусинами',
  'на плече дремлет ручная крыса', 'перчатки без пальцев в любую погоду', 'голубоватый оттенок кожи на кончиках ушей',
]

const TRAITS = [
  'не доверяет чужакам', 'смеётся громче всех в комнате', 'всегда держит слово', 'любит приврать ради красного словца',
  'считает каждую монету', 'обожает спорить о пустяках', 'боится темноты и стыдится этого',
  'говорит правду в лицо, даже когда не стоит', 'помогает всем, кто попросит', 'не терпит, когда перебивают',
  'коллекционирует чужие секреты', 'верит во все приметы подряд', 'никогда не отказывается от пари',
  'жалеет бродячих животных', 'вежлив до приторности', 'мечтает о подвигах, но ленится',
  'страшно любопытен', 'всё планирует на три шага вперёд',
]

const MANNERISMS = [
  'постукивает пальцами по столу', 'отвечает вопросом на вопрос', 'щурится, когда врёт', 'всё время что-то жуёт',
  'крутит монету между пальцами', 'цитирует пословицы, часто неверно', 'называет всех «дружище»',
  'избегает смотреть в глаза', 'говорит о себе в третьем лице', 'громко шмыгает носом',
  'поправляет одежду, когда нервничает', 'напевает себе под нос', 'записывает что-то в маленькую книжку',
  'смеётся невпопад', 'трогает амулет на шее перед каждым ответом', 'подаётся вперёд и понижает голос',
]

const WANTS = [
  'расплатиться с долгом до конца месяца', 'найти пропавшего брата', 'выкупить семейную лавку',
  'хоть раз увидеть море', 'отомстить бывшему компаньону', 'получить место в городском совете',
  'достать одну редкую книгу', 'тихо уйти на покой', 'найти покупателя на странную находку',
  'вернуть украденную семейную реликвию', 'незаметно сбежать из города', 'найти ученика, которому можно доверять',
  'дождаться хоть одной похвалы своей стряпне', 'попасть на службу к настоящему волшебнику',
]

const SECRETS: Gendered[] = [
  'тайно работает на гильдию воров', 'в розыске в соседнем королевстве',
  ['был когда-то жрецом и утратил веру', 'была когда-то жрицей и утратила веру'],
  'прячет в погребе раненого беглеца', 'по ночам видит пророческие сны',
  ['подделал завещание собственного дяди', 'подделала завещание собственного дяди'],
  'носит амулет, который шепчет по ночам', 'знает, где зарыт клад, но боится туда идти',
  ['на самом деле — переодетый дворянин', 'на самом деле — переодетая дворянка'],
  'платит дань духу с ближнего болота', 'тайно учится магии по краденой книге',
  ['видел убийство и молчит', 'видела убийство и молчит'],
  ['должен денег очень опасным людям', 'должна денег очень опасным людям'],
  'состоит в переписке с культом и сам этого не понимает',
]

const VOICES = [
  'хриплый шёпот', 'звонкий, почти певучий голос', 'басит и растягивает гласные',
  'говорит быстро и глотает окончания', 'сильно «окает» на северный лад', 'каждую фразу заканчивает «вот как-то так»',
  'говорит очень тихо — приходится переспрашивать', 'слегка шепелявит', 'рубит короткими фразами',
  'высокопарный слог, как у придворного', 'сыплет морскими словечками', 'чуть заикается на твёрдых согласных',
  'мягкий, убаюкивающий тембр', 'говорит нараспев, как сказитель', 'постоянно вставляет «значит»',
]

export interface Npc {
  people: People
  sex: Sex
  name: string
  occupation: string
  appearance: string
  trait: string
  mannerism: string
  want: string
  secret: string
  voice: string
}

export type NpcField = 'name' | 'people' | 'occupation' | 'appearance' | 'trait' | 'mannerism' | 'want' | 'secret' | 'voice'

export const NPC_FIELDS: { key: NpcField; label: string }[] = [
  { key: 'name', label: 'Имя' },
  { key: 'people', label: 'Народ' },
  { key: 'occupation', label: 'Занятие' },
  { key: 'appearance', label: 'Внешность' },
  { key: 'trait', label: 'Характер' },
  { key: 'mannerism', label: 'Манера' },
  { key: 'want', label: 'Хочет' },
  { key: 'secret', label: 'Тайна' },
  { key: 'voice', label: 'Голос и речь' },
]

export interface NpcOptions {
  people?: People | 'any'
  gender?: GenderChoice
}

export function generateNpc(opts: NpcOptions = {}, rng: Rng = Math.random): Npc {
  const people = !opts.people || opts.people === 'any' ? pick(PEOPLE_KEYS, rng) : opts.people
  const sex = resolveSex(opts.gender ?? 'any', rng)
  return {
    people,
    sex,
    name: generateName(people, sex, rng, rng() < 0.7).full,
    occupation: bySex(pick(OCCUPATIONS, rng), sex),
    appearance: pick(APPEARANCES, rng),
    trait: pick(TRAITS, rng),
    mannerism: pick(MANNERISMS, rng),
    want: pick(WANTS, rng),
    secret: bySex(pick(SECRETS, rng), sex),
    voice: pick(VOICES, rng),
  }
}

/** Перебросить одно поле. Смена народа меняет и имя; повторы по возможности избегаются. */
export function rerollNpcField(npc: Npc, field: NpcField, rng: Rng = Math.random): Npc {
  const differ = <T>(make: () => T, old: T) => {
    for (let i = 0; i < 10; i++) {
      const v = make()
      if (v !== old) return v
    }
    return make()
  }
  switch (field) {
    case 'people': {
      const people = differ(() => pick(PEOPLE_KEYS, rng), npc.people)
      return { ...npc, people, name: generateName(people, npc.sex, rng, rng() < 0.7).full }
    }
    case 'name':
      return { ...npc, name: differ(() => generateName(npc.people, npc.sex, rng, rng() < 0.7).full, npc.name) }
    case 'occupation':
      return { ...npc, occupation: differ(() => bySex(pick(OCCUPATIONS, rng), npc.sex), npc.occupation) }
    case 'secret':
      return { ...npc, secret: differ(() => bySex(pick(SECRETS, rng), npc.sex), npc.secret) }
    case 'appearance':
      return { ...npc, appearance: differ(() => pick(APPEARANCES, rng), npc.appearance) }
    case 'trait':
      return { ...npc, trait: differ(() => pick(TRAITS, rng), npc.trait) }
    case 'mannerism':
      return { ...npc, mannerism: differ(() => pick(MANNERISMS, rng), npc.mannerism) }
    case 'want':
      return { ...npc, want: differ(() => pick(WANTS, rng), npc.want) }
    case 'voice':
      return { ...npc, voice: differ(() => pick(VOICES, rng), npc.voice) }
  }
}

export function peopleLabel(people: People): string {
  return PEOPLES[people].label
}

export function npcFieldText(npc: Npc, field: NpcField): string {
  if (field === 'people') return `${peopleLabel(npc.people)}, ${npc.sex === 'm' ? 'мужчина' : 'женщина'}`
  return npc[field]
}

export function npcToText(npc: Npc): string {
  return NPC_FIELDS.map((f) => `${f.label}: ${npcFieldText(npc, f.key)}`).join('\n')
}

/* ============================================================
   Таверна
   ============================================================ */

export const TAVERN_ADJECTIVES = [
  'Пьяный', 'Ржавый', 'Золотой', 'Хромой', 'Весёлый', 'Сонный', 'Серебряный', 'Старый', 'Дубовый', 'Синий',
  'Рыжий', 'Кривой', 'Медный', 'Танцующий', 'Поющий', 'Свежий', 'Горячий', 'Последний', 'Зелёный', 'Бородатый',
  'Одноглазый', 'Ленивый', 'Тихий', 'Жареный', 'Счастливый', 'Сытый',
]

export const TAVERN_NOUNS: Noun[] = [
  { w: 'Гусь', g: 'm' }, { w: 'Котёл', g: 'm' }, { w: 'Дракон', g: 'm' }, { w: 'Рог', g: 'm' }, { w: 'Кабан', g: 'm' },
  { w: 'Бочонок', g: 'm' }, { w: 'Якорь', g: 'm' }, { w: 'Щит', g: 'm' }, { w: 'Ворон', g: 'm' }, { w: 'Тролль', g: 'm' },
  { w: 'Окорок', g: 'm' }, { w: 'Фонарь', g: 'm' },
  { w: 'Подкова', g: 'f' }, { w: 'Кружка', g: 'f' }, { w: 'Русалка', g: 'f' }, { w: 'Лютня', g: 'f' }, { w: 'Сова', g: 'f' },
  { w: 'Свинья', g: 'f' }, { w: 'Корона', g: 'f' }, { w: 'Мантикора', g: 'f' }, { w: 'Бочка', g: 'f' }, { w: 'Ведьма', g: 'f' },
  { w: 'Ложка', g: 'f' },
  { w: 'Копыто', g: 'n' }, { w: 'Перо', g: 'n' }, { w: 'Колесо', g: 'n' }, { w: 'Седло', g: 'n' }, { w: 'Весло', g: 'n' },
  { w: 'Ведро', g: 'n' }, { w: 'Око', g: 'n' }, { w: 'Солнце', g: 'n' }, { w: 'Зеркало', g: 'n' }, { w: 'Полено', g: 'n' },
  { w: 'Брюхо', g: 'n' },
]

export interface TavernName {
  name: string
  /** прилагательное в мужском роде, если имя по схеме «Прил. Сущ.» */
  adjective: string | null
  noun: Noun
}

export function tavernName(rng: Rng = Math.random): TavernName {
  const noun = pick(TAVERN_NOUNS, rng)
  if (rng() < 0.25) {
    let other = pick(TAVERN_NOUNS, rng)
    for (let i = 0; i < 10 && other.w === noun.w; i++) other = pick(TAVERN_NOUNS, rng)
    return { name: `«${noun.w} и ${other.w.toLowerCase()}»`, adjective: null, noun }
  }
  const adjective = pick(TAVERN_ADJECTIVES, rng)
  return { name: `«${phrase(adjective, noun)}»`, adjective, noun }
}

const FEATURES = [
  'в зале живёт старый ручной барсук, которого кормят все кому не лень',
  'над стойкой висит чешуя дракона — или очень убедительная подделка',
  'по четвергам здесь устраивают бои на подушках',
  'вместо столов — перевёрнутые винные бочки',
  'пол заметно наклонён: здание потихоньку сползает в овраг',
  'у камина стоит кресло, в которое никто не решается сесть',
  'стены исписаны именами путников — места почти не осталось',
  'по ночам призрачный бард играет только грустные песни',
  'здесь можно расплатиться хорошей историей вместо монет',
  'на крыше голубятня — отсюда отправляют письма',
  'новичок бросает кость: на «1» он платит за всех',
  'в подвале — купальня с тёплым источником',
  'вывеска меняет надпись, когда на неё никто не смотрит',
  'посуда только деревянная: после одной драки глиняную больше не держат',
  'в углу дремлет огромный пёс, который рычит на лжецов',
  'за стойкой висит доска с заданиями и наградами',
]

interface MenuDef {
  name: string
  coin: 'мм' | 'см' | 'зм'
  min: number
  max: number
}

const DRINKS: MenuDef[] = [
  { name: 'Кружка тёмного эля', coin: 'мм', min: 3, max: 6 },
  { name: 'Светлое пиво', coin: 'мм', min: 2, max: 5 },
  { name: 'Кувшин яблочного сидра', coin: 'мм', min: 6, max: 12 },
  { name: 'Бокал местного вина', coin: 'см', min: 1, max: 3 },
  { name: 'Бутылка эльфийского вина', coin: 'зм', min: 1, max: 3 },
  { name: 'Гномья настойка «Искра»', coin: 'см', min: 2, max: 5 },
  { name: 'Медовуха на травах', coin: 'мм', min: 5, max: 9 },
  { name: 'Горячий травяной сбор', coin: 'мм', min: 1, max: 3 },
  { name: 'Ягодный морс', coin: 'мм', min: 1, max: 2 },
]

const FOOD: MenuDef[] = [
  { name: 'Похлёбка дня', coin: 'мм', min: 3, max: 6 },
  { name: 'Жареная колбаса с луком', coin: 'мм', min: 6, max: 10 },
  { name: 'Пирог с бараниной', coin: 'см', min: 1, max: 2 },
  { name: 'Копчёная форель', coin: 'см', min: 1, max: 3 },
  { name: 'Ржаной хлеб и козий сыр', coin: 'мм', min: 2, max: 4 },
  { name: 'Каша с салом', coin: 'мм', min: 2, max: 5 },
  { name: 'Жаркое из кролика', coin: 'см', min: 2, max: 4 },
  { name: 'Запечённый кабаний бок', coin: 'см', min: 4, max: 8 },
  { name: 'Медовые лепёшки', coin: 'мм', min: 3, max: 5 },
  { name: 'Грибной суп в хлебе', coin: 'мм', min: 4, max: 7 },
]

const LODGING: MenuDef[] = [
  { name: 'Место на лавке в общем зале', coin: 'мм', min: 5, max: 9 },
  { name: 'Койка в общей комнате', coin: 'см', min: 1, max: 3 },
  { name: 'Отдельная комната на ночь', coin: 'см', min: 5, max: 9 },
  { name: 'Лучшая комната с камином', coin: 'зм', min: 1, max: 2 },
]

export interface MenuItem {
  name: string
  price: string
}

function menuItem(def: MenuDef, rng: Rng): MenuItem {
  return { name: def.name, price: `${int(def.min, def.max, rng)} ${def.coin}` }
}

export function tavernMenu(rng: Rng = Math.random): MenuItem[] {
  return [
    ...pickSome(DRINKS, 2, rng).map((d) => menuItem(d, rng)),
    ...pickSome(FOOD, 2, rng).map((d) => menuItem(d, rng)),
    menuItem(pick(LODGING, rng), rng),
  ]
}

const RUMOR_STARTS = [
  'Говорят, что', 'Шепчутся, будто', 'Пьяный возчик божится, что', 'Купцы с юга уверяют, что',
  'Стражники болтают, что', 'Старуха у очага уверена, что', 'Мальчишка-посыльный разносит, что',
]

const RUMOR_BODIES = [
  'в старой мельнице по ночам горит синий огонь.',
  'мост через реку сторожит тролль и берёт плату загадками.',
  'в лесу бродит олень с серебряными рогами: кто его поймает, перестанет стареть.',
  'гильдия воров ищет себе нового главу.',
  'из колодца на площади по ночам слышен чей-то голос.',
  'с гор спустились кобольды и скупают всё железо подряд.',
  'бургомистра подменили двойником, а настоящий сидит в собственной темнице.',
  'на погосте кто-то раскапывает только пустые могилы.',
  'караван с солью пропал без следа в трёх днях пути отсюда.',
  'у старьёвщика продаётся карта, которая сама себя дорисовывает.',
  'за голову разбойника по кличке Сыч дают сотню золотых.',
  'на ярмарку приедет настоящий волшебник и будет искать ученика.',
  'в озере за холмом утонул колокол, и в грозу он звонит.',
  'хозяин соседнего постоялого двора подмешивает в эль сонное зелье.',
]

export function tavernRumor(rng: Rng = Math.random): string {
  return `${pick(RUMOR_STARTS, rng)} ${pick(RUMOR_BODIES, rng)}`
}

export interface TavernOwner {
  name: string
  people: People
  sex: Sex
}

export function tavernOwner(rng: Rng = Math.random): TavernOwner {
  const n = generateName(pick(PEOPLE_KEYS, rng), 'any', rng, rng() < 0.6)
  return { name: n.full, people: n.people, sex: n.sex }
}

export interface Tavern {
  name: string
  owner: TavernOwner
  feature: string
  menu: MenuItem[]
  rumor: string
}

export type TavernField = keyof Tavern

export function generateTavern(rng: Rng = Math.random): Tavern {
  return {
    name: tavernName(rng).name,
    owner: tavernOwner(rng),
    feature: pick(FEATURES, rng),
    menu: tavernMenu(rng),
    rumor: tavernRumor(rng),
  }
}

export function rerollTavernField(t: Tavern, field: TavernField, rng: Rng = Math.random): Tavern {
  switch (field) {
    case 'name': {
      let name = tavernName(rng).name
      for (let i = 0; i < 10 && name === t.name; i++) name = tavernName(rng).name
      return { ...t, name }
    }
    case 'owner':
      return { ...t, owner: tavernOwner(rng) }
    case 'feature': {
      let feature = pick(FEATURES, rng)
      for (let i = 0; i < 10 && feature === t.feature; i++) feature = pick(FEATURES, rng)
      return { ...t, feature }
    }
    case 'menu':
      return { ...t, menu: tavernMenu(rng) }
    case 'rumor': {
      let rumor = tavernRumor(rng)
      for (let i = 0; i < 10 && rumor === t.rumor; i++) rumor = tavernRumor(rng)
      return { ...t, rumor }
    }
  }
}

export function ownerText(o: TavernOwner): string {
  return `${o.sex === 'm' ? 'Хозяин' : 'Хозяйка'}: ${o.name} (${peopleLabel(o.people).toLowerCase()})`
}

export function tavernToText(t: Tavern): string {
  return [
    `Таверна ${t.name}`,
    ownerText(t.owner),
    `Особенность: ${t.feature}`,
    'Меню:',
    ...t.menu.map((m) => `  ${m.name} — ${m.price}`),
    `Слух: ${t.rumor}`,
  ].join('\n')
}
