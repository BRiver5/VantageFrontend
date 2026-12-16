import { afterEach, describe, expect, it, vi } from 'vitest'
import { readJson, readString, readStringList, removeKey, writeJson, writeString } from './storage'

function fakeStorage() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('storage', () => {
  it('читает и пишет строки и JSON', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    writeString('a', 'x')
    expect(readString('a')).toBe('x')
    writeJson('j', { n: 1 })
    expect(readJson('j')).toEqual({ n: 1 })
    removeKey('a')
    expect(readString('a')).toBeNull()
  })

  it('битый, пустой и отсутствующий JSON — null', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    writeString('bad', '{')
    writeString('empty', '')
    expect(readJson('bad')).toBeNull()
    expect(readJson('empty')).toBeNull()
    expect(readJson('none')).toBeNull()
  })

  it('список строк отбрасывает чужое', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    writeJson('l', ['a', 1, null, 'b'])
    expect(readStringList('l')).toEqual(['a', 'b'])
    writeJson('o', { a: 1 })
    expect(readStringList('o')).toEqual([])
  })

  it('без хранилища не падает', () => {
    vi.stubGlobal('localStorage', undefined)
    expect(readString('a')).toBeNull()
    expect(readJson('a')).toBeNull()
    expect(() => writeString('a', 'x')).not.toThrow()
    expect(() => writeJson('a', 1)).not.toThrow()
    expect(() => removeKey('a')).not.toThrow()
  })

  it('исключения хранилища глотаются', () => {
    const boom = () => {
      throw new Error('quota')
    }
    vi.stubGlobal('localStorage', { getItem: boom, setItem: boom, removeItem: boom })
    expect(readString('a')).toBeNull()
    expect(() => writeJson('a', [1])).not.toThrow()
  })
})
