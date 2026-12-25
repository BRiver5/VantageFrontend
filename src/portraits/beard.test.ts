import { describe, expect, it } from 'vitest'
// @ts-expect-error — модуль без описания типов
import { EDGE, FACED, glsl, JAWS, MOUS, shade, TOP } from './beard.mjs'
// @ts-expect-error — модуль без описания типов
import { fromTags } from './people.mjs'

type Look = { beard?: string; mous?: string | null; beardLen?: number }
const man = (people: string, seed: number, more = {}): Look => fromTags({ people, sex: 'm', age: 'взрослый', hair: 'русые', beard: 'русая', clothes: 'рубаха', ...more }, seed)

describe('бороды', () => {
  it('кривая для шейдера совпадает с кривой щеки в узлах', () => {
    const smoothstep = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
    for (const L of [TOP, EDGE] as number[][][]) for (const [x, y] of L) expect(new Function('smoothstep', 'k', `return ${glsl(L)}`)(smoothstep, x)).toBeCloseTo(y, 2)
  })
  it('у каждой бороды усы из списка или их нет', () => {
    for (const k in JAWS) expect(JAWS[k].mous === null || !!MOUS[JAWS[k].mous]).toBe(true)
  })
  it('тот же НИП — та же борода, а у разных бороды разные', () => {
    const all = Array.from({ length: 60 }, (_, i) => man('дварф', i + 1))
    all.forEach((d, i) => { const e = man('дварф', i + 1); expect([e.beard, e.mous, e.beardLen]).toEqual([d.beard, d.mous, d.beardLen]); expect(FACED(d)).toBeTruthy() })
    expect(new Set(all.map(d => d.beard)).size).toBeGreaterThan(6)
  })
  it('форму можно назвать словом', () => {
    expect(['braid', 'braids']).toContain(man('дварф', 5, { beard_style: 'с косой' }).beard)
    expect(man('человек', 5, { beard_style: 'усы' }).beard).toBe('moustache')
  })
  it('без усов на коже нет их корней', () => {
    expect(shade({ beard: 'strap' })[3]).toBe(-1)
    expect(shade({ beard: 'full' })[3]).toBe(-2)
    expect(shade({ beard: 'moustache', mous: 'pencil' }).slice(1)).toEqual([0, 0, -3])
  })
  it('у орков борода прежняя', () => { for (let i = 1; i < 12; i++) expect(['short', 'full', 'goatee', undefined]).toContain(man('полуорк', i).beard) })
})
