/**
 * Каталог заклинаний: признаки для фильтров из полей записи и русского текста описания.
 */
import type { Spell } from '../../api'

/**
 * Признаки заклинания для фильтров каталога: наносит ли урон и какой, спасбросок/атака,
 * состояния, длительность, время накладывания, дистанция, область, компоненты.
 *
 * Структурные поля записи (`damage_types`, `saving_throws`, `conditions`, `area_types`,
 * `effect_tags`) заполнены лишь у части заклинаний, а `mechanics` в списке каталога не
 * приходит. Поэтому признаки берутся из них И из русского текста описания. Текст читается
 * осторожно: «сопротивление урону ядом» — не урон ядом, а урон без кубов («получает урон —
 * концентрация прерывается») заклинание наносящим урон не делает.
 *
 * В JS-регулярках `\w` и `\b` кириллицу не видят — здесь буква это `\p{L}` (флаг u).
 */

export interface SpellFacets {
  /** наносит урон (кубы урона в описании или вид урона в данных) */
  damage: boolean
  /** коды видов урона: fire, cold… (как в rules/codes DAMAGE_TYPES) */
  damageTypes: Set<string>
  heal: boolean
  summon: boolean
  /** спасброски: str/dex/con/int/wis/cha */
  saves: Set<string>
  /** атака заклинанием */
  attack: boolean
  /** накладываемые состояния (коды как в conditions записи) */
  conditions: Set<string>
  /** корзины длительности, см. DURATION_BUCKETS */
  duration: Set<string>
  /** action | bonus | reaction | long */
  casting: Set<string>
  /** self | touch | r30 | r60 | r120 | far | sight | special */
  range: string
  /** sphere | cube | cone | line | cylinder | emanation */
  areas: Set<string>
}

const L = '\\p{L}'
const W = `${L}*`
/** «буква не следует» — замена \b после кириллического слова */
const END = `(?!${L})`
const DICE = '\\d+\\s*к\\s*\\d+'

/* ---------- урон ---------- */

/** вид урона по-русски: творительный («огнём»), родительный («огня») и винительный («огонь») */
const DAMAGE_NOUNS: Record<string, string> = {
  fire: 'ог(?:н[её]м|ня|онь)',
  cold: 'холод(?:ом|а)?',
  lightning: 'электричеств(?:ом|а|о)|молни(?:ей|ями|ю|я)',
  thunder: 'звук(?:ом|а)?|гром(?:ом|а)?',
  acid: 'кислот(?:ой|ы|у|а)',
  poison: 'яд(?:ом|а)?',
  necrotic: `некротическ${W}(?:\\s+энерги${W})?|некротик${W}`,
  radiant: 'излучени(?:ем|я|е)|свет(?:ом|а)|сияни(?:ем|е)',
  force: `силов${L}+(?:\\s+пол${L}+)?|сил(?:ой|ы|а)`,
  psychic: `психическ${W}(?:\\s+энерги${W})?|психик${W}`,
  bludgeoning: `дробящ${W}`,
  piercing: `колющ${W}`,
  slashing: `рубящ${W}`,
}
/** прилагательное перед/после «урон»: «огненный урон», «урон дробящий» */
const DAMAGE_ADJ: Record<string, string> = {
  fire: 'огненн', cold: 'холодн', lightning: 'электрическ', thunder: 'звуков', acid: 'кислотн',
  poison: 'ядовит', necrotic: 'некротическ', radiant: '(?:лучист|излучающ)', force: 'силов',
  psychic: 'психическ', bludgeoning: 'дробящ', piercing: 'колющ', slashing: 'рубящ',
}

