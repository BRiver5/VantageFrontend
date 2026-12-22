import { describe, expect, it } from 'vitest'
import { attackFromText, damageFromText, hasMechanics, hitDamageFromText, labelledParts, optionForRoll, saveFromText, savesFromText, splitOptions, withServerMechanics } from './entryOptions'

const RAYS_2014 = [
  'Бехолдер испускает три магических луча из глаз, выбранных случайным образом (перебрасывая повторяющиеся результаты), выбирая от одной до трех целей, видимых в пределах 120 футов:',
  'Очаровывающий луч. Целевое существо должно преуспеть в спасброске Мудрости Сл 16, иначе станет очарованным бехолдером на 1 час.',
  'Парализующий луч. Целевое существо должно преуспеть в спасброске Телосложения Сл 16, иначе станет парализованным на 1 минуту.',
  'Луч страха. Целевое существо должно преуспеть в спасброске Мудрости Сл 16, иначе станет испуганным на 1 минуту.',
  'Замедляющий луч. Целевое существо должно преуспеть в спасброске Ловкости Сл 16.',
  'Луч бессилия. Целевое существо должно совершить спасбросок Телосложения Сл 16, получая 36 (8к8) урона некротической энергией при провале, или половину этого урона при успехе.',
  'Телекинетический луч. Если цель — существо, она должна преуспеть в спасброске Силы Сл 16.',
  'Усыпляющий луч. Целевое существо должно преуспеть в спасброске Мудрости Сл 16, иначе уснет.',
  'Луч окаменения. Целевое существо должно совершить спасбросок Ловкости Сл 16.',
  'Луч расщепления. Если цель — существо, она должна преуспеть в спасброске Ловкости Сл 16, иначе получит 45 (10к8) урона силовым полем.',
  'Луч смерти. Целевое существо должно преуспеть в спасброске Ловкости Сл 16, иначе получит 55 (10к10) урона некротической энергией.',
]

describe('splitOptions', () => {
  it('splits 2014 beholder eye rays with per-ray saves and damage', () => {
    const o = splitOptions(RAYS_2014)!
    expect(o.options).toHaveLength(10)
    expect(o.die).toBe(10)
    expect(o.options[0]).toMatchObject({ n: 1, name: 'Очаровывающий луч', ability: 'wisdom', dc: 16, damage: [] })
    expect(o.options[1]).toMatchObject({ ability: 'constitution' })
    expect(o.options[4]).toMatchObject({ name: 'Луч бессилия', half: true })
    expect(o.options[4].damage[0]).toMatchObject({ dice: '8d8', damage_type: 'necrotic' })
    expect(o.options[8].damage[0]).toMatchObject({ dice: '10d8', damage_type: 'force' })
    expect(hasMechanics(o)).toBe(true)
  })

  it('splits numbered 2024 options, strips the leading save and keeps the outro', () => {
    const o = splitOptions([
      'Бехолдер пускает из глаз луч (бросьте 1к4; повторите бросок):',
      '1. Луч очарования. Спасбросок Мудрости: Сл 16. Провал: 13 (3к8) Психического урона, и цель Очарована. Успех: Только половина урона.',
      '2. Луч паралича. Спасбросок Телосложения: Сл 16. Провал: Цель Парализована.',
      '3. Луч ужаса. Спасбросок Мудрости: Сл 16. Провал: 14 (4к6) Психического урона.',
      '4. Луч бессилия. Спасбросок Телосложения: Сл 16. Провал: 13 (3к8) урона Ядом.',
      'Бехолдер не может повторять эффект два раунда подряд, пока все эффекты не будут использованы хотя бы раз.',
    ])!
    expect(o.die).toBe(4)
    expect(o.options[0].text.startsWith('Провал:')).toBe(true)
    expect(o.options[0].damage[0]).toMatchObject({ dice: '3d8', damage_type: 'psychic' })
    expect(o.options[3].damage[0]).toMatchObject({ damage_type: 'poison' })
    expect(o.outro).toHaveLength(1)
  })

  it('reads die-range options and picks a row by the roll', () => {
    const o = splitOptions([
      'Когда зомби получает урон, бросьте к20, чтобы определить эффект:',
      '1-8. Отрывается нога. Скорость падает вдвое.',
      '9–16. Отрывается рука. Зомби роняет оружие.',
      '17-20. Отрывается голова. Зомби слепнет.',
    ])!
    expect(o.die).toBe(20)
    expect(o.options.map((x) => [x.name, x.range])).toEqual([
      ['', { from: 1, to: 8 }],
      ['', { from: 9, to: 16 }],
      ['', { from: 17, to: 20 }],
    ])
    expect(optionForRoll(o, 12)).toBe(1)
    expect(optionForRoll(o, 20)).toBe(2)
  })

  it('finds the damage type named before the dice', () => {
    expect(damageFromText('получая урон огнём 56 (16к6) при провале')[0].damage_type).toBe('fire')
    expect(damageFromText('восстанавливает 6 (1к8 + 2) хитов')).toEqual([])
  })

  it('accepts an intro that ends with a period (2014 metallic dragons, spectator)', () => {
    const dragon = splitOptions([
      'Дракон использует один из следующих видов оружия дыхания.',
      'Огненное дыхание. Дракон выдыхает огонь 60-футовой линией. Все существа в этой линии должны совершить спасбросок Ловкости Сл 18, получая 45 (13к6) урона огнём при провале, или половину этого урона при успехе.',
      'Усыпляющее дыхание. Дракон выдыхает усыпляющий газ 60-футовым конусом. Все существа в этой области должны преуспеть в спасброске Телосложения Сл 18, иначе потеряют сознание на 10 минут.',
    ])!
    expect(dragon.options.map((o) => [o.name, o.ability, o.dc])).toEqual([
      ['Огненное дыхание', 'dexterity', 18],
      ['Усыпляющее дыхание', 'constitution', 18],
    ])
    expect(dragon.options[0].damage[0]).toMatchObject({ dice: '13d6', damage_type: 'fire' })
    const spectator = splitOptions([
      'Наблюдатель испускает один или два магических луча из глаз в одно или два существа.',
      'Каждый луч используется только один раз в ход.',
      'Луч замешательства. Цель должна преуспеть в спасброске Мудрости Сл 13.',
      'Парализующий луч. Цель должна преуспеть в спасброске Телосложения Сл 13.',
    ])!
    expect(spectator.intro).toHaveLength(2)
    expect(spectator.options).toHaveLength(2)
  })

  it('does not split a multiattack followed by glued entries', () => {
    expect(splitOptions(['Марут совершает две атаки Точным ударом.', 'Точный удар. Рукопашная атака оружием.', 'Опаляющий указ. Магическая энергия.'])).toBeNull()
  })

  it('ignores ordinary entries and spell lists', () => {
    expect(splitOptions(['Рукопашная атака оружием: +5 к попаданию.'])).toBeNull()
    expect(
      splitOptions(['Врожденное колдовство. Может накладывать заклинания:', 'Неограниченно: волшебная рука, фокусы', 'Ритуалы: открывание']),
    ).toBeNull()
  })

  it('takes mechanics from server save effects by parent', () => {
    const o = splitOptions(['Лучи (бросьте 1к4):', '1. Луч а. Текст.', '2. Луч б. Текст.', '3. Луч в. Текст.', '4. Луч г. Текст.'])!
    const m = withServerMechanics(o, 'eye-rays', [{ name: 'Луч б', parent: 'eye-rays', ability: 'dexterity', dc: 15, damage: [{ dice: '2d6', damage_type: 'fire' }] }], null)
    expect(m.options[1]).toMatchObject({ ability: 'dexterity', dc: 15 })
    expect(m.options[1].damage[0].dice).toBe('2d6')
    expect(m.options[0].dc).toBeNull()
  })
})

