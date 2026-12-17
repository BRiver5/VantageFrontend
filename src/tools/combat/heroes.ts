/** Прогноз боя: герои — средний герой уровня, лучшая атака действием, снимок листа и боец со способностями классов. */
import { cantripDice, cantripTier, profBonus, typicalHero } from './typical'
import { expectedDpr, parseDice, type Dice, type SimAttack, type SimUnit } from './dice'

/** Лучший вариант атак действием против этого КД: оружие × атак за действие или заговор */
export function heroAttacks(input: {
  weapons: { bonus: number; damage: string; melee?: boolean; extra?: Dice[]; flat?: number }[]
  perAction: number
  spellAttack: number | null
  level: number
  vsAc: number
  cantrip?: SimAttack[]
}): SimAttack[] {
  const options: SimAttack[][] = []
  for (const w of input.weapons) {
    const d = parseDice(w.damage)
    if (!d) continue
    const a: SimAttack = { bonus: w.bonus, dice: [...d.dice, ...(w.extra ?? [])], flat: d.flat + (w.flat ?? 0), kind: 'weapon' }
    options.push(Array.from({ length: Math.max(1, input.perAction) }, () => a))
  }
  if (input.cantrip) options.push(input.cantrip)
  else if (input.spellAttack != null) options.push([{ bonus: input.spellAttack, dice: cantripDice(input.level), flat: 0, kind: 'spell' }])
  if (!options.length) return []
  return options.reduce((best, o) => (expectedDpr(o, input.vsAc) > expectedDpr(best, input.vsAc) ? o : best))
}