const ANY_NOUN = `(?:${Object.values(DAMAGE_NOUNS).join('|')})${END}`
const SEP = '(?:\\s*,\\s*|\\s+или\\s+|\\s+и\\s+|\\s*/\\s*)'
const NOUN_LIST = `${ANY_NOUN}(?:${SEP}${ANY_NOUN})*`
/** «урон огнём», «урон 8к8 огнём», «урона кислотой, холодом или огнём» */
const RE_DMG_LIST = new RegExp(`урон${W}\\s+(?:${DICE}\\s+)?(${NOUN_LIST})`, 'giu')
/** «Выберите вид урона: …» и «Выберите кислоту, огонь, холод…» (не меньше трёх — иначе это не список видов) */
const RE_DMG_CHOICE = new RegExp(
  `(?:выберите|выбирает|выбранн${W})[^.]{0,40}?(?:вид|тип)${W}\\s+урона\\s*:?\\s*(${NOUN_LIST})|выберите\\s+(${ANY_NOUN}(?:${SEP}${ANY_NOUN}){2,})`,
  'giu',
)
const RE_DMG_NOUN = new RegExp(
  Object.entries(DAMAGE_NOUNS).map(([k, v]) => `(?<${k}>${v})${END}`).join('|'),
  'giu',
)
const RE_DMG_ADJ = Object.entries(DAMAGE_ADJ).map(
  ([k, a]) => [k, new RegExp(`(?<!${L})${a}${W}\\s+(?:${L}+\\s+)?урон|урон${W}\\s+${a}`, 'giu')] as const,
)
/** кубы рядом со словом «урон» — значит, заклинание урон наносит */
const RE_DMG_DICE = new RegExp(`${DICE}[^.;]{0,40}?урон|урон${W}[^.;]{0,25}?${DICE}`, 'giu')
/** в той же фразе перед упоминанием — значит, это защита от урона, а не урон */
const RE_DMG_NEG = /сопротивлени|иммунитет|уязвимост|невосприимчив|уменьш|снижа/iu

/** текст до совпадения в пределах фразы */
const clauseBefore = (text: string, at: number) => text.slice(Math.max(0, at - 90), at).split(/[.;:]/).pop() ?? ''
const positive = (text: string, at: number, neg: RegExp) => !neg.test(clauseBefore(text, at))

function damageTypesFromText(text: string): Set<string> {
  const out = new Set<string>()
  const addNouns = (s: string | undefined) => {
    if (!s) return
    for (const n of s.matchAll(RE_DMG_NOUN)) {
      const k = Object.entries(n.groups ?? {}).find(([, v]) => v)?.[0]
      if (k) out.add(k)
    }
  }
  for (const m of text.matchAll(RE_DMG_LIST)) if (positive(text, m.index!, RE_DMG_NEG)) addNouns(m[1])
  for (const m of text.matchAll(RE_DMG_CHOICE)) if (positive(text, m.index!, RE_DMG_NEG)) addNouns(m[1] ?? m[2])
  for (const [k, re] of RE_DMG_ADJ) {
    for (const m of text.matchAll(re)) {
      if (positive(text, m.index!, RE_DMG_NEG)) {
        out.add(k)
        break
      }
    }
  }
  return out
}

const hasDamageDice = (text: string) => [...text.matchAll(RE_DMG_DICE)].some((m) => positive(text, m.index!, RE_DMG_NEG))

/* ---------- спасброски и атака ---------- */

const SAVE_WORDS: [string, string][] = [
  ['str', 'сил'], ['dex', 'ловк'], ['con', 'телосл'], ['int', 'интелл'], ['wis', 'мудр'], ['cha', 'харизм'],
]
const RE_SAVE = new RegExp(`спасброс${W}\\s+(?:от\\s+)?(${SAVE_WORDS.map(([, w]) => w).join('|')})`, 'giu')
const RE_ATTACK = new RegExp(`атак${W}\\s+(?:${L}+\\s+){0,2}заклинани|(?:рукопашн|дальнобойн)${W}\\s+атак${W}\\s+заклинани`, 'iu')

/* ---------- состояния ---------- */

