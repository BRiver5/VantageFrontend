/**
 * Прогноз боя: грубая модель «кто кого» без React.
 *
 * Каждый участник — хиты, КД и атаки за раунд (бонус к попаданию и кости урона).
 * Монстры читаются из текста статблока («+6 к попаданию … Попадание: 6 (1к4 + 4)»,
 * «Бросок атаки: +5 … Попадание: 7 (1к8 + 3)», «Мультиатака … совершает две атаки»);
 * не прочиталось — средние числа по ПО из Руководства мастера. Герои — из листа
 * (лучшая атака × атак за действие) или средние для уровня.
 *
 * Дальше — много коротких боёв (Монте-Карло): к20 против КД, 1 — промах, 20 — крит
 * с удвоенными костями; герои бьют самого раненого врага, монстры — случайного героя.
 * Не учтены заклинания по площади, дыхание, лечение, укрытие, тактика и спасброски от смерти.
 */
import type { Creature, CreatureTrait } from '../api/types'

export type Rng = () => number

export interface Dice {
  n: number
  d: number
}

export interface SimAttack {
  bonus: number
  dice: Dice[]
  flat: number
  /** откуда атака у героя: оружие или заговор */
  kind?: 'weapon' | 'spell'
}

export interface SimUnit {
  key: string
  name: string
  hp: number
  ac: number
  /** атаки действием за раунд по порядку */
  attacks: SimAttack[]
  /** атаки бонусным действием каждый ход (Боевые искусства) */
  bonusAttacks?: SimAttack[]
  /** раз в ход к первому попаданию (Скрытая атака) */
  onHit?: Dice[]
  /** запас добавок к первому попаданию за ход (Божественная кара): к8 на каждую */
  smites?: number[]
  /** ограниченные лишние атаки: Всплеск действий, Шквал ударов */
  bursts?: { attacks: SimAttack[]; uses: number }[]
  /** ячейки на урон: число по кругам 1–9 (индекс 0 — 1 круг) */
  spells?: { slots: number[]; attack: number; area: boolean }
  /** множитель входящего урона: Ярость — 0.5 */
  resist?: number
  /** крит с этого значения к20 (Чемпион — 19) */
  critMin?: number
}

/* ---------- кости ---------- */

/** «2к6 + 3», «1d8+1», «7» → кости и прибавка */
export function parseDice(text: string): { dice: Dice[]; flat: number } | null {
  const s = text.replace(/\s+/g, '').replace(/[кК]/g, 'd').replace(/[−–]/g, '-')
  if (!s || !/^[\d d+-]+$/.test(s)) return null
  const dice: Dice[] = []
  let flat = 0
  for (const m of s.matchAll(/([+-]?)(\d*)d(\d+)|([+-]?)(\d+)/g)) {
    if (m[3]) {
      const n = Number(m[2] || 1) * (m[1] === '-' ? -1 : 1)
      if (n > 0) dice.push({ n, d: Number(m[3]) })
    } else if (m[5]) flat += Number(m[5]) * (m[4] === '-' ? -1 : 1)
  }
  return dice.length || flat ? { dice, flat } : null
}

export const diceAvg = (dice: Dice[]) => dice.reduce((s, x) => s + (x.n * (x.d + 1)) / 2, 0)
export const attackAvg = (a: SimAttack) => Math.max(0, diceAvg(a.dice) + a.flat)

/** Вероятность попасть: 1 — всегда промах, 20 — всегда попадание */
export const hitChance = (bonus: number, ac: number) => Math.min(0.95, Math.max(0.05, (21 - (ac - bonus)) / 20))

/** Средний урон за раунд по цели с этим КД (с критами) */
export function expectedDpr(attacks: SimAttack[], ac: number): number {
  return attacks.reduce((s, a) => s + hitChance(a.bonus, ac) * attackAvg(a) + 0.05 * diceAvg(a.dice), 0)
}

/* ---------- монстры ---------- */

