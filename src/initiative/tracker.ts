/**
 * Трекер инициативы: чистая логика без React. Бой — список участников, номер
 * раунда и id того, чей сейчас ход. Всё неизменяемое: каждая функция
 * возвращает новый бой.
 */

export type Side = 'hero' | 'monster'

export interface Combatant {
  id: string
  name: string
  side: Side
  /** результат броска инициативы; null — ещё не бросал */
  init: number | null
  /** модификатор инициативы (у монстров — модификатор Ловкости) */
  bonus: number
  hp: number
  maxHp: number
  temp: number
  ac: number | null
  /** существо бестиария — для ссылки на статблок */
  creatureId?: string
  /** персонаж игрока, если герой взят из «Моих персонажей» */
  characterId?: string
  image?: string | null
  cr?: number | null
  /** герой из листа: то, что мастеру нужно видеть в бою */
  hero?: HeroInfo
  /** поддерживает концентрацию на заклинании */
  concentration?: boolean
}

/** Ячейка заклинаний героя: pact — ячейки договора колдуна */
export interface SlotPool {
  level: number
  pact: boolean
  max: number
  used: number
}

export interface HeroInfo {
  /** пассивная Внимательность */
  passive?: number
  /** СЛ спасброска от заклинаний */
  dc?: number | null
  speed?: number
  slots?: SlotPool[]
}

export interface Encounter {
  list: Combatant[]
  /** 0 — бой не начат */
  round: number
  /** чей ход; null — бой не начат */
  turn: string | null
}

export const EMPTY_ENCOUNTER: Encounter = { list: [], round: 0, turn: null }

export type Rng = () => number

export const d20 = (rng: Rng = Math.random) => 1 + Math.floor(rng() * 20)

let seq = 0
export const newId = () => `c${Date.now().toString(36)}${(seq++).toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`

/**
 * Порядок ходов: выше инициатива — раньше; при равенстве — больший модификатор,
 * потом герои раньше монстров, потом по имени. Кто ещё не бросал — в конце.
 */
export function turnOrder(list: Combatant[]): Combatant[] {
  return [...list].sort((a, b) => {
    if (a.init === null || b.init === null) {
      if (a.init === b.init) return a.name.localeCompare(b.name, 'ru', { numeric: true })
      return a.init === null ? 1 : -1
    }
    if (b.init !== a.init) return b.init - a.init
    if (b.bonus !== a.bonus) return b.bonus - a.bonus
    if (a.side !== b.side) return a.side === 'hero' ? -1 : 1
    return a.name.localeCompare(b.name, 'ru', { numeric: true })
  })
}

export const isDown = (c: Combatant) => c.hp <= 0

/** Монстр с 0 хитов выбыл и ход пропускает; герой при 0 ходит — бросает спасброски от смерти */
const takesTurn = (c: Combatant) => c.init !== null && !(c.side === 'monster' && isDown(c))

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Имя без повторов: «Гоблин», затем «Гоблин 2», «Гоблин 3». Простое «Гоблин»
 * считается первым.
 */
export function uniqueName(base: string, list: Combatant[]): string {
  const name = base.trim() || 'Существо'
  const re = new RegExp(`^${escapeRe(name)}(?: (\\d+))?$`)
  let max = 0
  for (const c of list) {
    const m = c.name.match(re)
    if (m) max = Math.max(max, m[1] ? Number(m[1]) : 1)
  }
  return max === 0 ? name : `${name} ${max + 1}`
}

/**
 * Урон (amount < 0) сначала снимает временные хиты, потом обычные, не ниже 0.
 * Лечение (amount > 0) — до максимума; временные не трогает.
 */
export function applyHp(c: Combatant, amount: number): Combatant {
  if (!Number.isFinite(amount) || amount === 0) return c
  if (amount > 0) return { ...c, hp: Math.min(c.maxHp, Math.max(0, c.hp) + amount) }
  const dmg = -amount
  const fromTemp = Math.min(c.temp, dmg)
  const hp = Math.max(0, c.hp - (dmg - fromTemp))
  // на 0 хитов существо недееспособно — концентрация обрывается
  return { ...c, temp: c.temp - fromTemp, hp, ...(hp === 0 && c.concentration ? { concentration: false } : {}) }
}

/**
 * СЛ спасброска Телосложения, чтобы удержать концентрацию после урона: 10 или половина урона,
 * если она больше (по правилам 2024 — не больше 30). Урон, поглощённый временными хитами, тоже считается.
 */
export const concentrationDc = (damage: number) => Math.min(30, Math.max(10, Math.floor(Math.max(0, damage) / 2)))

/** Временные хиты не складываются: остаётся большее */
export const setTemp = (c: Combatant, temp: number): Combatant => ({ ...c, temp: Math.max(c.temp, Math.max(0, Math.floor(temp))) })

export function addCombatants(e: Encounter, items: Omit<Combatant, 'id'>[]): Encounter {
  const list = [...e.list]
  for (const it of items) list.push({ ...it, id: newId(), name: uniqueName(it.name, list) })
  return { ...e, list }
}

export function updateCombatant(e: Encounter, id: string, patch: Partial<Combatant> | ((c: Combatant) => Combatant)): Encounter {
  const apply = (c: Combatant) => (typeof patch === 'function' ? patch(c) : { ...c, ...patch })
  return { ...e, list: e.list.map((c) => (c.id === id ? apply(c) : c)) }
}

