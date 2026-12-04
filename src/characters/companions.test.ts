import { describe, expect, it } from 'vitest'
import type { Creature } from '../api/types'
import { blankCompanion, companionFromCreature, companionHp, companionTemp, editCompanion, readyToSave, sensesText, speedText } from './companions'

const owl = {
  id: 'owl-1',
  name: 'Сова [Owl]',
  size: 'Tiny',
  creature_type: 'зверь',
  ac: 11,
  hp: 1,
  speed: 5,
  flight_speed: 60,
  climb_speed: null,
  swim_speed: null,
  burrow_speed: null,
  strenght: 3,
  dexterity: 13,
  constitution: 8,
  intelligence: 2,
  wisdom: 12,
  charisma: 7,
  night_vision: 120,
  blind_vision: null,
  true_vision: null,
  image_gallery: null,
  image_url: null,
  features: [{ name: 'Облёт', description: 'Не провоцирует атак, вылетая из досягаемости.' }],
  actions: [{ name: 'Когти', description: '+3 к попаданию, 1 рубящий.' }],
} as unknown as Creature

describe('спутники', () => {
  it('снимок существа: имя без английского, скорости, чувства, характеристики, действия', () => {
    const c = companionFromCreature(owl, 'familiar', 'x')
    expect(c).toMatchObject({ id: 'x', kind: 'familiar', name: 'Сова', source_ref: 'owl-1', size: 'Крошечный', ac: 11, hp: 1, hp_max: 1 })
    expect(c.speed).toBe('5 фт., летая 60 фт.')
    expect(c.senses).toBe('тёмное зрение 120 фт.')
    expect(c.scores).toEqual({ str: 3, dex: 13, con: 8, int: 2, wis: 12, cha: 7 })
    expect(c.features[0].name).toBe('Облёт')
    expect(c.actions).toHaveLength(1)
  })

  it('урон сначала снимает временные хиты, лечение — до максимума', () => {
    const wolf = { ...blankCompanion('beast', 'w'), hp_max: 11, hp: 11, temp_hp: 3 }
    const hit = companionHp(wolf, -5)
    expect([hit.temp_hp, hit.hp]).toEqual([0, 9])
    expect(companionHp(hit, -50).hp).toBe(0)
    expect(companionHp({ ...hit, hp: 2 }, 100).hp).toBe(11)
    expect(companionTemp(hit, 4).temp_hp).toBe(4)
    expect(companionTemp({ ...hit, temp_hp: 6 }, 4).temp_hp).toBe(6)
  })

  it('правка держит рамки, пустое имя перед сохранением заменяется', () => {
    const c = editCompanion(blankCompanion('mount', 'm'), { hp_max: 0, ac: 99, hp: 40 })
    expect([c.hp_max, c.ac, c.hp]).toEqual([1, 60, 1])
    expect(readyToSave([{ ...c, name: '  ' }])[0].name).toBe('Ездовое')
  })

  it('строки скоростей и чувств', () => {
    expect(speedText({ speed: 30, climb_speed: 30, swim_speed: null, flight_speed: null, burrow_speed: 10 })).toBe('30 фт., лазая 30 фт., копая 10 фт.')
    expect(sensesText({ night_vision: null, blind_vision: 10, true_vision: null })).toBe('слепое зрение 10 фт.')
  })
})
