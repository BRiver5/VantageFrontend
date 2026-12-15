import { describe, expect, it } from 'vitest'
import type { Spell } from '../../api'
import { castingKinds, durationBuckets, rangeBucket, schoolBase, spellFacets } from './spellFacets'

const spell = (p: Partial<Spell>): Spell =>
  ({
    id: 'x', spell_name: 'Тест', spell_level: 1, school: null, casting_time: null, range: null, duration: null,
    concentration: false, ritual: false, components: null, material_components: null, description: null,
    higher_levels: null, available_classes: null, available_subclasses: null, available_races: null, spell_source: null,
    ...p,
  }) as Spell

describe('spellFacets: урон', () => {
  it('вид урона из текста и спасбросок', () => {
    const f = spellFacets(spell({ description: 'Цель должна совершить спасбросок Ловкости. Существо получает 8к6 урона огнём при провале или половину этого урона при успехе.' }))
    expect(f.damage).toBe(true)
    expect([...f.damageTypes]).toEqual(['fire'])
    expect([...f.saves]).toEqual(['dex'])
  })

  it('список видов на выбор', () => {
    const f = spellFacets(spell({ description: 'Выберите кислоту, огонь, холод, электричество или яд. Каждое существо получает 3к6 урона выбранного типа.' }))
    expect([...f.damageTypes].sort()).toEqual(['acid', 'cold', 'fire', 'lightning', 'poison'])
  })

  it('прилагательные: «дробящему, колющему и рубящему урону» вместе с атакой', () => {
    const f = spellFacets(spell({ description: 'Совершите рукопашную атаку заклинанием. При попадании цель получает 2к8 рубящего урона.' }))
    expect(f.attack).toBe(true)
    expect([...f.damageTypes]).toEqual(['slashing'])
  })

  it('сопротивление урону — не урон', () => {
    const f = spellFacets(spell({ description: 'Пока заклинание активно, цель получает сопротивление урону ядом.' }))
    expect(f.damage).toBe(false)
    expect(f.damageTypes.size).toBe(0)
  })

  it('урон без кубов («получает урон — концентрация прерывается») урона не наносит', () => {
    expect(spellFacets(spell({ description: 'Если цель получает урон, действие заклинания заканчивается.' })).damage).toBe(false)
  })

  it('метки записи дополняют текст', () => {
    expect([...spellFacets(spell({ damage_types: ['radiant'], description: 'Ваши атаки оружием причиняют дополнительный урон.' })).damageTypes]).toEqual(['radiant'])
  })
})

describe('spellFacets: состояния и лечение', () => {
  it('накладывает состояние при провале', () => {
    const f = spellFacets(spell({ description: 'При провале цель становится испуганной на время действия заклинания.' }))
    expect([...f.conditions]).toEqual(['frightened'])
  })

  it('снятие состояния — не наложение', () => {
    const f = spellFacets(spell({ description: 'Вы касаетесь существа и оканчиваете на нём одно состояние: ослеплённый, оглохший, парализованный или отравленный.' }))
    expect(f.conditions.size).toBe(0)
  })

  it('лечение', () => {
    expect(spellFacets(spell({ description: 'Существо восстанавливает количество хитов, равное 1к8 + модификатор.' })).heal).toBe(true)
  })
})

describe('корзины', () => {
  it('длительность', () => {
    expect([...durationBuckets('Мгновенная')]).toEqual(['instant'])
    expect([...durationBuckets('Концентрация, вплоть до 1 минуты')]).toEqual(['min1'])
    expect([...durationBuckets('Концентрация, вплоть до 6 раундов')]).toEqual(['min1'])
    expect([...durationBuckets('1 раунд')]).toEqual(['round'])
    expect([...durationBuckets('24 часа')]).toEqual(['day'])
    expect([...durationBuckets('10 дней')]).toEqual(['days'])
    expect([...durationBuckets('Пока не рассеяно')]).toEqual(['dispel'])
    expect([...durationBuckets('Мгновенная или 1 час')].sort()).toEqual(['hour1', 'instant'])
    expect([...durationBuckets('Особая')]).toEqual(['special'])
  })

  it('время накладывания', () => {
    expect([...castingKinds('1 действие')]).toEqual(['action'])
    expect([...castingKinds('Бонусное действие, совершаемое вами немедленно после попадания')]).toEqual(['bonus'])
    expect([...castingKinds('1 реакция, совершаемая вами, когда вы получаете урон')]).toEqual(['reaction'])
    expect([...castingKinds('10 минут')]).toEqual(['long'])
  })

  it('дистанция', () => {
    expect(rangeBucket('На себя (30-футовый радиус)')).toBe('self')
    expect(rangeBucket('Касание')).toBe('touch')
    expect(rangeBucket('30 футов')).toBe('r30')
    expect(rangeBucket('60 футов')).toBe('r60')
    expect(rangeBucket('120 футов')).toBe('r120')
    expect(rangeBucket('1 миля')).toBe('far')
    expect(rangeBucket('В пределах видимости')).toBe('sight')
  })

  it('школа без уточнения', () => {
    expect(schoolBase('воплощение (дюнамантия: гравитургия)')).toBe('воплощение')
  })
})
