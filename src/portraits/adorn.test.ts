import { describe, expect, it } from 'vitest'
// @ts-expect-error — модуль без описания типов
import { PIERCING, TATTOO } from './adorn.mjs'
// @ts-expect-error — модуль без описания типов
import { ink, PAINTS, TATTOOS } from './ink.mjs'
// @ts-expect-error — модуль без описания типов
import { fromTags } from './people.mjs'
// @ts-expect-error — модуль без описания типов
import { jewels, PIERCINGS } from './pierce.mjs'

const man = { people: 'человек', sex: 'm', age: 'взрослый', hair: 'русые', skin: 'светлая' }
/** Вместо головы — шар: места пирсинга берутся по ближайшей точке, форма не важна */
const ball = () => {
  const V: number[] = []
  for (let j = 1; j < 40; j++)
    for (let i = 0; i < 80; i++) {
      const [a, b] = [(i / 80) * Math.PI * 2, (j / 40) * Math.PI],
        n = [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)],
        p = [n[0] * 0.8, 7.2 + n[1] * 1.3, 0.3 + n[2] * 1.2]
      V.push(...p, ...n, 0, 0, ...p, 1)
    }
  return new Float32Array(V)
}

describe('татуировки и пирсинг', () => {
  it('каждое слово ведёт к готовому рисунку, краске и украшению', () => {
    for (const [kinds, paints = []] of Object.values(TATTOO) as [string[], string[]?][]) {
      for (const k of kinds) expect(TATTOOS, k).toHaveProperty(k)
      for (const p of paints) expect(PAINTS, p).toHaveProperty(p)
    }
    for (const k of (Object.values(PIERCING) as string[][]).flat()) expect(PIERCINGS, k).toHaveProperty(k)
  })
  it('тот же НИП — те же украшения, а лицо от них не меняется', () => {
    const t = { ...man, tattoo: 'змея на шее', piercing: 'кольцо в носу' },
      [a, b, plain] = [fromTags(t, 5), fromTags(t, 5), fromTags(man, 5)]
    expect(a.tattoos[0].kind).toBe('snake')
    expect(a.tattoos).toEqual(b.tattoos)
    expect(a.piercings).toEqual(b.piercings)
    expect(a.m).toEqual(plain.m)
    expect(a.hair).toBe(plain.hair)
  })
  it('орку краска и пирсинг людей не достаются', () => {
    const d = fromTags({ ...man, people: 'полуорк', tattoo: 'змея на шее', piercing: 'кольцо в носу' }, 5)
    expect(d.tattoos).toBeUndefined()
    expect(d.piercings).toBeUndefined()
  })
  it('рисунок смотрит в камеру, а под повязкой уходит на другой глаз', () => {
    const d = fromTags({ ...man, tattoo: 'слеза под глазом', left_eye: 'повязка' }, 7)
    expect(d.patch && d.tattoos[0].side).toBe(-1)
  })
  it('причёска и поворот головы открывают украшение', () => {
    for (let n = 1; n < 60; n++) {
      const brow = fromTags({ ...man, hair_style: 'короткие', tattoo: 'руны на лбу' }, n),
        ear = fromTags({ ...man, hair_style: 'длинные', piercing: 'кольца по краю уха' }, n)
      expect(brow.hair).not.toMatch(/^(wolf|mop|sweepFringe|fringeCrop|choppy|splitFringe)$/)
      expect(ear.hair).toMatch(/^(topBun|tieBack)$/)
      expect(ear.cam.yaw * ear.piercings[0].side).toBeLessThan(-0.35)
    }
  })
  it('пустой список ничего не рисует', () => {
    expect(ink(undefined)).toBeNull()
    expect(ink(['нет такого'])).toBeNull()
    expect(jewels(ball(), undefined)).toEqual([])
  })
  it('каждое украшение — целая сетка у самой кожи', () => {
    const V = ball()
    for (const kind in PIERCINGS)
      for (const { m } of jewels(V, [{ kind, side: -1 }])) {
        expect(m.V.length % 12, kind).toBe(0)
        expect(Math.max(...m.idx), kind).toBeLessThan(m.V.length / 12)
        expect(m.V.every(Number.isFinite), kind).toBe(true)
        for (let i = 0; i < m.V.length; i += 12) expect(Math.hypot(m.V[i], m.V[i + 1] - 7.2, m.V[i + 2] - 0.3), kind).toBeLessThan(1.75)
      }
  })
})
