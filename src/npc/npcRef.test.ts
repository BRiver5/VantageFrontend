import { describe, expect, it } from 'vitest'
import type { GeneratedSet, NpcRef } from '../api/namegen'
import { npcHref, personRef, refFrom, refQuery, setRef } from './npcRef'

const back = (ref: NpcRef) => refFrom(new URLSearchParams(npcHref(ref).split('?')[1]))

describe('ссылка на НИП', () => {
  it('возвращается из адреса той же', () => {
    const ref: NpcRef = {
      seed: 42,
      theme: 'north',
      options: { people: 'dwarf', mark: 'scar' },
      fixed: { name: 'Бруно «Три Гвоздя»', occupation: 'держит трактир «Сом & Ко»', secret: 'должна храму' },
      state: { people: 'дварф', sex: 'm', gen: 'dwarf' },
      rolls: ['trait', 'appearance~smith', 'trait'],
    }
    expect(back(ref)).toEqual(ref)
    expect(back({ seed: 0, theme: 'none' })).toEqual({ seed: 0, theme: 'none' })
  })
  it('человек из набора несёт имя, роль и народ', () => {
    const p = { line: null, name: 'Мила', people: 'человек', sex: 'f' as const, gen: '', role: '', seed: 7 }
    expect(personRef(p, null)).toEqual({ seed: 7, theme: 'none', fixed: { name: 'Мила' }, state: { people: 'человек', sex: 'f' } })
  })
  it('старая ссылка без зерна открывает человека по имени, чужое в адресе не мешает', () => {
    expect(refFrom(new URLSearchParams('person=Мила&people=человек&sex=f&theme=none'))).toEqual({
      theme: 'none',
      fixed: { name: 'Мила' },
      state: { people: 'человек', sex: 'f' },
    })
    expect(refFrom(new URLSearchParams('q=дракон'))).toBeNull()
    expect(refFrom(new URLSearchParams('seed=-1'))).toBeNull()
    expect(refFrom(new URLSearchParams('seed=1&r=trait.%3Cb%3E'))).toEqual({ seed: 1, rolls: ['trait'] })
  })
  it('набор без зерна ссылкой не повторить, пустые настройки в адрес не идут', () => {
    const set = { seed: null, theme: null, options: { people: 'any', age: '' }, state: {} } as unknown as GeneratedSet
    expect(setRef(set, {})).toBeNull()
    expect(refQuery(setRef({ ...set, seed: 3 }, {})!).toString()).toBe('seed=3&theme=none')
  })
})
