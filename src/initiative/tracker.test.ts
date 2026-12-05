import { describe, expect, it } from 'vitest'
import {
  EMPTY_ENCOUNTER,
  addCombatants,
  applyHp,
  concentrationDc,
  endCombat,
  nextTurn,
  parseInit,
  prevTurn,
  removeCombatant,
  removeDefeated,
  rollFormula,
  rollInitiative,
  setTemp,
  turnOrder,
  uniqueName,
  updateCombatant,
  type Combatant,
  type Encounter,
} from './tracker'

const base = (name: string, init: number | null, extra: Partial<Combatant> = {}): Omit<Combatant, 'id'> => ({
  name,
  side: 'monster',
  init,
  bonus: 0,
  hp: 10,
  maxHp: 10,
  temp: 0,
  ac: 12,
  ...extra,
})

const build = (...items: Omit<Combatant, 'id'>[]) => addCombatants(EMPTY_ENCOUNTER, items)
const names = (e: Encounter) => turnOrder(e.list).map((c) => c.name)
const current = (e: Encounter) => e.list.find((c) => c.id === e.turn)?.name

describe('uniqueName', () => {
  it('numbers repeats starting from 2', () => {
    const e = build(base('Гоблин', 1), base('Гоблин', 1), base('Гоблин', 1), base('Орк', 1))
    expect(e.list.map((c) => c.name)).toEqual(['Гоблин', 'Гоблин 2', 'Гоблин 3', 'Орк'])
  })
  it('does not confuse similar names or regex characters', () => {
    const e = build(base('Гоблин-босс', 1), base('Волк (лютый)', 1))
    expect(uniqueName('Гоблин', e.list)).toBe('Гоблин')
    expect(uniqueName('Волк (лютый)', e.list)).toBe('Волк (лютый) 2')
  })
})

describe('turnOrder', () => {
  it('sorts by init, then bonus, heroes first on a full tie, unrolled last', () => {
    const e = build(
      base('Без броска', null),
      base('Орк', 15, { bonus: 1 }),
      base('Эльф', 15, { bonus: 3 }),
      base('Герой', 12, { side: 'hero', bonus: 2 }),
      base('Гоблин', 12, { bonus: 2 }),
    )
    expect(names(e)).toEqual(['Эльф', 'Орк', 'Герой', 'Гоблин', 'Без броска'])
  })
})

describe('hp', () => {
  const c = { ...base('X', 1), id: 'x', hp: 10, maxHp: 20, temp: 5 } as Combatant
  it('damage eats temp hp first and stops at 0', () => {
    expect(applyHp(c, -3)).toMatchObject({ temp: 2, hp: 10 })
    expect(applyHp(c, -8)).toMatchObject({ temp: 0, hp: 7 })
    expect(applyHp(c, -100)).toMatchObject({ temp: 0, hp: 0 })
  })
  it('healing is capped at max and works from 0', () => {
    expect(applyHp(c, 50).hp).toBe(20)
    expect(applyHp({ ...c, hp: 0 }, 4).hp).toBe(4)
  })
  it('temp hp keeps the larger value', () => {
    expect(setTemp(c, 3).temp).toBe(5)
    expect(setTemp(c, 8).temp).toBe(8)
  })
})

describe('turns', () => {
  const e0 = build(base('A', 20), base('B', 15), base('C', 10))

  it('starts at the top, wraps into a new round', () => {
    let e = nextTurn(e0)
    expect([e.round, current(e)]).toEqual([1, 'A'])
    e = nextTurn(nextTurn(e))
    expect(current(e)).toBe('C')
    e = nextTurn(e)
    expect([e.round, current(e)]).toEqual([2, 'A'])
    e = prevTurn(e)
    expect([e.round, current(e)]).toEqual([1, 'C'])
  })

  it('skips defeated monsters but not downed heroes', () => {
    let e = updateCombatant(e0, e0.list[1].id, { hp: 0 })
    e = nextTurn(nextTurn(e))
    expect(current(e)).toBe('C')
    const hero = build(base('A', 20), base('H', 15, { side: 'hero', hp: 0 }))
    expect(current(nextTurn(nextTurn(hero)))).toBe('H')
  })

  it('removing the active combatant passes the turn on', () => {
    let e = nextTurn(nextTurn(e0)) // ход B
    e = removeCombatant(e, e.turn!)
    expect([e.round, current(e)]).toEqual([1, 'C'])
    e = removeCombatant(e, e.turn!) // C был последним — ход к A
    expect(current(e)).toBe('A')
  })

  it('a turn holder that fell out of the order hands over to the next one', () => {
    let e = nextTurn(nextTurn(e0)) // ход B
    e = updateCombatant(e, e.turn!, { hp: 0 })
    expect(current(nextTurn(e))).toBe('C')
  })

  it('end combat clears rolls and round but keeps hp', () => {
    let e = updateCombatant(nextTurn(e0), e0.list[0].id, { hp: 3 })
    e = endCombat(e)
    expect(e.round).toBe(0)
    expect(e.turn).toBeNull()
    expect(e.list.every((c) => c.init === null)).toBe(true)
    expect(e.list[0].hp).toBe(3)
  })

  it('removeDefeated drops only fallen monsters', () => {
    const e = build(base('M', 10, { hp: 0 }), base('H', 9, { side: 'hero', hp: 0 }), base('N', 8))
    expect(removeDefeated(e).list.map((c) => c.name)).toEqual(['H', 'N'])
  })
})