export type AbilityShort = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'
const ABILITIES: AbilityShort[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']

/** То, что прогнозу нужно от листа; хранится в партии калькулятора */
export interface HeroSnapshot {
  characterId: string
  name: string
  image: string | null
  level: number
  hp: number
  ac: number
  weapons: { name: string; bonus: number; damage: string; melee?: boolean }[]
  perAction: number
  spellAttack: number | null
  /** классы со своими уровнями и подклассами (снимки старше этого поля — без них) */
  classes?: { slug: string; level: number; subclass: string | null }[]
  mods?: Partial<Record<AbilityShort, number>>
  /** ячейки заклинаний по кругам 1–9 и ячейки договора */
  slots?: number[]
  pact?: { level: number; count: number } | null
}

export function heroSnapshot(input: {
  characterId: string
  name: string
  image: string | null
  level: number
  values: Record<string, unknown>
  attacks: { name: string; attack_bonus: number; damage: string; type?: string }[]
  slots?: { pool: 'spell' | 'pact'; level: number; max: number }[]
}): HeroSnapshot {
  const v = input.values
  const num = (k: string, d = 0) => {
    const x = v[k]
    return typeof x === 'number' && Number.isFinite(x) ? x : d
  }
  const spellKey = Object.keys(v).find((k) => /^char\.class\.[^.]+\.spell_attack$/.test(k))
  // «char.class.rogue.level», у правил 2024 бывает суффикс редакции: «rogue_2024»
  const classes = Object.keys(v)
    .map((k) => /^char\.class\.([a-z]+)[^.]*\.level$/.exec(k))
    .filter((m): m is RegExpExecArray => !!m)
    .map((m) => {
      const base = m[0].slice(0, -'.level'.length)
      const sub = v[`${base}.subclass`]
      return { slug: m[1], level: num(m[0]), subclass: typeof sub === 'string' && sub ? sub : null }
    })
    .filter((c) => c.level > 0)
  const slots = new Array<number>(9).fill(0)
  let pact: HeroSnapshot['pact'] = null
  for (const s of input.slots ?? []) {
    if (s.max <= 0 || s.level < 1 || s.level > 9) continue
    if (s.pool === 'pact') pact = { level: s.level, count: s.max }
    else slots[s.level - 1] += s.max
  }
  const level = Math.min(20, Math.max(1, input.level || classes.reduce((n, c) => n + c.level, 0) || 1))
  return {
    characterId: input.characterId,
    name: input.name || 'Герой',
    image: input.image,
    level,
    hp: Math.max(1, num('char.hp.max', 1)),
    ac: num('char.ac', 10),
    weapons: input.attacks
      .filter((a) => a && typeof a.damage === 'string' && parseDice(a.damage))
      .map((a) => ({ name: a.name, bonus: Number(a.attack_bonus) || 0, damage: a.damage, melee: a.type !== 'ranged' })),
    perAction: Math.max(1, Math.round(num('char.attacks.per_action', 1))),
    spellAttack: spellKey ? num(spellKey) : null,
    classes,
    mods: Object.fromEntries(ABILITIES.map((a) => [a, num(`char.abilities.${a}.mod`)])),
    slots,
    pact,
  }
}

/** Насколько щедро герои тратят ресурсы: ячейки, кару, ци (весь день или этот бой) */
export type Spend = 'half' | 'all'

const FULL_CASTER_AREA: Record<string, boolean> = { wizard: true, sorcerer: true, druid: true, cleric: false, bard: false, artificer: false }
/** Дополнительная атака: у воинов 2/3/4 на 5/11/20, у остальных — 2 с 5-го */
const EXTRA_ATTACK = new Set(['barbarian', 'fighter', 'monk', 'paladin', 'ranger'])

/**
 * Герой листа → боец прогноза. Кроме оружия и заговоров учитываются основные способности классов:
 * Ярость, Скрытая атака, Божественная кара, Метка охотника, Мистический заряд с Мучительным взрывом и Порчей,
 * Боевые искусства и Шквал ударов, Всплеск действий, Чемпион, урон заклинаниями из ячеек.
 * features — что из этого вошло в расчёт, для подписи.
 */
export function heroUnit(h: HeroSnapshot, key: string, vsAc: number, spend: Spend = 'half'): SimUnit & { features: string[] } {
  const share = (n: number) => (spend === 'all' ? n : Math.ceil(n / 2))
  const classes = h.classes ?? []
  const lv = (slug: string) => classes.find((c) => c.slug === slug)?.level ?? 0
  const sub = (slug: string) => classes.find((c) => c.slug === slug)?.subclass ?? ''
  const mod = (a: AbilityShort) => h.mods?.[a] ?? 0
  const pb = profBonus(h.level)
  const features: string[] = []

  // число атак за действие: движок знает точно, без него — по классу
  const fighter = lv('fighter')
  const classExtra = fighter >= 20 ? 4 : fighter >= 11 ? 3 : classes.some((c) => EXTRA_ATTACK.has(c.slug) && c.level >= 5) ? 2 : 1
  const perAction = Math.max(h.perAction, classExtra)

  // добавки к каждому попаданию оружием
  const barbarian = lv('barbarian')
  const rage = barbarian ? (barbarian >= 16 ? 4 : barbarian >= 9 ? 3 : 2) : 0
  if (rage) features.push(`Ярость +${rage}, урон вдвое меньше`)
  const paladin = lv('paladin')
  const ranger = lv('ranger')
  const slotsTotal = (h.slots ?? []).reduce((a, b) => a + b, 0)
  const mark = ranger >= 2 && slotsTotal > 0
  if (mark) features.push('Метка охотника +1к6')
  const radiant = paladin >= 11
  if (radiant) features.push('Улучшенная кара +1к8')
  const weapons = h.weapons.map((w) => ({
    ...w,
    extra: [...(mark ? [{ n: 1, d: 6 }] : []), ...(radiant && w.melee !== false ? [{ n: 1, d: 8 }] : [])],
    flat: rage && w.melee !== false ? rage : 0,
  }))

  // Мистический заряд: лучи по уровню, +Хар с Мучительным взрывом, Порча +1к6 на луч
  const warlock = lv('warlock')
  let cantrip: SimAttack[] | undefined
  if (warlock && h.spellAttack != null) {
    const beam: SimAttack = {
      kind: 'spell',
      bonus: h.spellAttack,
      dice: [{ n: 1, d: 10 }, ...(h.pact ? [{ n: 1, d: 6 }] : [])],
      flat: warlock >= 2 ? Math.max(0, mod('cha')) : 0,
    }
    cantrip = Array.from({ length: cantripTier(h.level) }, () => beam)
  }
  const attacks = heroAttacks({ weapons, perAction, spellAttack: h.spellAttack, level: h.level, vsAc, cantrip })
  const usedCantrip = cantrip && attacks[0] === cantrip[0]
  if (usedCantrip) features.push(`Мистический заряд ×${cantrip!.length}${warlock >= 2 ? ' с Мучительным взрывом' : ''}${h.pact ? ' и Порчей' : ''}`)
  const base = attacks.length ? attacks : typicalHero(h.level, key, h.name).attacks
  const weaponTurn = attacks[0]?.kind === 'weapon'

  const unit: SimUnit & { features: string[] } = { key, name: h.name, hp: h.hp, ac: h.ac, attacks: base, features }
  if (rage) unit.resist = 0.5

  const rogue = lv('rogue')
  if (rogue) {
    unit.onHit = [{ n: Math.ceil(rogue / 2), d: 6 }]
    features.push(`Скрытая атака ${Math.ceil(rogue / 2)}к6`)
  }

  // Божественная кара тратит ячейки: 2к8 + 1к8 за круг выше первого (до 5к8)
  if (paladin >= 2 && slotsTotal) {
    const smites: number[] = []
    ;(h.slots ?? []).forEach((n, i) => {
      for (let k = 0; k < n; k++) smites.push(Math.min(5, 2 + i))
    })
    unit.smites = smites.sort((a, b) => b - a).slice(0, share(smites.length))
    features.push(`Божественная кара ×${unit.smites.length}`)
  }

  const monk = lv('monk')
  if (monk && weaponTurn) {
    const die = monk >= 17 ? 10 : monk >= 11 ? 8 : monk >= 5 ? 6 : 4
    const dex = Math.max(mod('dex'), mod('str'))
    const fist: SimAttack = { bonus: dex + pb, dice: [{ n: 1, d: die }], flat: dex }
    unit.bonusAttacks = [fist]
    features.push(`Боевые искусства 1к${die}`)
    if (monk >= 2) {
      const ki = share(monk)
      unit.bursts = [...(unit.bursts ?? []), { attacks: [fist], uses: ki }]
      features.push(`Шквал ударов ×${ki}`)
    }
  }

  if (fighter >= 2 && weaponTurn) {
    const surges = fighter >= 17 ? 2 : 1
    unit.bursts = [...(unit.bursts ?? []), { attacks: base, uses: surges }]
    features.push(`Всплеск действий ×${surges}`)
    if (fighter >= 3 && /champion|чемпион/i.test(sub('fighter'))) {
      unit.critMin = fighter >= 15 ? 18 : 19
      features.push(`Крит на ${unit.critMin}–20`)
    }
  }

  // заклинатели тратят ячейки на урон: одна цель или площадь
  const caster = classes.find((c) => c.slug in FULL_CASTER_AREA)
  if (caster && slotsTotal && h.spellAttack != null && !paladin) {
    const pool = (h.slots ?? []).map((n) => n)
    let left = share(slotsTotal)
    // экономно — тратим верхние ячейки, нижние бережём
    const kept = pool.map(() => 0)
    for (let i = pool.length - 1; i >= 0 && left > 0; i--) {
      const take = Math.min(pool[i], left)
      kept[i] = take
      left -= take
    }
    unit.spells = { slots: kept, attack: h.spellAttack, area: FULL_CASTER_AREA[caster.slug] }
    const n = kept.reduce((a, b) => a + b, 0)
    features.push(`Заклинания из ячеек ×${n}${unit.spells.area ? ', по площади' : ''}`)
  }
  return unit
}