describe('text helpers', () => {
  it('lists every distinct save and skips «Сл 5 + урон»', () => {
    expect(savesFromText('спасбросок Силы Сл 13 … спасбросок Ловкости Сл 13 … спасбросок Силы Сл 13')).toEqual([
      { ability: 'strength', dc: 13 },
      { ability: 'dexterity', dc: 13 },
    ])
    expect(savesFromText('совершает спасбросок Телосложения со Сл 5 + полученный урон')).toEqual([])
  })

  it('reads attacks the server missed', () => {
    expect(attackFromText('(только в облике исчадия). Рукопашная атака оружием. +4 к попаданию. Попадание: 5 (1к6 + 2) рубящего урона.')).toMatchObject({
      attack_bonus: 4,
      damage: [{ dice: '1d6+2', damage_type: 'slashing' }],
    })
    expect(hitDamageFromText('+8 к попаданию. Попа дание: 9 (1к8 + 3) рубящего урона')[0].dice).toBe('1d8+3')
  })

  it('reads saves in several wordings', () => {
    expect(saveFromText('должна преуспеть в спасброске Силы со Сл 13')).toEqual({ ability: 'strength', dc: 13 })
    expect(saveFromText('Спасбросок Ловкости: Сл 18, каждое существо')).toEqual({ ability: 'dexterity', dc: 18 })
  })

  it('reads several damage parts with their types', () => {
    const d = damageFromText('17 (2к10 + 6) Рубящего урона плюс 4 (1к8) урона Кислотой')
    expect(d.map((x) => [x.dice, x.damage_type, !!x.conditional])).toEqual([
      ['2d10+6', 'slashing', false],
      ['1d8', 'acid', false],
    ])
  })

  it('splits 2024 failure/success labels but not prose', () => {
    expect(labelledParts('Провал: 13 урона. Успех: Только половина урона.')).toEqual([
      { label: 'Провал', text: '13 урона.' },
      { label: 'Успех', text: 'Только половина урона.' },
    ])
    expect(labelledParts('При провале скорость уменьшается.')).toEqual([{ label: null, text: 'При провале скорость уменьшается.' }])
  })
})
