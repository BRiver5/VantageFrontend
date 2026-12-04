import { describe, expect, it } from 'vitest'
import type { Character } from '../types/character'
import { backupFileName, characterBackup, parseCharacterBackup } from './backup'

const hero = {
  id: 'c1',
  player_id: 'u1',
  campaign_id: 'camp',
  schema_version: 2,
  revision: 7,
  character_name: 'Арвен',
  visibility: 'public',
  created_at: '2026-01-01',
} as unknown as Character

describe('копия персонажа', () => {
  it('туда и обратно: выбор игрока цел, служебное и привязки — нет', () => {
    const text = characterBackup(hero, new Date('2026-12-04T00:00:00Z'))
    expect(JSON.parse(text).exported_at).toBe('2026-12-04T00:00:00.000Z')
    const back = parseCharacterBackup(text) as Record<string, unknown>
    expect(back.character_name).toBe('Арвен')
    expect(back.visibility).toBe('private')
    for (const k of ['id', 'player_id', 'campaign_id', 'revision', 'created_at']) expect(back).not.toHaveProperty(k)
  })

  it('чужие файлы отклоняет', () => {
    expect(() => parseCharacterBackup('не json')).toThrow('JSON')
    expect(() => parseCharacterBackup('{"format":"other"}')).toThrow('не копия')
    expect(() => parseCharacterBackup('{"format":"vantage-character","version":99,"character":{}}')).toThrow('новой')
    expect(() => parseCharacterBackup('{"format":"vantage-character","version":1,"character":[]}')).toThrow('нет персонажа')
  })

  it('имя файла без запрещённых знаков', () => {
    expect(backupFileName({ character_name: 'Ар/вен: "Тень"' })).toBe('Ар вен Тень.vantage.json')
    expect(backupFileName({ character_name: '' })).toBe('персонаж.vantage.json')
  })
})
