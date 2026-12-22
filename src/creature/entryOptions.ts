/**
 * Существо: варианты внутри одной записи статблока — лучи из глаз бехолдера, виды дыхания дракона,
 * гранаты робота, слабости вампира. В тексте это вступление с двоеточием и строки «Имя. Текст»
 * (или «1. Имя. Текст»). Здесь — разбор строк на варианты и механика каждого варианта:
 * спасбросок, Сл и урон. Механику берём из разобранного сервером save_effects/attacks с parent
 * (у 2024), иначе читаем из текста варианта (у 2014 сервер склеивал все лучи в один спасбросок).
 * Нужно и странице бестиария (таблица вариантов), и столу (приёмы существа в бою).
 */
import type { CreatureAttack, CreatureDamage, CreatureSaveEffect } from '../api'

export interface EntryOption {
  /** номер из текста «3. Луч ужаса» или порядковый */
  n: number
  /** вариант по броску: «1–2» у «к6: 1–2. Текст» — грани from…to, имя тогда пустое */
  range?: { from: number; to: number } | null
  name: string
  /** текст варианта без имени и без «Спасбросок Мудрости: Сл 16.» в начале (он — в колонке) */
  text: string
  ability: string | null
  dc: number | null
  half: boolean
  damage: CreatureDamage[]
  attackBonus: number | null
}

export interface EntryOptions {
  intro: string[]
  options: EntryOption[]
  /** строки после вариантов («Бехолдер не может повторять эффект…») */
  outro: string[]
  /** кость случайного выбора («бросьте 1к10», «выбранных случайным образом» при 10 вариантах) */
  die: number | null
}

const OPTION_RE = /^(?:(\d{1,2})\s*[.:)]\s*)?([^.:!?,]{2,60}?)\s*[.:]\s+(\S.*)$/
/** вступление к вариантам без двоеточия */
const INTRO_WORDS_RE = /следующ|одн[а-яё]*\s+из|случайн|бросьте|бросает\s+к\d|ниже|лучей|луча|способами/i
/** «Неограниченно: волшебная рука» — это списки заклинаний, их показывает SpellGroups */
const SPELL_LIST_RE = /^(неограниченно|\d+\s*\/\s*день|заговоры|ритуал|\d+[-‑–]?(?:й)?\s+круг)/i
const DICE_SIDES = new Set([4, 6, 8, 10, 12, 20])
/** имя варианта — грани кости: «1–2», «9–16», «6» */
const RANGE_RE = /^(\d{1,2})(?:\s*[–—-]\s*(\d{1,2}))?$/

const ABILITY_STEMS: [RegExp, string][] = [
  [/^сил/i, 'strength'],
  [/^лов/i, 'dexterity'],
  [/^тел/i, 'constitution'],
  [/^инт/i, 'intelligence'],
  [/^(муд|мдр)/i, 'wisdom'],
  [/^хар/i, 'charisma'],
]

/** код вида урона (как у сервера, app.rules.codes) по слову из текста */
const DAMAGE_STEMS: [RegExp, string][] = [
  [/^кисл/i, 'acid'],
  [/^(огн|огон|пламен)/i, 'fire'],
  [/^(холод|мороз)/i, 'cold'],
  [/^(молни|электр)/i, 'lightning'],
  [/^(звук|гром)/i, 'thunder'],
  [/^яд/i, 'poison'],
  [/^некрот/i, 'necrotic'],
  [/^(излуч|свет|сиян)/i, 'radiant'],
  [/^псих/i, 'psychic'],
  [/^силов/i, 'force'],
  [/^колющ/i, 'piercing'],
  [/^рубящ/i, 'slashing'],
  [/^дробящ/i, 'bludgeoning'],
]

const norm = (s: string) =>
  s
    .toLocaleLowerCase('ru')
    .replace(/ё/g, 'е')
    .replace(/^\d+\s*[.:)]\s*/, '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/[^а-яa-z0-9]+/g, ' ')
    .trim()

export function abilityFromWord(word: string): string | null {
  return ABILITY_STEMS.find(([re]) => re.test(word))?.[1] ?? null
}

export function damageCodeFromWord(word: string | undefined): string | null {
  if (!word) return null
  return DAMAGE_STEMS.find(([re]) => re.test(word))?.[1] ?? null
}

/** «спасброске Мудрости Сл 16», «Спасбросок Ловкости: Сл 18», «спасбросок Силы со Сл 13» */
export function saveFromText(text: string): { ability: string; dc: number } | null {
  const m = /спасброс[а-яё]*\s+(силы|ловкости|телосложения|интеллекта|мудрости|харизмы)\s*[:,]?\s*(?:со\s+)?сл\s*(\d+)(?!\d|\s*\+)/i.exec(text)
  if (!m) return null
  const ability = abilityFromWord(m[1])
  return ability ? { ability, dc: Number(m[2]) } : null
}