const CONDITION_WORDS: [string, string][] = [
  ['blinded', 'ослепл[её]н'],
  ['charmed', 'очарован'],
  ['deafened', 'оглохш'],
  ['frightened', 'испуган'],
  ['grappled', 'схвачен'],
  ['incapacitated', 'недееспособн'],
  ['invisible', 'невидим'],
  ['paralyzed', 'парализован'],
  ['petrified', 'окаменевш|окаменел'],
  ['poisoned', 'отравлен'],
  ['prone', 'ничком|сбит\\p{L}*\\s+с\\s+ног|опрокинут|распластан'],
  ['restrained', 'опутан|обездвижен'],
  ['stunned', 'ошеломл[её]н'],
  ['unconscious', 'бессознательн|без\\s+сознания'],
  ['exhaustion', 'истощени'],
]
const RE_CONDITIONS = CONDITION_WORDS.map(([k, w]) => [k, new RegExp(`(?<!${L})(?:${w})`, 'iu')] as const)
/**
 * Состояние считается наложенным, только если во фразе есть слова наложения («при провале»,
 * «становится», «сбивает с ног») и нет слов защиты/снятия («иммунитет к…», «оканчивает…»,
 * «спасброски от отравления с преимуществом») — иначе «Малое восстановление» попадало бы в «Отравлен».
 */
const RE_COND_POS = /провал|станов|станет|оказыва|сбива|па[дл]а\p{L}*\s+ничком|получа\p{L}*\s+состояни|наклады|подверга|удержива|теря\p{L}*\s+сознани|впада|погружа|являет|будет|остаёт|делает/iu
const RE_COND_NEG = /иммунитет|невосприимчив|преимуществ|не\s+может\s+(?:быть|стать)|оканчива|снима|избавл|излечива|исцеля|прекраща|устраня|нейтрализ|сопротивлени|снижа|уменьша/iu

const sentences = (text: string) => text.split(/(?<=[.!?])\s+|\n+/u)

/* ---------- длительность ---------- */

export const DURATION_BUCKETS = [
  { key: 'instant', label: 'Мгновенная' },
  { key: 'round', label: 'До 1 раунда' },
  { key: 'min1', label: 'До 1 минуты' },
  { key: 'min10', label: 'До 10 минут' },
  { key: 'hour1', label: 'До 1 часа' },
  { key: 'hour8', label: 'До 8 часов' },
  { key: 'day', label: 'До суток' },
  { key: 'days', label: 'Дни и дольше' },
  { key: 'dispel', label: 'Пока не рассеяно' },
  { key: 'special', label: 'Особая' },
] as const

const UNIT_SECONDS: [RegExp, number][] = [
  [/^раунд/u, 6],
  [/^минут/u, 60],
  [/^час/u, 3600],
  [/^(?:сут|д(?:ень|ня|ней))/u, 86400],
]

export function durationBuckets(duration: string | null | undefined): Set<string> {
  const out = new Set<string>()
  const d = (duration ?? '').toLowerCase()
  if (!d.trim()) return out
  if (/мгновенн/u.test(d)) out.add('instant')
  if (/рассеян/u.test(d)) out.add('dispel')
  for (const m of d.matchAll(/(\d+)\s*(\p{L}+)/gu)) {
    const unit = UNIT_SECONDS.find(([re]) => re.test(m[2]))
    if (!unit) continue
    const s = Number(m[1]) * unit[1]
    out.add(s <= 6 ? 'round' : s <= 60 ? 'min1' : s <= 600 ? 'min10' : s <= 3600 ? 'hour1' : s <= 8 * 3600 ? 'hour8' : s <= 86400 ? 'day' : 'days')
  }
  if (!out.size) out.add('special')
  return out
}

/* ---------- время накладывания и дистанция ---------- */

export function castingKinds(castingTime: string | null | undefined): Set<string> {
  const c = (castingTime ?? '').toLowerCase()
  const out = new Set<string>()
  if (/бонусн/u.test(c)) out.add('bonus')
  else if (/реакци/u.test(c)) out.add('reaction')
  else if (/действи/u.test(c)) out.add('action')
  if (/^\s*\d+\s*(?:минут|час)/u.test(c)) out.add('long')
  return out
}

