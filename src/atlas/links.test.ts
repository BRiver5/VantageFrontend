import { describe, expect, it } from 'vitest'
import { makeResolver } from './links'
import type { AtlasMarker } from '../api/atlas'

const markers = [{ id: 'waterdeep', name: 'Waterdeep', wiki: 'Waterdeep', layer: 'capitals', x: 0, y: 0 }] as unknown as AtlasMarker[]
const r = makeResolver(markers, [], [], new Set([1358]))

describe('ссылки атласа', () => {
  it('метка, год — внутри атласа', () => {
    expect(r.resolve('waterdeep')).toEqual({ kind: 'place', id: 'waterdeep' })
    expect(r.resolve('1358 DR')).toEqual({ kind: 'year', year: 1358 })
    expect(r.internal('Waterdeep')).toBe(true)
  })
  it('годы фактола Хашкара: BFHR — до правления, год отрицательный', () => {
    const ps = makeResolver([], [], [], new Set([127, -503]))
    expect(ps.resolve('127 YFHR')).toEqual({ kind: 'year', year: 127 })
    expect(ps.resolve('503 BFHR')).toEqual({ kind: 'year', year: -503 })
  })
  it('прочее — наша страница статьи, а не сайт вики', () => {
    expect(r.resolve('Tymora#Worship')).toEqual({ kind: 'page', title: 'Tymora' })
    expect(r.internal('Tymora')).toBe(false)
  })
})
