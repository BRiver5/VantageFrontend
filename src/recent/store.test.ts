import { describe, expect, it } from 'vitest'
import { MAX_RECENT, pushed, type RecentEntry } from './store'

const entry = (kind: string, ref_id: string, title = ref_id): RecentEntry => ({ kind, ref_id, title, subtitle: '', image: null, opened_at: '2026-12-08T10:00:00.000Z' })

describe('pushed', () => {
  it('новая запись — наверх', () => {
    expect(pushed([entry('spells', 'a')], entry('creatures', 'b')).map((r) => r.ref_id)).toEqual(['b', 'a'])
  })

  it('повторно открытая поднимается наверх без дубля и с новой подписью', () => {
    const list = [entry('spells', 'a'), entry('spells', 'b'), entry('items', 'c')]
    const after = pushed(list, entry('spells', 'b', 'Новое имя'))
    expect(after.map((r) => `${r.kind}:${r.ref_id}`)).toEqual(['spells:b', 'spells:a', 'items:c'])
    expect(after[0].title).toBe('Новое имя')
  })

  it('тот же id в другом разделе — другая запись', () => {
    expect(pushed([entry('spells', 'x')], entry('items', 'x'))).toHaveLength(2)
  })

  it(`хранит не больше ${MAX_RECENT}`, () => {
    let list: RecentEntry[] = []
    for (let i = 0; i < MAX_RECENT + 5; i++) list = pushed(list, entry('spells', String(i)))
    expect(list).toHaveLength(MAX_RECENT)
    expect(list[0].ref_id).toBe(String(MAX_RECENT + 4))
  })
})
