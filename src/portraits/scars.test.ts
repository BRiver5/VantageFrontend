import { describe, expect, it } from 'vitest'
// @ts-expect-error — модуль без описания типов
import { relief, RW, PX } from './flesh.mjs'
// @ts-expect-error — модуль без описания типов
import { fromTags } from './people.mjs'
// @ts-expect-error — модуль без описания типов
import { drag, scarify, SCARS, wounds } from './scars.mjs'

const cell = (x: number, y: number) => (Math.floor((8.6 - y) * PX) * RW + Math.floor((x + 1) * PX)) * 4 + 3

describe('шрамы', () => {
  it('без шрама кожа прежняя', () => {
    expect(wounds({ seed: 3 })).toBeNull()
    expect(relief({}, 3, null, true).pull).toBeNull()
  })
  it('тот же НИП — тот же рубец, у другого свой', () => {
    const at = (seed: number) => wounds({ seed, scar: 'nose' }).cuts[0].p
    expect(at(4)).toEqual(at(4))
    expect(at(4)).not.toEqual(at(5))
  })
  it('каждый рубец лежит на лице и оставляет ткань', () => {
    for (const kind in SCARS) {
      const w = wounds({ seed: 7, scars: [kind] }),
        [H, B, M] = [0, 0, 0].map(() => new Float32Array(200 * 260))
      scarify(w, H, B, M, 200, 260, 100)
      const n = M.filter(v => v < -2).length
      expect(n, kind).toBeGreaterThan(8)
      for (const c of w.cuts) for (const [x, y] of c.p) expect(Math.abs(x) < 0.8 && y > 6 && y < 8.3, kind).toBe(true)
    }
  })
  it('рассечённая губа тянет вверх только верхнюю', () => {
    const pull = drag(wounds({ seed: 2, scar: 'lip' }))
    expect(pull(0.108, 6.7, 1.45)[1]).toBeGreaterThan(0.02)
    expect(pull(0.108, 6.58, 1.45)[1]).toBe(0)
    expect(pull(-0.3, 7.4, 1.2)).toEqual([0, 0, 0])
  })
  it('сторона зеркалит путь', () => {
    const [a, b] = [1, -1].map(side => wounds({ seed: 2, scars: [{ kind: 'cheek', side }] }).moves[0])
    expect(a[0]).toBeCloseTo(-b[0])
  })
  it('слова становятся шрамами', () => {
    const got = (scar: string) => fromTags({ people: 'человек', sex: 'm', age: 'взрослый', hair: 'русые', scar, clothes: 'рубаха' }, 5).scar
    expect(['через нос', 'рассечена губа', 'рассечена бровь', 'через левый глаз', 'углы рта', 'на руке', 'через всё лицо'].map(got)).toEqual(['nose', 'lip', 'brow', 'eye', 'smile', undefined, 'slash'])
  })
  it('ткань отмечена в пигменте', () => {
    const w = wounds({ seed: 7, scars: ['cross'] }),
      { map } = relief({}, 7, null, true, w),
      c = w.cuts[0].p[Math.floor(w.cuts[0].p.length / 2)]
    expect(map[cell(c[0], c[1])]).toBeLessThan(-1)
  })
})
