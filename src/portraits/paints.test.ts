import { describe, expect, it } from 'vitest'
// @ts-expect-error модуль без типов
import { GROUPS, MARKS } from './marks.mjs'
// @ts-expect-error модуль без типов
import { PAINTS } from './oil.mjs'
// @ts-expect-error модуль без типов
import { BROWS, CHEEKS, EYES, faceOf, FACES, JAWS, MOUTHS, NOSES, spotsOf, TOPS } from './paints.mjs'
// @ts-expect-error модуль без типов
import { fromTags } from './people.mjs'

type Face = Record<'brow' | 'eye' | 'nose' | 'mouth' | 'cheek' | 'jaw' | 'top' | 'skin', string>
const all = (['m', 'f'] as const).flatMap((s) => (Object.entries(FACES[s]) as [string, Face][]).map(([name, q]) => ({ s, name, q })))

describe('росписи лица', () => {
  it('их сто, и все разные', () => {
    expect(all).toHaveLength(100)
    expect(new Set(all.map(({ s, q }) => s + Object.values(q).join())).size).toBe(100)
  })
  it('каждое слово есть в таблицах', () => {
    for (const { s, name, q } of all)
      for (const [table, word] of [
        [BROWS, q.brow],
        [EYES, q.eye],
        [NOSES, q.nose],
        [MOUTHS, q.mouth],
        [CHEEKS, q.cheek],
        [JAWS, q.jaw],
        [TOPS, q.top],
        [PAINTS[s], q.skin],
      ])
        expect(table, `${name}: ${word}`).toHaveProperty(word)
  })
  it('роспись кладёт только настоящие пятна', () => {
    for (const { s, q } of all)
      for (const k in spotsOf(q, { seed: 3, f: s === 'f', old: 1, smile: 1, frown: 1, thin: 1 })) expect(MARKS).toHaveProperty([k.replace(/:[lr]$/, '')])
    expect(GROUPS).toHaveProperty('нос')
  })
  it('тот же номер — та же роспись, молодым без морщин', () => {
    expect(faceOf(77, true)).toBe(faceOf(77, true))
    for (let i = 0; i < 300; i++) expect(FACES.m[faceOf(i, false, undefined, true)].top).not.toBe('в морщинах')
  })
  it('новому лицу роспись не нужна: кожа у него объёмная', () => {
    expect(fromTags({ people: 'человек', sex: 'f' }, 5).face).toBeUndefined()
    expect(fromTags({ people: 'полуорк', sex: 'm' }, 5).face).toBeUndefined()
  })
})
