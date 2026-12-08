import { describe, expect, it } from 'vitest'
import { casterKind, casterLevelOf, hitDieAverage, multiclassProblems, multiclassProficiencies, multiclassSlots, proficiencyBonus } from './rules'
import { buildTimeline, levelSequence, pactSlots, spellSlotsFor, type BuildClass } from './progression'

describe('правила мультикласса', () => {
  it('бонус мастерства — по общему уровню', () => {
    expect(proficiencyBonus(1)).toBe(2)
    expect(proficiencyBonus(4)).toBe(2)
    expect(proficiencyBonus(5)).toBe(3)
    expect(proficiencyBonus(17)).toBe(6)
  })

  it('средняя кость хитов округляется вверх', () => {
    expect(hitDieAverage(10)).toBe(6)
    expect(hitDieAverage(6)).toBe(4)
    expect(hitDieAverage(12)).toBe(7)
  })

  it('тип заклинателя зависит от класса, редакции и подкласса', () => {
    expect(casterKind('Волшебник', '2014', true)).toBe('full')
    expect(casterKind('Паладин', '2014', true)).toBe('half')
    expect(casterKind('Паладин', '2024', true)).toBe('halfUp')
    expect(casterKind('Колдун', '2024', true)).toBe('pact')
    expect(casterKind('Воин', '2014', false, true)).toBe('third')
    expect(casterKind('Воин', '2014', false, false)).toBe('none')
    expect(casterLevelOf('half', 5)).toBe(2)
    expect(casterLevelOf('halfUp', 5)).toBe(3)
    expect(casterLevelOf('third', 8)).toBe(2)
  })

  it('владения второго класса — по редакции', () => {
    expect(multiclassProficiencies('Варвар', '2014')?.weapons).toBe('Простое и воинское оружие')
    expect(multiclassProficiencies('Варвар', '2024')?.weapons).toBe('Воинское оружие')
    expect(multiclassProficiencies('Кровавый охотник', '2014')).toBeNull()
  })

  it('ячейки: один заклинатель — своя таблица, несколько — общая', () => {
    // паладин 5 сам по себе: 4 первого и 2 второго круга
    expect(spellSlotsFor([{ kind: 'half', level: 5 }])).toEqual([4, 2])
    // паладин 1 (2014) ещё не колдует
    expect(spellSlotsFor([{ kind: 'half', level: 1 }])).toEqual([])
    // мистический рыцарь 7: 4 + 2
    expect(spellSlotsFor([{ kind: 'third', level: 7 }])).toEqual([4, 2])
    // волшебник 3 + паладин 4 (2014): уровень заклинателя 3 + 2 = 5
    expect(spellSlotsFor([{ kind: 'full', level: 3 }, { kind: 'half', level: 4 }])).toEqual(multiclassSlots(5))
    // колдун в общую таблицу не входит
    expect(spellSlotsFor([{ kind: 'pact', level: 5 }, { kind: 'none', level: 3 }])).toEqual([])
  })

  it('Магия договора', () => {
    expect(pactSlots(1)).toEqual({ count: 1, circle: 1 })
    expect(pactSlots(5)).toEqual({ count: 2, circle: 3 })
    expect(pactSlots(11)).toEqual({ count: 3, circle: 5 })
    expect(pactSlots(0)).toBeNull()
  })
})

describe('общая таблица', () => {
  it('порядок уровней', () => {
    expect(levelSequence([3, 2], 'sequential')).toEqual([0, 0, 0, 1, 1])
    expect(levelSequence([3, 2], 'alternate')).toEqual([0, 1, 0, 1, 0])
  })

  const cls = (over: Partial<BuildClass>): BuildClass => ({
    key: 'a',
    name: 'Воин',
    edition: '2014',
    hitDie: 10,
    isCaster: false,
    subclassIsCaster: false,
    subclassName: null,
    level: 1,
    progression: null,
    classFeatures: [],
    subFeatures: [],
    ...over,
  })

  it('строки: класс, бонус мастерства, хиты, умения подкласса', () => {
    const rows = buildTimeline(
      [
        cls({
          key: 'f',
          level: 3,
          classFeatures: [{ level: 1, name: 'Второе дыхание', html: '', anchorId: 'feature.second-wind' }],
          subFeatures: [{ level: 3, name: 'Улучшенный критический удар', html: '', anchorId: 'x' }],
          subclassName: 'Чемпион',
        }),
        cls({ key: 'w', name: 'Волшебник', hitDie: 6, isCaster: true, level: 2 }),
      ],
      'sequential',
    )
    expect(rows.map((r) => r.slot)).toEqual([0, 0, 0, 1, 1])
    expect(rows[0].hpGain).toBe(10)
    expect(rows[3].hpGain).toBe(4)
    expect(rows[0].features[0]).toEqual({ name: 'Второе дыхание', origin: 'class', anchor: 'mc-f-feature.second-wind' })
    expect(rows[2].features[0].origin).toBe('subclass')
    // волшебник 1 — 2 ячейки, волшебник 2 — 3
    expect(rows[3].slots).toEqual([2])
    expect(rows[4].slots).toEqual([3])
    expect(rows[4].profBonus).toBe(3)
  })
})

describe('проверка мультикласса', () => {
  it('требования нового класса', () => {
    expect(multiclassProblems('Бард', ['Воин'], { str: 15, cha: 10 })).toEqual(['Требования для мультикласса в барда: Харизма 13 (у героя Харизма 10).'])
  })
  it('требования имеющегося класса тоже нужны (паладин → бард)', () => {
    const p = multiclassProblems('Бард', ['Паладин'], { str: 10, cha: 16 })
    expect(p).toEqual(['Требования уже имеющегося класса тоже нужны — для паладина: Сила 13 и Харизма 13 (у героя Сила 10).'])
  })
  it('всё подходит и «или» у воина', () => {
    expect(multiclassProblems('Бард', ['Паладин'], { str: 13, cha: 13 })).toEqual([])
    expect(multiclassProblems('Воин', ['Плут'], { str: 8, dex: 14 })).toEqual([])
  })
})
