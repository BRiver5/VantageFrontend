import { describe, expect, it } from 'vitest'
import type { HomebrewMapPin } from '../../../api/homebrewTypes'
import { fingerprint, reconcile, stamp, untouched } from './origin'
import { subSeed } from './seed'

const pin = (id: string, x: number, label = id): HomebrewMapPin => ({ id, x, y: 0.5, label, icon: 'town', page_id: null })
const gen = (id: string, x: number, key: string, label = id) => stamp('pin', pin(id, x, label), 'settle', key)

describe('сиды стадий', () => {
  it('тот же вход — тот же сид, разные стадии — разные', () => {
    expect(subSeed(42, 'settle')).toBe(subSeed(42, 'settle'))
    expect(subSeed(42, 'settle')).not.toBe(subSeed(42, 'city', 'a1'))
    expect(subSeed(42, 'city', 'a1')).not.toBe(subSeed(43, 'city', 'a1'))
    expect(subSeed(7, 'x')).toBeGreaterThanOrEqual(0)
    expect(subSeed(7, 'x')).toBeLessThan(2 ** 31)
  })
})

describe('происхождение', () => {
  it('правка руками меняет отпечаток, умолчания сервера — нет', () => {
    const p = gen('a', 0.2, 'town:1:1')
    expect(untouched('pin', p, 'settle')).toBe(true)
    expect(untouched('pin', { ...p, label: 'Другое' }, 'settle')).toBe(false)
    expect(untouched('pin', { ...p, x: 0.21 }, 'settle')).toBe(false)
    expect(untouched('pin', { ...p, page_id: 'w1' }, 'settle')).toBe(false)
    // сервер вернул пустые поля явно и округлил до 4 знаков — это не правка
    expect(untouched('pin', { ...p, realm: null, city_id: null, x: 0.20000001 }, 'settle')).toBe(true)
    expect(untouched('pin', pin('b', 0.2), 'settle')).toBe(false)
    expect(fingerprint('pin', p)).toMatch(/^[0-9a-f]{8}$/)
  })

  it('сверка: ручное и правленое остаются, нетронутое — по ключу', () => {
    const hand = pin('hand', 0.1)
    const keep = gen('keep', 0.2, 'k:keep')
    const edited = { ...gen('edit', 0.3, 'k:edit'), label: 'Моё' }
    const gone = gen('gone', 0.4, 'k:gone')
    const outside = gen('out', 0.9, 'k:out')
    const want = [
      { ...pin('', 0.2, ''), origin: { stage: 'settle', key: 'k:keep', h: '' } },
      { ...pin('', 0.31, ''), origin: { stage: 'settle', key: 'k:edit', h: '' } },
      { ...pin('', 0.5, ''), origin: { stage: 'settle', key: 'k:new', h: '' } },
    ]
    const r = reconcile('pin', 'settle', [hand, keep, edited, gone, outside], want, {
      inScope: (p) => p.x < 0.8,
      merge: (old, w) => stamp('pin', { ...w, id: old.id, label: old.label }, 'settle', w.origin!.key),
    })
    expect(r.list.map((p) => p.id)).toEqual(['hand', 'keep', 'edit', 'out', ''])
    expect(r.list[2]).toBe(edited)
    expect(r.added).toEqual([want[2]])
    expect(r.removed).toBe(1)
    expect(r.updated).toBe(0)
  })
})