/** Средние числа по ПО (Руководство мастера 2014, «Характеристики монстров по ПО») */
const CR_TABLE: [cr: number, ac: number, hp: number, atk: number, dpr: number][] = [
  [0, 12, 4, 3, 1], [0.125, 13, 21, 3, 3], [0.25, 13, 42, 3, 5], [0.5, 13, 60, 3, 8], [1, 13, 78, 3, 14],
  [2, 13, 93, 3, 20], [3, 13, 108, 4, 26], [4, 14, 123, 5, 32], [5, 15, 138, 6, 38], [6, 15, 153, 6, 44],
  [7, 15, 168, 6, 50], [8, 16, 183, 7, 56], [9, 16, 198, 7, 62], [10, 17, 213, 7, 68], [11, 17, 228, 8, 74],
  [12, 17, 243, 8, 80], [13, 18, 258, 8, 86], [14, 18, 273, 8, 92], [15, 18, 288, 8, 98], [16, 18, 303, 9, 104],
  [17, 19, 318, 10, 110], [18, 19, 333, 10, 116], [19, 19, 348, 10, 122], [20, 19, 378, 10, 140], [21, 19, 423, 11, 158],
  [22, 19, 468, 11, 176], [23, 19, 513, 11, 194], [24, 19, 558, 12, 212], [25, 19, 603, 12, 230], [26, 19, 648, 12, 248],
  [27, 19, 693, 13, 266], [28, 19, 738, 13, 284], [29, 19, 783, 13, 302], [30, 19, 828, 14, 320],
]

export function crRow(cr: number | null | undefined) {
  const c = cr ?? 0
  let row = CR_TABLE[0]
  for (const r of CR_TABLE) if (r[0] <= c) row = r
  return { ac: row[1], hp: row[2], atk: row[3], dpr: row[4] }
}

const WORD_COUNT: Record<string, number> = { одну: 1, одна: 1, две: 2, два: 2, три: 3, четыре: 4, пять: 5, шесть: 6 }

/** Сколько атак даёт Мультиатака: «совершает три атаки: одну укусом и две когтями» → 3 */
export function multiattackCount(text: string): number {
  const first = text.toLowerCase().split(/[.:]/).find((s) => /совершает|атак/.test(s)) ?? ''
  const m = /совершает\s+(?:или\s+)?(одну|одна|две|два|три|четыре|пять|шесть|\d+)\s+/.exec(first)
  if (!m) return 1
  return WORD_COUNT[m[1]] ?? (Number(m[1]) || 1)
}

/** Атаки из текста действий: бонус к попаданию и урон при попадании */
export function parseAttacks(text: string): SimAttack[] {
  const out: SimAttack[] = []
  const t = text.replace(/ /g, ' ')
  const re = /(?:([+−-])\s*(\d+)\s*к\s+попаданию|[Бб]росок[^:.]{0,40}атаки[^:]{0,30}:\s*([+−-])\s*(\d+))/g
  for (const m of t.matchAll(re)) {
    const bonus = Number(m[2] ?? m[4]) * ((m[1] ?? m[3]) === '+' ? 1 : -1)
    const rest = t.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 400)
    const hit = /Попадание\s*:\s*([^]*?)(?=(?:[+−-]\s*\d+\s*к\s+попаданию)|[Бб]росок[^:.]{0,40}атаки|$)/.exec(rest)
    if (!hit) continue
    const clause = hit[1].split(/\.\s+(?=[А-ЯЁ])/)[0]
    // «6 (1к4 + 4) колющего урона плюс 7 (2к6) урона ядом» — все части урона
    let dice: Dice[] = []
    let flat = 0
    for (const part of clause.matchAll(/(\d+)\s*\(([^)]+)\)/g)) {
      const p = parseDice(part[2])
      if (p) {
        dice = dice.concat(p.dice)
        flat += p.flat
      } else flat += Number(part[1])
    }
    if (!dice.length && !flat) {
      // «Попадание: 1 колющего урона» — только число
      const bare = /^\s*[^\d]{0,20}?(\d+)/.exec(clause)
      if (bare) flat = Number(bare[1])
    }
    if (dice.length || flat > 0) out.push({ bonus, dice, flat })
  }
  return out
}