/** все разные спасброски в тексте: «Вихрь» — Силы и Ловкости, Сл 13 */
export function savesFromText(text: string): { ability: string; dc: number }[] {
  const out: { ability: string; dc: number }[] = []
  for (const m of text.matchAll(/спасброс[а-яё]*\s+(силы|ловкости|телосложения|интеллекта|мудрости|харизмы)\s*[:,]?\s*(?:со\s+)?сл\s*(\d+)(?!\d|\s*\+)/gi)) {
    const ability = abilityFromWord(m[1])
    if (ability && !out.some((x) => x.ability === ability && x.dc === Number(m[2]))) out.push({ ability, dc: Number(m[2]) })
  }
  return out
}

/**
 * Атака из текста, когда сервер её не разобрал: «Рукопашная атака оружием. +4 к попаданию…»,
 * «(только в облике исчадия). Рукопашная атака…», «Бросок рукопашной атаки: +8».
 */
/** «Попадание:», «Попадание 5 (1к6)», опечатка «Попа дание:» */
const HIT_RE = /попа\s?дание\s*:?/i

/** урон из текста после «Попадание» — когда сервер атаку нашёл, а урон нет */
export const hitDamageFromText = (text: string): CreatureDamage[] => {
  const hit = HIT_RE.exec(text)
  return hit ? damageFromText(text.slice(hit.index)) : []
}

export function attackFromText(text: string): { attack_bonus: number; damage: CreatureDamage[] } | null {
  const m = /([+−-]\s*\d+)\s*к\s*попаданию|атаки\s*:\s*([+−-]\s*\d+)/i.exec(text)
  if (!m) return null
  const hit = HIT_RE.exec(text)
  return {
    attack_bonus: Number((m[1] ?? m[2]).replace(/\s/g, '').replace('−', '-')),
    damage: hit ? damageFromText(text.slice(hit.index)) : [],
  }
}

/** «36 (8к8) урона некротической энергией», «13 (3к8) Психического урона», «4 (1к8) урона Кислотой» */
export function damageFromText(text: string): CreatureDamage[] {
  const out: CreatureDamage[] = []
  const re = /(\d+)\s*\((\d+)\s*[кkd]\s*(\d+)(?:\s*([+−-])\s*(\d+))?\)\s*(?:(урона)\s+([а-яё]+)|([а-яё]+)\s+урона|([а-яё]+))?/gi
  for (const m of text.matchAll(re)) {
    // «6 (1к8 + 2) хитов» — лечение, не урон
    if (/^хит/i.test(m[9] ?? '')) continue
    let word = m[7] ?? m[8] ?? m[9]
    // «получая урон огнём 56 (16к6) при провале»: вид урона стоит перед костями
    if (!damageCodeFromWord(word)) {
      const back = text.slice(Math.max(0, (m.index ?? 0) - 60), m.index ?? 0)
      word = [...back.matchAll(/урон[а-яё]*\s+([а-яё]+)/gi)].map((x) => x[1]).filter((w) => damageCodeFromWord(w)).pop() ?? word
    }
    const bonus = m[5] ? `${m[4] === '+' ? '+' : '-'}${m[5]}` : ''
    const before = text.slice(Math.max(0, (m.index ?? 0) - 40), m.index ?? 0)
    out.push({
      average: Number(m[1]),
      dice: `${m[2]}d${m[3]}${bonus}`,
      damage_type: damageCodeFromWord(word),
      damage_type_label: word && damageCodeFromWord(word) ? word : null,
      // «если…», «или…» перед костями — дополнительный урон по условию
      conditional: out.length > 0 && /(если|или|вместо)[^.]*$/i.test(before) ? true : null,
    })
  }
  return out
}

/** «Спасбросок Мудрости: Сл 16.» в начале варианта 2024 — уходит в колонку «Спасбросок» */
const LEAD_SAVE_RE = /^спасбросок\s+[а-яё]+\s*:\s*сл\s*\d+\s*[.,]?\s*/i

