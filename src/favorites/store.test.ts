import { describe, expect, it } from 'vitest'
import { favKey, toggled, type Favorite } from './store'

const fav = (kind: string, ref_id: string, title = ref_id): Favorite => ({ kind, ref_id, title, subtitle: '', image: null, added_at: '2026-01-01T00:00:00.000Z' })

describe('favKey', () => {
  it('склеивает раздел и id', () => {
    expect(favKey('spells', 'fireball')).toBe('spells:fireball')
  })
  it('разные разделы с одним id — разные ключи', () => {
    expect(favKey('spells', 'x')).not.toBe(favKey('items', 'x'))
  })
})

describe('toggled', () => {
  const now = new Date('2026-12-04T10:00:00.000Z')
  const meta = { title: 'Огненный шар', subtitle: '3 круг · Воплощение', image: '/media/fb.png' }

  it('добавляет новую запись наверх с подписью и временем', () => {
    const before = [fav('items', 'ring')]
    const after = toggled(before, 'spells', 'fireball', meta, now)
    expect(after).toHaveLength(2)
    expect(after[0]).toEqual({ kind: 'spells', ref_id: 'fireball', ...meta, added_at: '2026-12-04T10:00:00.000Z' })
    expect(after[1]).toBe(before[0])
  })

  it('убирает уже отмеченную, остальные не трогает', () => {
    const before = [fav('spells', 'fireball'), fav('items', 'ring'), fav('creatures', 'troll')]
    const after = toggled(before, 'items', 'ring', meta, now)
    expect(after.map((f) => favKey(f.kind, f.ref_id))).toEqual(['spells:fireball', 'creatures:troll'])
  })

  it('тот же id в другом разделе — это другая запись', () => {
    const before = [fav('spells', 'x')]
    const after = toggled(before, 'homebrew', 'x', meta, now)
    expect(after.map((f) => favKey(f.kind, f.ref_id))).toEqual(['homebrew:x', 'spells:x'])
  })

  it('не меняет исходный список', () => {
    const before = [fav('spells', 'fireball')]
    const copy = [...before]
    toggled(before, 'spells', 'fireball', meta, now)
    toggled(before, 'items', 'ring', meta, now)
    expect(before).toEqual(copy)
  })

  it('дважды — возвращает как было', () => {
    const before = [fav('items', 'ring')]
    const twice = toggled(toggled(before, 'spells', 'fireball', meta, now), 'spells', 'fireball', meta, now)
    expect(twice).toEqual(before)
  })
})
