import { describe, expect, it } from 'vitest'
import { collectionsWith, favKey, toggled, withCollectionItem, withoutCollectionItem, type Favorite, type FavoriteCollection } from './store'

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

describe('подборки', () => {
  const col = (id: string, items: Favorite[]): FavoriteCollection => ({
    id,
    name: id,
    description: '',
    shared: false,
    owner_name: '',
    is_mine: true,
    copied_from: null,
    items,
    created_at: '',
    updated_at: '',
  })

  it('кладёт запись наверх только нужной подборки и не дублирует', () => {
    const cols = [col('a', [fav('spells', 'x')]), col('b', [])]
    const after = withCollectionItem(cols, 'a', fav('items', 'ring'))
    expect(after[0].items.map((f) => f.ref_id)).toEqual(['ring', 'x'])
    expect(after[1]).toBe(cols[1])
    expect(withCollectionItem(after, 'a', fav('items', 'ring'))[0].items).toHaveLength(2)
  })

  it('убирает из одной подборки или из всех', () => {
    const cols = [col('a', [fav('spells', 'x'), fav('items', 'y')]), col('b', [fav('spells', 'x')])]
    const one = withoutCollectionItem(cols, 'spells', 'x', 'a')
    expect(one[0].items.map((f) => f.ref_id)).toEqual(['y'])
    expect(one[1]).toBe(cols[1])
    const all = withoutCollectionItem(cols, 'spells', 'x')
    expect(all.map((c) => c.items.length)).toEqual([1, 0])
  })

  it('находит подборки с записью', () => {
    const cols = [col('a', [fav('spells', 'x')]), col('b', [fav('items', 'x')]), col('c', [fav('spells', 'x')])]
    expect([...collectionsWith(cols, 'spells', 'x')]).toEqual(['a', 'c'])
  })
})
