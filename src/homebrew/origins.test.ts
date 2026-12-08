import { describe, expect, it } from 'vitest'
import type { Homebrew } from '../api/userContent'
import { homebrewFeatures } from '../create/useClassBundle'
import { withSheetSources, type Names } from '../characters/sheetView'
import { emptyData, subtitleOf, tidy } from './model'

const base = { id: 'x1', name: 'n', visibility: 'private' as const, owner_id: 'u', owner_name: 'Мастер', is_mine: true, created_at: '', updated_at: '' }

describe('свои раса, подкласс, черта, предыстория', () => {
  it('tidy чистит пустое и лишнее', () => {
    const race = tidy('race', { ...emptyData('race'), name: ' Лунный народ ', ability_bonuses: { dex: 2, wis: 0 }, languages: [' Общий ', ''], traits: [{ name: '', description: '' }, { name: '', description: 'Светится' }] })
    expect(race.name).toBe('Лунный народ')
    expect(race.ability_bonuses).toEqual({ dex: 2 })
    expect(race.languages).toEqual(['Общий'])
    expect(race.traits).toEqual([{ name: 'Без названия', description: 'Светится' }])

    const sub = tidy('subclass', {
      ...emptyData('subclass'),
      name: 'Круг',
      features: [
        { level: 6, name: 'Позже', description: '' },
        { level: 2, name: 'Раньше', description: 'x' },
        { level: 3, name: '', description: '' },
      ],
      spells: [{ level: 3, name: ' Тьма ' }, { level: 5, name: '' }],
    })
    expect(sub.features.map((f) => f.name)).toEqual(['Раньше', 'Позже'])
    expect(sub.spells).toEqual([{ level: 3, name: 'Тьма' }])

    // повышение предыстории 2024 — ровно три характеристики; черта без id не сохраняет имя
    const bg = tidy('background', { ...emptyData('background'), name: 'Лесничий', ability_options: ['str', 'dex'], origin_feat_name: 'Бдительный' })
    expect(bg.ability_options).toEqual([])
    expect(bg.origin_feat_name).toBeNull()
  })

  it('подписи в библиотеке', () => {
    const race = { ...base, kind: 'race', data: { ...emptyData('race'), size: 'Small', speed: 25, darkvision: 60 } } as Homebrew
    expect(subtitleOf(race)).toBe('Маленький · скорость 25 фт. · тёмное зрение 60 фт.')
    const sub = { ...base, kind: 'subclass', data: { ...emptyData('subclass'), parent_class_name: 'Друид', level_available: 2 } } as Homebrew
    expect(subtitleOf(sub)).toBe('Друид · с 2 уровня')
    const feat = { ...base, kind: 'feat', data: { ...emptyData('feat'), category: 'origin', prerequisite: 'Сила 13' } } as Homebrew
    expect(subtitleOf(feat)).toBe('Черта происхождения · Сила 13')
    const bg = { ...base, kind: 'background', data: { ...emptyData('background'), skill_proficiencies: ['survival', 'nature'] } } as Homebrew
    expect(subtitleOf(bg)).toBe('Предыстория · Выживание, Природа')
  })

  it('особенности своего подкласса — экранированный HTML', () => {
    const [f] = homebrewFeatures([{ level: 3, name: 'Споры', description: '<b>яд</b>\n\nВторой абзац' }])
    expect(f.level).toBe(3)
    expect(f.html).toBe('<p>&lt;b&gt;яд&lt;/b&gt;</p><p>Второй абзац</p>')
  })

  it('лист берёт название своей или удалённой записи у сервера', () => {
    const names: Names = { race: () => null, subrace: () => null, background: (id) => (id === 'cat' ? 'Моряк' : null), cls: () => null, subclass: () => null, feat: () => null }
    const n = withSheetSources(names, {
      sources: { hb: { kind: 'race', name: 'Лунный народ', homebrew: true }, gone: { kind: 'feat', name: 'Черта удалена', missing: true } },
    })
    expect(n.race('hb')).toBe('Лунный народ')
    expect(n.feat('gone')).toBe('Черта удалена')
    expect(n.background('cat')).toBe('Моряк')
    expect(n.subclass('nope')).toBeNull()
    expect(withSheetSources(names, {})).toBe(names)
  })
})