const traitText = (list: CreatureTrait[] | null | undefined) => (list ?? []).map((t) => `${t.name ?? ''}. ${t.description ?? ''}`).join('\n')

/** Монстр для прогноза: атаки из статблока, иначе — средние по ПО */
export function monsterUnit(c: Creature, key: string, name: string): SimUnit & { parsed: boolean } {
  const row = crRow(c.challenge_rating)
  const text = traitText(c.actions)
  const pool = parseAttacks(text).sort((a, b) => attackAvg(b) - attackAvg(a))
  const hp = Math.max(1, c.hp || row.hp)
  const ac = c.ac || row.ac
  if (!pool.length) {
    // ни одной атаки не прочиталось: средний урон по ПО — двумя атаками
    const per = Math.max(1, Math.round(row.dpr / 2))
    return { key, name, hp, ac, attacks: [0, 1].map(() => ({ bonus: row.atk, dice: [], flat: per })), parsed: false }
  }
  const multi = (c.actions ?? []).find((a) => /мультиатак/i.test(a.name ?? '') || /^мультиатак/i.test(a.description ?? ''))
  const count = multi ? multiattackCount(`${multi.description ?? ''}`) : 1
  // при Мультиатаке чередуем две самые сильные атаки («укус и две когтями»)
  const top = pool.slice(0, Math.min(2, pool.length))
  const attacks = Array.from({ length: Math.max(1, count) }, (_, i) => top[i % top.length])
  return { key, name, hp, ac, attacks, parsed: true }
}

/* ---------- герои ---------- */

export const profBonus = (level: number) => 2 + Math.floor((Math.max(1, level) - 1) / 4)

/**
 * Средний герой уровня без листа: одна-две атаки и добавка раз в ход, растущая с уровнем
 * (в среднем по классам: Скрытая атака, кара, заклинания) — ~9 урона за раунд на 1-м, ~20 на 5-м, ~30 на 11-м.
 */
export function typicalHero(level: number, key: string, name: string): SimUnit {
  const L = Math.min(20, Math.max(1, level))
  const mod = L >= 8 ? 5 : L >= 4 ? 4 : 3
  const attack: SimAttack = { bonus: mod + profBonus(L), dice: [{ n: 1, d: 8 }], flat: mod }
  return {
    key,
    name,
    hp: 10 + (L - 1) * 7,
    ac: L >= 17 ? 18 : L >= 11 ? 17 : L >= 5 ? 16 : 15,
    attacks: L >= 5 ? [attack, attack] : [attack],
    onHit: [{ n: Math.ceil(L / 2), d: 6 }],
  }
}

/** Заговор-атака: к10, костей больше на 5, 11 и 17 уровнях */
export const cantripTier = (level: number) => (level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1)
export const cantripDice = (level: number): Dice[] => [{ n: cantripTier(level), d: 10 }]

/** Урон заклинаний по кругу ячейки (Руководство мастера, «Урон заклинаний»): одна цель и по площади */
const SPELL_SINGLE = [2, 3, 5, 6, 8, 10, 11, 12, 15] // к10
const SPELL_AREA = [2, 4, 6, 7, 8, 11, 12, 13, 14] // к6
const AREA_TARGETS = 3
/** доля монстров, проваливших спасбросок от заклинания */
const SAVE_FAIL = 0.55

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

/* ---------- бой ---------- */

export interface HeroOutcome {
  key: string
  name: string
  /** доля боёв, где герой падал до 0 хитов */
  down: number
  /** средний остаток хитов в долях от максимума */
  hpLeft: number
  /** средний урон за свой ход (с заклинаниями и способностями) */
  dpr: number
}