export function rangeBucket(range: string | null | undefined): string {
  const r = (range ?? '').toLowerCase()
  if (/^\s*на\s+себя/u.test(r)) return 'self'
  if (/касани/u.test(r)) return 'touch'
  if (/видимост|неогранич|без\s+ограничен|любая/u.test(r)) return 'sight'
  if (/мил/u.test(r)) return 'far'
  const ft = /(\d[\d\s]*)\s*фут/u.exec(r)
  if (ft) {
    const n = Number(ft[1].replace(/\s/g, ''))
    return n <= 30 ? 'r30' : n <= 60 ? 'r60' : n <= 120 ? 'r120' : 'far'
  }
  return 'special'
}

/* ---------- область ---------- */

const AREA_WORDS: [string, string][] = [
  ['sphere', 'сфер|радиус'],
  ['cube', 'куб'],
  ['cone', 'конус'],
  ['line', 'лини'],
  ['cylinder', 'цилиндр'],
  ['emanation', 'эманаци'],
]
const RE_AREAS = AREA_WORDS.map(
  ([k, w]) =>
    [
      k,
      new RegExp(
        `\\d+[-\\s]*футов${W}\\s+(?:${w})|(?<!${L})(?:${w})${W}\\s+(?:${L}+\\s+){0,2}\\d+\\s*фут`,
        'iu',
      ),
    ] as const,
)

/* ---------- сборка ---------- */

const RE_HEAL = new RegExp(`(?:восстанавлива|восполня|возвраща)${W}[^.;]{0,60}?хит|получа${W}[^.;]{0,40}?(?:${DICE}|\\d+)[^.;]{0,25}?хит`, 'iu')
const RE_TEMP_HP = /временн\p{L}*\s+хит/iu
const RE_SUMMON = /^(?:призыв|вызов)\s/iu

const cache = new WeakMap<Spell, SpellFacets>()

export function spellFacets(sp: Spell): SpellFacets {
  const hit = cache.get(sp)
  if (hit) return hit
  const text = `${sp.description ?? ''} ${sp.higher_levels ?? ''}`
  const tags = new Set(sp.effect_tags ?? [])

  const dice = hasDamageDice(text) || tags.has('sdamage') || tags.has('udamage') || tags.has('onHitDamage')
  const damageTypes = new Set<string>(sp.damage_types ?? [])
  if (dice) for (const t of damageTypesFromText(text)) damageTypes.add(t)
  const damage = dice || damageTypes.size > 0

  const saves = new Set<string>(sp.saving_throws ?? [])
  for (const m of text.matchAll(RE_SAVE)) {
    const w = m[1].toLowerCase()
    const k = SAVE_WORDS.find(([, s]) => w.startsWith(s))?.[0]
    if (k) saves.add(k)
  }

  const conditions = new Set<string>(sp.conditions ?? [])
  const imposing = sentences(text).filter((x) => RE_COND_POS.test(x) && !RE_COND_NEG.test(x))
  for (const [k, re] of RE_CONDITIONS) {
    if (imposing.some((x) => x.search(re) >= 0)) conditions.add(k)
  }

  const areas = new Set<string>(sp.area_types ?? [])
  for (const [k, re] of RE_AREAS) if (re.test(text)) areas.add(k)

  const facets: SpellFacets = {
    damage,
    damageTypes,
    heal: tags.has('heal') || RE_HEAL.test(text) || RE_TEMP_HP.test(text) || tags.has('thp'),
    summon: tags.has('summon') || RE_SUMMON.test(sp.spell_name),
    saves,
    attack: RE_ATTACK.test(text) || tags.has('msa') || tags.has('rsa'),
    conditions,
    duration: durationBuckets(sp.duration),
    casting: castingKinds(sp.casting_time),
    range: rangeBucket(sp.range),
    areas,
  }
  cache.set(sp, facets)
  return facets
}

/** школа без уточнения в скобках: «воплощение (дюнамантия: гравитургия)» → «воплощение» */
export const schoolBase = (school: string | null | undefined) => (school ?? '').replace(/\s*\(.*$/u, '').trim().toLowerCase()

export const hasMaterialCost = (sp: Spell) => /\d[\d\s]*\s*зм|стоимост|стоящ|ценой|ценностью/iu.test(sp.material_components ?? '')
export const materialConsumed = (sp: Spell) => /расходует|поглоща|уничтожа|исчеза/iu.test(sp.material_components ?? '')
