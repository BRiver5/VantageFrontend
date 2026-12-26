import { describe, expect, it } from 'vitest'
import type { HomebrewWorldMap } from '../../api/homebrewTypes'
import type { QuestGuest, QuestLocal } from '../../api/quests'
import type { CityPlace } from '../../api/worldCities'
import { questLocal } from '../../homebrew/world/city/questLocal'
import { guestFrom, localFrom, mapName, questQuery } from './link'

const local: QuestLocal = {
  home: { kind: 'city', name: 'Соляной Рог' },
  taverns: ['Трактир у Трёх Дорог', 'Сом & Ко'],
  spots: [{ kind: 'shop', name: 'Скупка «Весы: и медяк»' }],
  near: [
    { kind: 'ruin', name: 'Башня Воронов' },
    { kind: 'town', name: 'Белый Брод' },
  ],
  wealth: 'poor',
}

describe('адрес задания', () => {
  it('названия с карты возвращаются из адреса теми же', () => {
    const q = questQuery({ level: 5, size: 4, theme: null, edition: '2024', local }, { hard: true })
    const p = new URLSearchParams(q)
    expect(localFrom(p)).toEqual(local)
    expect(p.get('t')).toBe('none')
    expect(p.get('k')).toBe('hard')
  })
  it('НИП мастера возвращается из адреса тем же', () => {
    const guest: QuestGuest = { as: 'leader', npc: { seed: 9, theme: 'north', options: { people: 'orc' }, fixed: { name: 'Гор & Ко' }, rolls: ['trait'] } }
    const q = questQuery({ level: 5, size: 4, theme: null, edition: '2024', guest })
    expect(guestFrom(new URLSearchParams(q))).toEqual(guest)
    expect(guestFrom(new URLSearchParams({ as: 'king', npc: 'seed=1' }))).toBeUndefined()
    expect(guestFrom(new URLSearchParams({ as: 'client', npc: 'person=Мила' }))).toBeUndefined()
  })
  it('без города адрес прежний, чужое в адресе не мешает', () => {
    expect(questQuery({ level: 5, size: 4, theme: null, edition: '2024' })).toBe('l=5&n=4&t=none&ed=2024')
    expect(localFrom(new URLSearchParams())).toBeUndefined()
    expect(localFrom(new URLSearchParams({ h: 'moon:Луна' }))).toBeUndefined()
    expect(localFrom(new URLSearchParams({ h: 'town:Брод', hn: 'x:А|ruin:|ruin:Б' }))?.near).toEqual([{ kind: 'ruin', name: 'Б' }])
  })
  it('название без служебных знаков', () => expect(mapName('  А{b}|\n в ')).toBe('Аb в'))
})

describe('город для доски', () => {
  const pin = (id: string, icon: string, label: string, x: number) => ({ id, icon, label, x, y: 0.5 })
  const map = {
    pins: [
      pin('me', 'port', 'Рог', 0.5),
      pin('a', 'ruin', 'Дальние', 0.9),
      pin('b', 'ruin', 'Ближние', 0.55),
      pin('c', 'town', 'Брод', 0.6),
      pin('d', 'town', '', 0.51),
      pin('e', 'port', 'Гавань', 0.52),
    ],
  } as unknown as HomebrewWorldMap
  const place = (kind: CityPlace['kind'], name: string): CityPlace => ({ id: name, kind, name })
  it('ближнее — с карты, заведения — с плана, безымянное пропущено', () => {
    const got = questLocal(
      { name: '', size: 'town', places: [place('tavern', 'Якорь'), place('tavern', ''), place('shop', 'Снасти'), place('gang', 'Крысы')] },
      map,
      'me',
    )
    expect(got).toEqual({
      home: { kind: 'town', name: 'Рог' },
      taverns: ['Якорь'],
      spots: [{ kind: 'shop', name: 'Снасти' }],
      near: [
        { kind: 'city', name: 'Гавань' },
        { kind: 'town', name: 'Брод' },
        { kind: 'ruin', name: 'Ближние' },
      ],
    })
  })
  it('город без имени — без местного', () => expect(questLocal({ name: ' ', size: 'town', places: [] }, null, null)).toBeUndefined())
})