describe('rolls', () => {
  const fixed = (v: number) => () => v
  it('rolls d20 + bonus for the chosen group', () => {
    const e = build(base('M', null, { bonus: 2 }), base('H', 7, { side: 'hero', bonus: 1 }))
    const max = rollInitiative(e, 'monsters', fixed(0.999))
    expect(max.list.map((c) => c.init)).toEqual([22, 7])
    expect(rollInitiative(e, 'missing', fixed(0)).list.map((c) => c.init)).toEqual([3, 7])
  })
  it('rolls hp formulas in Russian and English notation', () => {
    expect(rollFormula('2 к 6 + 3', fixed(0))).toBe(5)
    expect(rollFormula('3d8−1', fixed(0.999))).toBe(23)
    expect(rollFormula('7', fixed(0))).toBeNull()
  })
  it('parses initiative input', () => {
    expect(parseInit('')).toBeNull()
    expect(parseInit(' 14 ')).toBe(14)
    expect(parseInit('−2')).toBe(-2)
    expect(parseInit('abc')).toBeNull()
  })
})

describe('3D-кости и ячейки', () => {
  it('applyRolls ставит к20 + модификатор только названным', async () => {
    const { applyRolls } = await import('./tracker')
    const e = {
      round: 0,
      turn: null,
      list: [
        { id: 'a', name: 'А', side: 'hero' as const, init: null, bonus: 2, hp: 5, maxHp: 5, temp: 0, ac: 12 },
        { id: 'b', name: 'Б', side: 'monster' as const, init: 7, bonus: -1, hp: 5, maxHp: 5, temp: 0, ac: 12 },
      ],
    }
    const r = applyRolls(e, ['a'], [15])
    expect(r.list.map((c) => c.init)).toEqual([17, 7])
  })

  it('toggleSlot: свободный — занять до него, занятый — освободить', async () => {
    const { toggleSlot } = await import('./tracker')
    const c = { id: 'h', name: 'Г', side: 'hero' as const, init: null, bonus: 0, hp: 5, maxHp: 5, temp: 0, ac: 12, hero: { slots: [{ level: 1, pact: false, max: 4, used: 1 }] } }
    expect(toggleSlot(c, 0, 2).hero?.slots?.[0].used).toBe(3)
    expect(toggleSlot(c, 0, 0).hero?.slots?.[0].used).toBe(0)
    expect(toggleSlot(c, 5, 0)).toBe(c)
  })
})

describe('концентрация', () => {
  const base = { id: 'a', name: 'Маг', side: 'monster' as const, init: 10, bonus: 0, hp: 20, maxHp: 20, temp: 0, ac: 12, concentration: true }
  it('СЛ: 10 или половина урона, не больше 30', () => {
    expect(concentrationDc(7)).toBe(10)
    expect(concentrationDc(22)).toBe(11)
    expect(concentrationDc(23)).toBe(11)
    expect(concentrationDc(90)).toBe(30)
  })
  it('урон не снимает концентрацию, пока хиты больше нуля', () => {
    expect(applyHp(base, -5).concentration).toBe(true)
  })
  it('на 0 хитов концентрация обрывается', () => {
    const c = applyHp(base, -25)
    expect(c.hp).toBe(0)
    expect(c.concentration).toBe(false)
  })
})
