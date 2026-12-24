import { describe, expect, it } from 'vitest'
import type { Preset } from './actionPresets'
import { basicAction, countPicks, hitChance, targetingFor, togglePick } from './deed'

const mech = (over: object) => ({ range: { kind: 'feet', ft: 60 }, damage: [], ...over }) as unknown as Preset['mech']
const spell = (over: object) => ({ look: 'spell', name: 'Заклинание', mech: mech(over) }) as unknown as Preset

describe('кого выбирают целью', () => {
  it('оружие — одна цель, приём на себя — без цели', () => {
    expect(targetingFor({ look: 'weapon', name: 'Меч' } as unknown as Preset, true)).toEqual({ kind: 'pick', max: 1, repeat: false })
    expect(targetingFor({ look: 'weapon', name: 'Ярость', self: true } as unknown as Preset, true)).toEqual({ kind: 'none', self: true })
  })
  it('снаряды можно пустить в одну цель', () => {
    expect(targetingFor(spell({ projectiles: { count: 3, damage: { type: 'force' } } }), false)).toEqual({ kind: 'pick', max: 3, repeat: true })
  })
  it('без карты область собирают целями, рассказ — без цели', () => {
    expect(targetingFor(spell({ area: { shape: 'cone', size_ft: 60 }, save: { ability: 'con' } }), false)).toMatchObject({ kind: 'pick' })
    expect(targetingFor(spell({}), false)).toEqual({ kind: 'none', self: false })
  })
})

describe('отметка целей', () => {
  it('одна цель заменяется, повтор снимает', () => {
    expect(togglePick(['a'], 'b', { max: 1, repeat: false })).toEqual(['b'])
    expect(togglePick(['a', 'b'], 'a', { max: 3, repeat: false })).toEqual(['b'])
  })
  it('снаряды копятся, лишний вытесняет первый', () => {
    const t = { max: 3, repeat: true }
    const all = ['a', 'a', 'b', 'b'].reduce<string[]>((p, id) => togglePick(p, id, t), [])
    expect(all).toEqual(['a', 'b', 'b'])
    expect(countPicks(all)).toEqual({ a: 1, b: 2 })
  })
})

it('шанс попасть: 5–95 %, преимущество бросает дважды', () => {
  expect(hitChance(5, 15)).toBeCloseTo(0.55)
  expect(hitChance(30, 10)).toBe(0.95)
  expect(hitChance(-10, 25)).toBe(0.05)
  expect(hitChance(5, 15, 'adv')).toBeCloseTo(0.7975)
  expect(hitChance(5, 15, 'dis')).toBeCloseTo(0.3025)
})

it('толчок — спасбросок Силы против 8 + хватка', () => {
  expect(basicAction('push', 'я', ['он'], 7)).toMatchObject({ target_ids: ['он'], save: { ability: 'str', dc: 15 }, marks: 'action' })
  expect(basicAction('dash', 'я', [], 0)).toMatchObject({ dash: true })
})
