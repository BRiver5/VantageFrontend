import { describe, expect, it } from 'vitest'
import type { HomebrewMapPin } from '../../../api/homebrewTypes'
import { untouched } from '../gen/origin'
import type { Settled } from './settle'
import { SETTLE_STAGE, settleExisting, settleMerge, type SettleScope, type SettleVec } from './settleMerge'

const all: SettleScope = { towns: true, roads: true, labels: true, kinds: { capital: true, town: true, castle: true, ruin: true }, inArea: null }
let n = 0
const ctx = {
  genre: 'classic',
  culture: '',
  width: 2048,
  newId: () => `id${++n}`,
  max: { pins: 500, lines: 400, labels: 500, realms: 64 },
}
const names = () => {
  let k = 0
  return (g: string) => `${g.split('-').pop()} ${++k}`
}
const empty: SettleVec = { pins: [], lines: [], labels: [], realms: [] }

const res: Settled = {
  borders: [],
  places: [
    { x: 0.2, y: 0.2, kind: 'capital', realm: 0 },
    { x: 0.3, y: 0.25, kind: 'town', realm: 0 },
    { x: 0.7, y: 0.7, kind: 'ruin', realm: -1 },
  ],
  roads: [
    [
      [0.2, 0.2],
      [0.3, 0.25],
    ],
  ],
  labels: [
    { x: 0.25, y: 0.3, what: 'kingdom', angle: 0, size: 1.1, realm: 0 },
    { x: 0.8, y: 0.1, what: 'sea', angle: 0, size: 1.2, realm: -1 },
  ],
  heads: [-1],
  kinds: ['naval'],
}

const first = () => settleMerge(empty, res, [], all, ctx, names())

describe('«Заселить» — сверка, а не второй слой', () => {
  it('первый раз: лёгкие метки с происхождением, королевство с названием подписи', () => {
    const v = first()
    expect(v.pins).toHaveLength(3)
    expect(v.lines).toHaveLength(1)
    expect(v.labels).toHaveLength(2)
    expect(v.realms).toHaveLength(1)
    for (const p of v.pins) {
      expect(untouched('pin', p, SETTLE_STAGE)).toBe(true)
      expect(p.page_id).toBeNull()
      expect(p.city_id).toBeUndefined()
      expect(JSON.stringify(p).length).toBeLessThan(220)
    }
    const realm = v.realms[0]
    expect(realm.name).toBe(v.labels.find((l) => l.style === 'realm')!.text)
    expect(v.pins.filter((p) => p.realm === realm.id)).toHaveLength(2)
    expect(v.pins.find((p) => p.icon === 'ruin')!.realm).toBeUndefined()
    expect(v.summary).toEqual({ added: 6, updated: 0, removed: 0 })
  })

  it('повторно с тем же результатом — ничего не прибавилось, id и названия прежние', () => {
    const v = first()
    const again = settleMerge(v, res, settleExisting(v, all).pins, all, ctx, () => 'НОВОЕ')
    expect(again.pins).toEqual(v.pins)
    expect(again.lines).toEqual(v.lines)
    expect(again.labels).toEqual(v.labels)
    expect(again.realms).toEqual(v.realms)
    expect(again.summary).toEqual({ added: 0, updated: 0, removed: 0 })
  })

  it('название королевства не шире его земель и не больше шестой части карты', () => {
    const size = (span: number | undefined, text: string) => {
      const one = { ...res, labels: [{ ...res.labels[0], size: 0.65, span }] }
      return settleMerge(empty, one, [], all, ctx, () => text).labels[0].size
    }
    const wide = size(0.5, 'Королевство Фероское')
    const small = size(0.12, 'Королевство Фероское')
    expect(wide * 20 * 37).toBeLessThanOrEqual(2048 * 0.17)
    expect(small).toBeLessThan(wide)
    expect(size(0.5, 'Ферон')).toBe(0.65)
  })

  it('исчезнувшее нетронутое убирается, правленое и ручное остаются', () => {
    const v = first()
    const hand: HomebrewMapPin = { id: 'hand', x: 0.5, y: 0.5, label: 'Мой город', icon: 'city', page_id: null }
    const renamed = v.pins.map((p) => (p.icon === 'ruin' ? { ...p, label: 'Руины Моё' } : p))
    const cur = { ...v, pins: [...renamed, hand] }
    const fewer: Settled = { ...res, places: res.places.slice(0, 1), roads: [] }
    const ex = settleExisting(cur, all)
    expect(ex.pins.map((p) => p.label)).toEqual(['Руины Моё', 'Мой город'])
    const out = settleMerge(cur, fewer, ex.pins, all, ctx, names())
    expect(out.pins.map((p) => p.label)).toEqual([v.pins[0].label, 'Руины Моё', 'Мой город'])
    expect(out.lines).toHaveLength(0)
    expect(out.realms).toHaveLength(1)
    expect(out.summary.removed).toBe(2)
  })

  it('неотмеченные части и места вне области не трогаются', () => {
    const v = first()
    const onlyLabels: SettleScope = { ...all, towns: false, roads: false }
    const ex = settleExisting(v, onlyLabels)
    expect(ex.pins[0].icon).toBe('capital')
    const out = settleMerge(v, { ...res, places: [], roads: [], heads: [0] }, ex.pins, onlyLabels, ctx, names())
    expect(out.pins).toEqual(v.pins)
    // подпись королевства узнала свою столицу: название прежнее
    expect(out.labels).toEqual(v.labels)
    expect(out.summary).toEqual({ added: 0, updated: 0, removed: 0 })
    expect(out.lines).toEqual(v.lines)
    expect(out.realms).toEqual(v.realms)
    // в области — левая половина карты: руина справа остаётся
    const left: SettleScope = { ...all, inArea: (x) => x < 0.5 }
    const out2 = settleMerge(v, { ...res, places: [], roads: [], labels: [], heads: [] }, settleExisting(v, left).pins, left, ctx, names())
    expect(out2.pins.map((p) => p.icon)).toEqual(['ruin'])
    expect(out2.labels.map((l) => l.style)).toEqual(['sea'])
  })

  it('королевство уже стоящей столицы: её id, без второго королевства', () => {
    const cap: HomebrewMapPin = { id: 'cap', x: 0.2, y: 0.2, label: 'Столица', icon: 'capital', page_id: null, realm: 'rk' }
    const cur: SettleVec = { ...empty, pins: [cap], realms: [{ id: 'rk', name: 'Моё королевство' }] }
    const r2: Settled = { ...res, places: res.places.slice(1), heads: [0] }
    const out = settleMerge(cur, r2, [cap], all, ctx, names())
    expect(out.realms).toEqual(cur.realms)
    expect(out.pins.find((p) => p.icon === 'town')!.realm).toBe('rk')
    // ручная столица без королевства получает новое
    const bare = { ...cap, realm: null }
    const out2 = settleMerge({ ...cur, pins: [bare], realms: [] }, r2, [bare], all, ctx, names())
    expect(out2.realms).toHaveLength(1)
    expect(out2.pins[0].realm).toBe(out2.realms[0].id)
    expect(out2.pins.find((p) => p.icon === 'town')!.realm).toBe(out2.realms[0].id)
  })
})
