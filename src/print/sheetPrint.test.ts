import { describe, expect, it } from 'vitest'
import type { Spell } from '../api'
import { emptySheetView } from '../types/character'
import type { SheetView } from '../types/character'
import { classesLine, clip, printAbilities, printItems, printSkills, printSpellLevels, ruDice, signed } from './sheetPrint'

function hero(): SheetView {
  const v = emptySheetView({ name: 'Эльминстер', className: 'Волшебник', level: 5 })
  v.ability_scores.intelligence = { score: 18, saving_throw_proficient: true, modifier: 4, save: 7 }
  v.ability_scores.strength = { score: 8, saving_throw_proficient: false, modifier: -1, save: -1 }
  v.skills.arcana = { ...v.skills.arcana, proficient: true, expertise: true, modifier: 10 }
  v.skills.history = { ...v.skills.history, proficient: true, modifier: 7 }
  return v
}

describe('подписи', () => {
  it('знак числа с типографским минусом', () => {
    expect(signed(3)).toBe('+3')
    expect(signed(0)).toBe('+0')
    expect(signed(-2)).toBe('−2')
  })

  it('кубики по-русски', () => {
    expect(ruDice('2d8 + 1d10')).toBe('2к8 + 1к10')
    expect(ruDice('1d6+3')).toBe('1к6+3')
  })

  it('обрезка по слову', () => {
    expect(clip('коротко', 20)).toBe('коротко')
    const c = clip('один два три четыре пять шесть', 15)
    expect(c.endsWith('…')).toBe(true)
    expect(c.length).toBeLessThanOrEqual(15)
    expect(c).toBe('один два три…')
  })

  it('классы с подклассами через косую черту', () => {
    const v = hero()
    v.basic_info.classes = [
      { name: 'Волшебник', level: 5, subclass_name: 'Школа воплощения' },
      { name: 'Воин', level: 2 },
    ]
    expect(classesLine(v.basic_info)).toBe('Волшебник 5 (Школа воплощения) / Воин 2')
  })
})

describe('числа листа берутся как есть', () => {
  it('характеристики и спасброски', () => {
    const a = printAbilities(hero())
    const int = a.find((x) => x.key === 'intelligence')!
    expect(int).toMatchObject({ abbr: 'ИНТ', score: 18, mod: '+4', save: '+7', saveProf: true })
    expect(a.find((x) => x.key === 'strength')!.mod).toBe('−1')
    expect(a).toHaveLength(6)
  })

  it('навыки с владением и компетентностью', () => {
    const s = printSkills(hero())
    expect(s).toHaveLength(18)
    expect(s.find((x) => x.key === 'arcana')).toMatchObject({ prof: 2, mod: '+10', abbr: 'ИНТ' })
    expect(s.find((x) => x.key === 'history')).toMatchObject({ prof: 1, mod: '+7' })
    expect(s.find((x) => x.key === 'stealth')!.prof).toBe(0)
  })
})

describe('заклинания по кругам', () => {
  const data: Record<string, Partial<Spell>> = {
    'Огненный шар': { spell_level: 3, school: 'Воплощение', concentration: false, components: { verbal: true, somatic: true, material: true } },
    'Туманный шаг': { spell_level: 2, school: 'Вызов', components: { verbal: true } },
  }
  const lookup = (sp: { name: string }) => (data[sp.name] as Spell | undefined) ?? null

  it('группирует, сортирует и добавляет пустые круги с ячейками', () => {
    const v = hero()
    v.spellcasting.spell_slots = { '1': { max: 4, used: 0 }, '2': { max: 3, used: 1 }, '3': { max: 2, used: 0 } }
    v.spellcasting.spells_known = [
      { name: 'Огненный шар', level: 3, prepared: false },
      { name: 'Волшебная стрела', level: 1, prepared: true },
      { name: 'Щит', level: 1, prepared: false },
      { name: 'Свет', level: 0, prepared: true },
      // круг дарованного не пришёл — из справочника
      { name: 'Туманный шаг', level: -1, prepared: true, snapshot: { granted: 'engine', uses: '1/продолжительный отдых' } },
    ]
    const levels = printSpellLevels(v, lookup)
    expect(levels.map((l) => [l.level, l.slots])).toEqual([
      [0, 0],
      [1, 4],
      [2, 3],
      [3, 2],
    ])
    expect(levels[1].spells.map((s) => s.name)).toEqual(['Волшебная стрела', 'Щит'])
    expect(levels[0].spells[0].fixed).toBe(true)
    expect(levels[2].spells[0]).toMatchObject({ name: 'Туманный шаг', fixed: true, note: '1/продолжительный отдых', components: 'В' })
    expect(levels[3].spells[0]).toMatchObject({ prepared: false, fixed: false, school: 'воплощение', components: 'В, С, М' })
  })
})

describe('снаряжение', () => {
  it('одинаковые предметы склеиваются в одну строку', () => {
    const v = hero()
    const item = (name: string, quantity = 1, equipped = false) =>
      ({ equipment: { equipment_name: name }, quantity, equipped, is_attuned: false }) as unknown as SheetView['inventory']['items'][number]
    v.inventory.items = [item('Верёвка'), item('Кинжал', 1, true), item('Верёвка'), item('Кинжал'), item('Верёвка', 2)]
    expect(printItems(v)).toEqual([
      { name: 'Верёвка', qty: 4, marks: '' },
      { name: 'Кинжал', qty: 1, marks: 'надето' },
      { name: 'Кинжал', qty: 1, marks: '' },
    ])
  })
})
