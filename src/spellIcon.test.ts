import { describe, expect, it } from 'vitest'
import { spellTone } from './spellIcon'

describe('spellTone', () => {
  it('берёт стихию урона, потом текст, потом школу', () => {
    expect(spellTone({ mechanics: { damage: [{ type: 'cold' }] }, school: 'воплощение' })).toBe('cold')
    expect(spellTone({ damage_types: ['fire'] })).toBe('fire')
    expect(spellTone({ description: 'получает 8к6 урона огнём при провале', school: 'вызов' })).toBe('fire')
    expect(spellTone({ description: 'Цель восстанавливает количество хитов', school: 'воплощение' })).toBe('heal')
    expect(spellTone({ description: 'Вы становитесь невидимым', school: 'некромантия (дюнамантия)' })).toBe('shadow')
    expect(spellTone({})).toBe('arcane')
  })
})