export function removeCombatant(e: Encounter, id: string): Encounter {
  // убираем того, кто ходит, — ход переходит к следующему в том же раунде
  let turn = e.turn
  if (turn === id) {
    const order = turnOrder(e.list).filter((c) => c.id === id || takesTurn(c))
    const i = order.findIndex((c) => c.id === id)
    const after = order.slice(i + 1).find((c) => c.id !== id)
    turn = after?.id ?? order.find((c) => c.id !== id)?.id ?? null
  }
  const list = e.list.filter((c) => c.id !== id)
  return { list, round: list.length ? e.round : 0, turn: list.length ? turn : null }
}

/** Бросить инициативу: монстрам, всем или только тем, у кого её нет */
export function rollInitiative(e: Encounter, who: 'monsters' | 'missing' | 'all', rng: Rng = Math.random): Encounter {
  const pick = (c: Combatant) => (who === 'all' ? true : who === 'monsters' ? c.side === 'monster' : c.init === null)
  return { ...e, list: e.list.map((c) => (pick(c) ? { ...c, init: d20(rng) + c.bonus } : c)) }
}

/** Результаты броска (3D-кости) — участникам по порядку: к20 + модификатор */
export function applyRolls(e: Encounter, ids: string[], values: number[]): Encounter {
  const by = new Map(ids.map((id, i) => [id, values[i]]))
  return {
    ...e,
    list: e.list.map((c) => {
      const v = by.get(c.id)
      return v == null || !Number.isFinite(v) ? c : { ...c, init: v + c.bonus }
    }),
  }
}

/** Нажатие на кружок ячейки: на занятый — освободить его и правее, на свободный — занять до него */
export function toggleSlot(c: Combatant, pool: number, pip: number): Combatant {
  const slots = c.hero?.slots
  if (!slots?.[pool]) return c
  const next = slots.map((s, i) => (i === pool ? { ...s, used: pip < s.used ? pip : Math.min(s.max, pip + 1) } : s))
  return { ...c, hero: { ...c.hero, slots: next } }
}

/** Следующий ход; после последнего — новый раунд. Не начатый бой начинается с первого. */
export function nextTurn(e: Encounter): Encounter {
  const order = turnOrder(e.list).filter(takesTurn)
  if (!order.length) return e
  const i = e.turn ? order.findIndex((c) => c.id === e.turn) : -1
  if (!e.turn || e.round === 0) return { ...e, round: 1, turn: order[0].id }
  // текущий выбыл из очереди (снят бросок, монстр пал) — ищем, кто идёт после него по общему порядку
  if (i < 0) {
    const full = turnOrder(e.list)
    const at = full.findIndex((c) => c.id === e.turn)
    const after = full.slice(at + 1).find(takesTurn)
    return after ? { ...e, turn: after.id } : { ...e, round: e.round + 1, turn: order[0].id }
  }
  if (i + 1 < order.length) return { ...e, turn: order[i + 1].id }
  return { ...e, round: e.round + 1, turn: order[0].id }
}

export function prevTurn(e: Encounter): Encounter {
  const order = turnOrder(e.list).filter(takesTurn)
  if (!order.length || !e.turn || e.round === 0) return e
  const i = order.findIndex((c) => c.id === e.turn)
  if (i > 0) return { ...e, turn: order[i - 1].id }
  if (e.round <= 1) return e
  return { ...e, round: e.round - 1, turn: order[order.length - 1].id }
}

/** Закончить бой: раунд и ход сбрасываются, броски стираются, хиты остаются */
export const endCombat = (e: Encounter): Encounter => ({ list: e.list.map((c) => ({ ...c, init: null })), round: 0, turn: null })

/** Убрать павших монстров */
export function removeDefeated(e: Encounter): Encounter {
  let out = e
  for (const c of e.list) if (c.side === 'monster' && isDown(c)) out = removeCombatant(out, c.id)
  return out
}

/** «8 к 8 + 16» / «2d6-1» → бросок; null — формулу не разобрать */
export function rollFormula(formula: string | null | undefined, rng: Rng = Math.random): number | null {
  const m = formula?.match(/(\d+)\s*[кkdд]\s*(\d+)(?:\s*([+\-−])\s*(\d+))?/i)
  if (!m) return null
  const n = Number(m[1])
  const sides = Number(m[2])
  if (!n || !sides || n > 200) return null
  let total = m[3] ? (m[3] === '+' ? 1 : -1) * Number(m[4]) : 0
  for (let k = 0; k < n; k++) total += 1 + Math.floor(rng() * sides)
  return Math.max(1, total)
}

export const abilityMod = (score: number | null | undefined) => Math.floor(((score ?? 10) - 10) / 2)

/** Разбор поля ввода инициативы: пусто — нет броска */
export function parseInit(text: string): number | null {
  const t = text.trim().replace('−', '-')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? Math.trunc(n) : null
}

/* ---------- хранение ---------- */

const KEY = 'vantage.initiative.v1'

export function loadEncounter(): Encounter {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return EMPTY_ENCOUNTER
    const e = JSON.parse(raw) as Encounter
    if (!Array.isArray(e?.list)) return EMPTY_ENCOUNTER
    return { list: e.list, round: Number(e.round) || 0, turn: typeof e.turn === 'string' ? e.turn : null }
  } catch {
    return EMPTY_ENCOUNTER
  }
}

export function saveEncounter(e: Encounter): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(e))
  } catch {
    /* приватный режим / переполнено — трекер просто не переживёт перезагрузку */
  }
}
