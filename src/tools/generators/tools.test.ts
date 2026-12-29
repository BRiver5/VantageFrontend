import { describe, expect, it } from 'vitest'
import type { GeneratorMeta, NamegenCatalog, SetMeta } from '../../api/namegen'
import { firstName, fromOldCatalog, placeOf, startOf, toolsLike, toolsOf } from './tools'

const gen = (id: string, category: string, group: string, title = id): GeneratorMeta => ({
  id,
  title,
  category,
  group,
  description: '',
  gendered: false,
  family_label: null,
})
const set = (id: string): SetMeta => ({ id, title: `${id} целиком`, description: '', note: '', themes: [], options: [] })

const catalog: NamegenCatalog = {
  categories: [],
  peoples: [],
  themes: [],
  sets: [set('npc'), set('tavern'), set('circus')],
  variants: [
    {
      id: 'human',
      title: 'Люди',
      label: 'Край',
      description: '',
      members: [
        { id: 'h-north', label: 'Северяне' },
        { id: 'h-south', label: 'Южане' },
      ],
    },
    {
      id: 'dragon',
      title: 'Дракон',
      label: 'Окрас',
      description: '',
      members: [
        { id: 'd-any', label: 'Любой' },
        { id: 'd-red', label: 'Красный' },
      ],
    },
  ],
  generators: [
    gen('h-north', 'races', 'Основные'),
    gen('orc', 'races', 'Чудовищные', 'Орки'),
    gen('h-south', 'races', 'Основные'),
    gen('elf', 'races', 'Основные', 'Эльфы'),
    gen('real-fr', 'real', 'Западная Европа', 'Французы'),
    gen('d-any', 'creatures', 'Драконы'),
    gen('wyrm', 'creatures', 'Драконы', 'Вирм'),
    gen('d-red', 'creatures', 'Драконы'),
    gen('buildings-tavern', 'buildings', 'Таверны и отдых', 'Таверна'),
    gen('theatre', 'buildings', 'Таверны и отдых', 'Театр'),
    gen('perun', 'folklore', 'Славянские мифы', 'Бог'),
    gen('leshy', 'folklore', 'Славянские мифы', 'Леший'),
    gen('new-thing', 'unheard', 'Новое'),
  ],
}
const tools = toolsOf(catalog)
const tool = (id: string) => tools.find((t) => t.id === id)!

describe('инструменты генераторов', () => {
  it('каждый генератор и набор открывается по своему адресу', () => {
    for (const g of catalog.generators) expect(placeOf(catalog, g.id)?.gen?.id).toBe(g.id)
    for (const s of catalog.sets) expect(placeOf(catalog, s.id)?.set?.id).toBe(s.id)
    expect(placeOf(catalog, 'нет такого')).toBeNull()
  })
  it('варианты — вторая настройка, реальные народы — у людей', () => {
    expect(tool('creature').kinds.map((k) => [k.label, k.variants.length])).toEqual([
      ['Дракон', 2],
      ['Вирм', 1],
    ])
    expect(tool('names').kinds.map((k) => k.label)).toEqual(['Люди', 'Эльфы', 'Орки'])
    expect(tool('names').kinds[0].variants.map((v) => v.group)).toEqual(['Фэнтези', 'Фэнтези', 'Западная Европа'])
  })
  it('таверна — набор и названия вместе, театр — здание', () => {
    expect(startOf(tool('tavern'))).toBe('tavern')
    expect(firstName(tool('tavern'))).toBe('buildings-tavern')
    expect(placeOf(catalog, 'theatre')?.tool.id).toBe('building')
  })
  it('у мифов вид — мифология', () => {
    expect(tool('myth').kinds).toMatchObject([{ label: 'Славянские мифы', variants: [{ id: 'perun' }, { id: 'leshy' }] }])
  })
  it('новое на сервере не теряется', () => {
    expect(placeOf(catalog, 'new-thing')?.tool.id).toBe('life')
    expect(placeOf(catalog, 'circus')?.tool.label).toBe('circus целиком')
  })
  it('старые адреса каталога и поиск по названию', () => {
    expect(fromOldCatalog(catalog, 'races', 'Чудовищные')).toBe('orc')
    expect(fromOldCatalog(catalog, 'favs', null)).toBeUndefined()
    expect(toolsLike(tools, 'тав').map((t) => t.id)).toEqual(['tavern'])
  })
})