/** Разбор строк записи на варианты. null — вариантов нет (обычная запись). */
export function splitOptions(lines: string[]): EntryOptions | null {
  if (lines.length < 3) return null
  // вступление — до первой строки, оканчивающейся двоеточием
  let colon = lines.findIndex((l) => /:\s*$/.test(l))
  if (colon < 0) {
    // вступление с точкой, иногда в две строки: «Дракон использует один из следующих видов оружия
    // дыхания.», «Наблюдатель испускает один или два луча… Каждый луч используется раз в ход.»;
    // или варианты пронумерованы «1. Первый рык.»
    for (let j = 1; j < lines.length - 1; j++) {
      if (!OPTION_RE.test(lines[j]) || !OPTION_RE.test(lines[j + 1])) continue
      const numbered = /^1\s*[.:)]/.test(lines[j]) && /^2\s*[.:)]/.test(lines[j + 1])
      if (numbered || INTRO_WORDS_RE.test(lines.slice(0, j).join(' '))) colon = j - 1
      break
    }
  }
  if (colon < 0 || colon >= lines.length - 2) return null
  const intro = lines.slice(0, colon + 1)
  const options: { n: number | null; name: string; text: string }[] = []
  let at = colon + 1
  for (; at < lines.length; at++) {
    const m = OPTION_RE.exec(lines[at])
    if (!m || SPELL_LIST_RE.test(lines[at]) || m[2].trim().split(/\s+/).length > 7) break
    options.push({ n: m[1] ? Number(m[1]) : null, name: m[2].trim(), text: m[3].trim() })
  }
  if (options.length < 2) return null
  const introText = intro.join(' ')
  const ranges = options.map((o) => RANGE_RE.exec(o.name))
  const byRange = ranges.every(Boolean)
  const dieM = /бросьте\s+1?\s*к\s*(\d+)/i.exec(introText) ?? /(?:^|[\s(])к(\d+)(?!\d)/i.exec(introText)
  let die: number | null = dieM ? Number(dieM[1]) : null
  if (byRange) {
    // «1–2», «3–4», «5–6»: кость — по верхней грани, если в тексте её нет
    const top = Math.max(...ranges.map((r) => Number(r![2] ?? r![1])))
    if (!die || die < top) die = top
    if (!DICE_SIDES.has(die)) die = null
  } else {
    if (!die && /случайн/i.test(introText) && DICE_SIDES.has(options.length)) die = options.length
    if (die && (!DICE_SIDES.has(die) || die !== options.length)) die = null
  }
  return {
    intro,
    outro: lines.slice(at),
    die,
    options: options.map((o, i) => {
      const save = saveFromText(o.text)
      const hit = /([+−-]\s*\d+)\s*к\s*попаданию|атаки\s*:\s*([+−-]\s*\d+)/i.exec(o.text)
      const r = ranges[i]
      return {
        n: o.n ?? i + 1,
        range: byRange && r ? { from: Number(r[1]), to: Number(r[2] ?? r[1]) } : null,
        name: byRange ? '' : o.name,
        text: o.text.replace(LEAD_SAVE_RE, ''),
        ability: save?.ability ?? null,
        dc: save?.dc ?? null,
        half: /половин/i.test(o.text),
        damage: damageFromText(o.text),
        attackBonus: hit ? Number((hit[1] ?? hit[2]).replace(/\s/g, '').replace('−', '-')) : null,
      }
    }),
  }
}

/**
 * Механика вариантов с сервера: у 2024 у спасбросков и атак варианта есть parent — slug записи.
 * Сервер точнее текста (тип урона, условный урон) — его данные поверх разобранного.
 */
export function withServerMechanics(
  opts: EntryOptions,
  parentSlug: string | null | undefined,
  saves: CreatureSaveEffect[] | null | undefined,
  attacks: CreatureAttack[] | null | undefined,
): EntryOptions {
  if (!parentSlug) return opts
  const own = <T extends { parent?: string | null; name: string }>(list: T[] | null | undefined) =>
    new Map((list ?? []).filter((x) => x.parent === parentSlug).map((x) => [norm(x.name), x] as const))
  const s = own(saves)
  const a = own(attacks)
  if (!s.size && !a.size) return opts
  return {
    ...opts,
    options: opts.options.map((o) => {
      const save = s.get(norm(o.name))
      const atk = a.get(norm(o.name))
      if (!save && !atk) return o
      return {
        ...o,
        ability: save?.ability ?? o.ability,
        dc: save?.dc ?? o.dc,
        half: save?.half_on_success ?? o.half,
        damage: (atk?.damage ?? save?.damage)?.length ? (atk?.damage ?? save?.damage)! : o.damage,
        attackBonus: atk?.attack_bonus ?? o.attackBonus,
      }
    }),
  }
}

/** вариант по выпавшей грани: по диапазону или по порядку */
export function optionForRoll(opts: EntryOptions, value: number): number {
  const i = opts.options.findIndex((o) => (o.range ? value >= o.range.from && value <= o.range.to : o.n === value))
  return i >= 0 ? i : Math.min(opts.options.length, value) - 1
}

/** у вариантов есть что бросать или проверять: тогда таблица, иначе список */
export const hasMechanics = (opts: EntryOptions) => opts.options.some((o) => o.dc != null || o.damage.length || o.attackBonus != null)

/** «Провал:», «Успех:», «Провал или успех:» и «Первый провал:» в тексте варианта — отдельными метками */
export function labelledParts(text: string): { label: string | null; text: string }[] {
  const re = /((?:первый|второй)\s+провал|провал\s+или\s+успех|провал|успех)\s*:\s*/gi
  const parts: { label: string | null; text: string }[] = []
  let last = 0
  let label: string | null = null
  for (const m of text.matchAll(re)) {
    const at = m.index ?? 0
    // «при провале» в прозе 2014 не метка: метка 2024 стоит с заглавной буквы
    if (!/^[ПУВ]/.test(m[1])) continue
    const chunk = text.slice(last, at).trim()
    if (chunk || label) parts.push({ label, text: chunk })
    label = m[1]
    last = at + m[0].length
  }
  parts.push({ label, text: text.slice(last).trim() })
  return parts.filter((p) => p.label || p.text)
}
