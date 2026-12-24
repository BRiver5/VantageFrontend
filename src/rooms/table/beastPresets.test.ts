import { describe, expect, it } from 'vitest'
import type { Creature, EngineDictionaries } from '../../api'
import { beastPresets } from './beastPresets'

const dict = {
  damage_types: [
    { value: 'piercing', label: 'Колющий' },
    { value: 'necrotic', label: 'Некротический' },
    { value: 'psychic', label: 'Психический' },
  ],
} as unknown as EngineDictionaries

const beholder2024 = {
  actions: [
    { name: 'Мультиатака', description: 'Бехолдер использует Лучи из глаз трижды.' },
    { name: 'Укус', description: 'Бросок рукопашной атаки: +8, досягаемость 5 фт. Попадание: 13 (3к6 + 3) Колющего урона.' },
    {
      name: 'Лучи из глаз',
      slug: 'eye-rays',
      description:
        'Бехолдер пускает луч (бросьте 1к4):\n1. Луч очарования. Спасбросок Мудрости: Сл 16. Провал: 13 (3к8) Психического урона.\n2. Луч паралича. Спасбросок Телосложения: Сл 16. Провал: Цель Парализована.\n3. Луч ужаса. Спасбросок Мудрости: Сл 16.\n4. Луч смерти. Спасбросок Ловкости: Сл 16. Провал: 55 (10к10) Некротического урона. Успех: Только половина урона.',
    },
  ],
  bonus_actions: [{ name: 'Конус антимагии', description: 'Центральный глаз создаёт волну антимагии.' }],
  legendary_actions: [{ name: 'Чавк-чавк', description: 'Бехолдер совершает две атаки Укусом.' }],
  attacks: [{ name: 'Укус', section: 'actions', attack_bonus: 8, damage: [{ dice: '3d6+3', damage_type: 'piercing' }] }],
  save_effects: [
    {
      name: 'Луч смерти',
      parent: 'eye-rays',
      section: 'actions',
      ability: 'dexterity',
      dc: 16,
      half_on_success: true,
      damage: [{ dice: '10d10', damage_type: 'necrotic' }],
    },
  ],
} as unknown as Creature

describe('beastPresets', () => {
  it('turns parsed attacks and every eye ray into presets', () => {
    const p = beastPresets(beholder2024, dict)
    expect(p.map((x) => x.name)).toEqual([
      'Укус',
      'Лучи из глаз: Луч очарования',
      'Лучи из глаз: Луч паралича',
      'Лучи из глаз: Луч ужаса',
      'Лучи из глаз: Луч смерти',
    ])
    expect(p[0]).toMatchObject({ bonus: 8, dice: '3d6+3', type: 'piercing' })
    expect(p[1]).toMatchObject({ bonus: null, dice: '3d8', type: 'psychic', save: { ability: 'wis', half: false }, dc: 16 })
    expect(p[2]).toMatchObject({ dice: '', save: { ability: 'con' }, dc: 16 })
    expect(p[4]).toMatchObject({ dice: '10d10', type: 'necrotic', save: { ability: 'dex', half: true }, dc: 16 })
  })

  it('reads the 2024 attack bonus from text when nothing is parsed', () => {
    const p = beastPresets(
      {
        actions: [{ name: 'Коготь', description: 'Бросок рукопашной атаки: +6, досягаемость 5 фт. Попадание: 9 (2к6 + 2) Рубящего урона.' }],
      } as unknown as Creature,
      null,
    )
    expect(p[0]).toMatchObject({ name: 'Коготь', bonus: 6, dice: '2d6+2' })
  })
})
