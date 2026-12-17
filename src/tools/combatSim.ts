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
import { type Dice, type Rng, type SimAttack, type SimUnit } from './combat/dice'

// Части модели лежат в ./combat/, прежние имена — отсюда.
export { attackAvg, diceAvg, expectedDpr, hitChance, parseDice, type Dice, type Rng, type SimAttack, type SimUnit } from './combat/dice'
export { crRow, monsterUnit, multiattackCount, parseAttacks } from './combat/monsters'
export { cantripDice, cantripTier, profBonus, typicalHero } from './combat/typical'
export { heroAttacks, heroSnapshot, heroUnit, type AbilityShort, type HeroSnapshot, type Spend } from './combat/heroes'

/** Урон заклинаний по кругу ячейки (Руководство мастера, «Урон заклинаний»): одна цель и по площади */
const SPELL_SINGLE = [2, 3, 5, 6, 8, 10, 11, 12, 15] // к10
const SPELL_AREA = [2, 4, 6, 7, 8, 11, 12, 13, 14] // к6
const AREA_TARGETS = 3
/** доля монстров, проваливших спасбросок от заклинания */
const SAVE_FAIL = 0.55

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
