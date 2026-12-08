import { describe, expect, it } from 'vitest'
import { commentTargetHref } from './api'
import { userPath } from '../users/paths'

describe('ссылки профиля', () => {
  it('комментарий ведёт на свою запись', () => {
    expect(commentTargetHref({ entity: 'spells', entity_id: 's1', target: { title: 'Огненный шар' } })).toBe('/spells/s1')
    expect(commentTargetHref({ entity: 'creatures', entity_id: 'c1', target: { title: 'Гоблин' } })).toBe('/bestiary/c1')
    expect(commentTargetHref({ entity: 'items', entity_id: 'i1', target: { title: 'Плащ' } })).toBe('/items?open=i1')
  })

  it('роман — по миру и id книги, удалённая запись — без ссылки', () => {
    expect(commentTargetHref({ entity: 'novels', entity_id: 'u', target: { title: 'Сага', world: 'faerun', book_id: 'b7' } })).toBe('/library/faerun/b7')
    expect(commentTargetHref({ entity: 'novels', entity_id: 'u', target: { title: 'Сага' } })).toBeNull()
    expect(commentTargetHref({ entity: 'spells', entity_id: 's1', target: null })).toBeNull()
  })

  it('адрес профиля', () => {
    expect(userPath('hero_player')).toBe('/u/hero_player')
  })
})