export interface SimResult {
  runs: number
  /** партия победила (все противники повержены) */
  win: number
  /** победила и никто из героев не упал */
  clean: number
  /** все герои пали */
  wipe: number
  /** средняя длина боя в раундах */
  rounds: number
  /** сколько героев в среднем падает */
  downs: number
  heroes: HeroOutcome[]
  /** урон за раунд в разыгранных боях: всей партии и всех противников */
  partyDpr: number
  enemyDpr: number
}

const MAX_ROUNDS = 20
/**
 * Разброс удачи стороны на весь бой: ±30% урона (треугольное распределение). Это всё, чего модель не знает —
 * тактика, местность, контроль, удачные заклинания; без него исход скачет между 0% и 100%.
 */
export const SWING = 0.3

/** Повторяемый генератор: один и тот же состав даёт один и тот же прогноз */
export function seededRng(seed = 1): Rng {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const roll = (rng: Rng, d: number) => 1 + Math.floor(rng() * d)

function rollDice(dice: Dice[], crit: boolean, rng: Rng): number {
  let s = 0
  for (const x of dice) for (let i = 0; i < x.n * (crit ? 2 : 1); i++) s += roll(rng, x.d)
  return s
}

interface Fighter {
  u: SimUnit
  side: 0 | 1
  i: number
  hp: number
  init: number
  slots: number[]
  smites: number[]
  bursts: number[]
  dealt: number
  turns: number
}

export function simulate(heroes: SimUnit[], monsters: SimUnit[], runs = 2000, rng: Rng = Math.random): SimResult {
  const empty: SimResult = { runs: 0, win: 0, clean: 0, wipe: 0, rounds: 0, downs: 0, heroes: heroes.map((h) => ({ key: h.key, name: h.name, down: 0, hpLeft: 1, dpr: 0 })), partyDpr: 0, enemyDpr: 0 }
  if (!heroes.length || !monsters.length) return empty

  let wins = 0
  let cleans = 0
  let wipes = 0
  let roundsSum = 0
  let downsSum = 0
  let partyDealt = 0
  let enemyDealt = 0
  const downs = new Array<number>(heroes.length).fill(0)
  const hpLeft = new Array<number>(heroes.length).fill(0)
  const dealt = new Array<number>(heroes.length).fill(0)
  const turns = new Array<number>(heroes.length).fill(0)

  const make = (u: SimUnit, side: 0 | 1, i: number): Fighter => ({
    u,
    side,
    i,
    hp: u.hp,
    init: rng(),
    slots: [...(u.spells?.slots ?? [])],
    smites: [...(u.smites ?? [])],
    bursts: (u.bursts ?? []).map((b) => b.uses),
    dealt: 0,
    turns: 0,
  })

  for (let r = 0; r < runs; r++) {
    const units = [...heroes.map((u, i) => make(u, 0, i)), ...monsters.map((u, i) => make(u, 1, i))].sort((a, b) => b.init - a.init)
    const alive = (side: number) => units.filter((x) => x.side === side && x.hp > 0)
    const luck = [1 + (rng() + rng() - 1) * SWING, 1 + (rng() + rng() - 1) * SWING]
    const hurt = (actor: Fighter, target: Fighter, amount: number) => {
      const d = Math.max(0, Math.round(amount * luck[actor.side] * (target.u.resist ?? 1)))
      target.hp -= d
      actor.dealt += d
    }
    // герои добивают самого раненого, монстры бьют кого попало
    const pickTarget = (actor: Fighter) => {
      const foes = alive(1 - actor.side)
      if (!foes.length) return null
      return actor.side === 0 ? foes.reduce((a, b) => (b.hp < a.hp ? b : a)) : foes[Math.floor(rng() * foes.length)]
    }

    let round = 0
    while (round < MAX_ROUNDS && alive(0).length && alive(1).length) {
      round++
      for (const actor of units) {
        if (actor.hp <= 0) continue
        actor.turns++
        const u = actor.u
        let landed = false
        const strike = (atk: SimAttack) => {
          const target = pickTarget(actor)
          if (!target) return
          const d20 = roll(rng, 20)
          if (d20 === 1) return
          const crit = d20 >= (u.critMin ?? 20)
          if (!crit && d20 + atk.bonus < target.u.ac) return
          let dmg = rollDice(atk.dice, crit, rng) + atk.flat
          if (!landed) {
            landed = true
            if (u.onHit) dmg += rollDice(u.onHit, crit, rng)
            const smite = actor.smites.shift()
            if (smite) dmg += rollDice([{ n: smite, d: 8 }], crit, rng)
          }
          hurt(actor, target, dmg)
        }

        // действие: заклинание из ячейки, пока они есть, иначе атаки
        const lvl = actor.slots.length ? actor.slots.findLastIndex((n) => n > 0) : -1
        if (u.spells && lvl >= 0) {
          actor.slots[lvl]--
          const foes = alive(1 - actor.side)
          if (u.spells.area && foes.length >= 2) {
            const targets = [...foes].sort(() => rng() - 0.5).slice(0, AREA_TARGETS)
            const base = rollDice([{ n: SPELL_AREA[lvl], d: 6 }], false, rng)
            for (const t of targets) hurt(actor, t, rng() < SAVE_FAIL ? base : Math.floor(base / 2))
          } else strike({ bonus: u.spells.attack, dice: [{ n: SPELL_SINGLE[lvl], d: 10 }], flat: 0 })
        } else {
          for (const atk of u.attacks) strike(atk)
          ;(u.bursts ?? []).forEach((b, i) => {
            if (actor.bursts[i] <= 0) return
            actor.bursts[i]--
            for (const atk of b.attacks) strike(atk)
          })
        }
        for (const atk of u.bonusAttacks ?? []) strike(atk)
      }
    }
    const heroesLeft = alive(0).length
    if (!alive(1).length) {
      wins++
      if (heroesLeft === heroes.length) cleans++
    }
    if (!heroesLeft) wipes++
    roundsSum += round
    for (const x of units) {
      if (x.side !== 0) {
        enemyDealt += x.dealt
        continue
      }
      partyDealt += x.dealt
      dealt[x.i] += x.dealt
      turns[x.i] += x.turns
      if (x.hp <= 0) {
        downs[x.i]++
        downsSum++
      }
      hpLeft[x.i] += Math.max(0, x.hp) / x.u.hp
    }
  }

  return {
    runs,
    win: wins / runs,
    clean: cleans / runs,
    wipe: wipes / runs,
    rounds: roundsSum / runs,
    downs: downsSum / runs,
    heroes: heroes.map((h, i) => ({ key: h.key, name: h.name, down: downs[i] / runs, hpLeft: hpLeft[i] / runs, dpr: turns[i] ? dealt[i] / turns[i] : 0 })),
    partyDpr: roundsSum ? partyDealt / roundsSum : 0,
    enemyDpr: roundsSum ? enemyDealt / roundsSum : 0,
  }
}

/** Итог словами: по шансу победы, победы без потерь и гибели партии */
export function verdict(r: SimResult): { label: string; tone: 0 | 1 | 2 | 3 | 4 } {
  if (!r.runs) return { label: '—', tone: 0 }
  if (r.win >= 0.95 && r.clean >= 0.75) return { label: 'Лёгкая победа', tone: 1 }
  if (r.win >= 0.85) return { label: 'Победа с потерями', tone: 2 }
  if (r.win >= 0.6) return { label: 'Рискованно', tone: 3 }
  return { label: r.win >= 0.3 ? 'Скорее поражение' : 'Почти верная гибель', tone: 4 }
}

/* ---------- снимок героя из листа ---------- */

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
    const beam: SimAttack = { kind: 'spell', bonus: h.spellAttack, dice: [{ n: 1, d: 10 }, ...(h.pact ? [{ n: 1, d: 6 }] : [])], flat: warlock >= 2 ? Math.max(0, mod('cha')) : 0 }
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
