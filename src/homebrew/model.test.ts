import { describe, expect, it } from 'vitest'
import type { Homebrew, HomebrewCreatureData, HomebrewItemData, HomebrewSpellData } from '../api/userContent'
import { averageHp, emptyData, subtitleOf, tidy, toCreature } from './model'

const base = { id: 'x1', name: 'n', visibility: 'private' as const, owner_id: 'u', owner_name: 'Мастер', is_mine: true, created_at: '', updated_at: '' }

const creature = (patch: Partial<HomebrewCreatureData> = {}): HomebrewCreatureData => ({ ...emptyData('creature'), name: 'Тролль', ...patch })
const spell = (patch: Partial<HomebrewSpellData> = {}): HomebrewSpellData => ({ ...emptyData('spell'), name: 'Плеть', ...patch })
const item = (patch: Partial<HomebrewItemData> = {}): HomebrewItemData => ({ ...emptyData('item'), name: 'Кольцо', ...patch })

describe('averageHp', () => {
  it.each([
    ['6к10 + 12', 45],
    ['6d10+12', 45],
    ['2d8-1', 8],
    ['2к8 − 1', 8],
    ['3d6', 10],
    ['1к4 - 10', 1],
  ])('%s → %i', (formula, hp) => {
    expect(averageHp(formula)).toBe(hp)
  })

  it.each([null, undefined, '', 'много', '0к6', 'к8 + 2', '10'])('мусор %s → null', (formula) => {
    expect(averageHp(formula)).toBeNull()
  })
})

describe('tidy', () => {
  it('у монстра выбрасывает пустые приёмы и чистит пустые строки', () => {
    const out = tidy(
      'creature',
      creature({
        name: '  Тролль  ',
        creature_type: '   ',
        alignment: ' хаотично-злой ',
        ac_source: '',
        hp_formula: '',
        description: '  ',
        languages: [' Великаний ', '', '  '],
        features: [{ name: '  ', description: '' }],
        actions: [
          { name: 'Укус', description: ' 2к6 ' },
          { name: '', description: '' },
          { name: '', description: 'без имени' },
        ],
      }),
    )
    expect(out.name).toBe('Тролль')
    expect(out.creature_type).toBeNull()
    expect(out.alignment).toBe('хаотично-злой')
    expect(out.ac_source).toBeNull()
    expect(out.hp_formula).toBeNull()
    expect(out.description).toBeNull()
    expect(out.languages).toEqual(['Великаний'])
    expect(out.features).toEqual([])
    expect(out.actions).toEqual([
      { name: 'Укус', description: '2к6' },
      { name: 'Без названия', description: 'без имени' },
    ])
  })

  it('у заклинания убирает материалы без компонента М и пустой «на высоких кругах»', () => {
    const out = tidy('spell', spell({ material_components: 'сера', higher_levels: '  ', description: ' Огонь ' }))
    expect(out.material_components).toBeNull()
    expect(out.higher_levels).toBeNull()
    expect(out.description).toBe('Огонь')
    const withM = tidy('spell', spell({ components: { verbal: true, somatic: false, material: true }, material_components: ' сера ' }))
    expect(withM.material_components).toBe('сера')
  })

  it('у предмета «кем настраивается» только при настройке', () => {
    expect(tidy('item', item({ attunement_required: false, attunement_by: 'жрецом' })).attunement_by).toBeNull()
    expect(tidy('item', item({ attunement_required: true, attunement_by: ' жрецом ' })).attunement_by).toBe('жрецом')
    expect(tidy('item', item({ attunement_required: true, attunement_by: ' ' })).attunement_by).toBeNull()
  })
})

describe('subtitleOf', () => {
  it('монстр: размер, вид, ПО', () => {
    const h = { ...base, kind: 'creature', data: creature({ size: 'Large', creature_type: 'великан', challenge_rating: 0.5 }) } as Homebrew
    expect(subtitleOf(h)).toBe('Большой · великан · ПО 1/2')
    const bare = { ...base, kind: 'creature', data: creature({ creature_type: null, challenge_rating: null }) } as Homebrew
    expect(subtitleOf(bare)).toBe('Средний · ПО —')
  })

  it('заклинание: круг и школа, заговор', () => {
    expect(subtitleOf({ ...base, kind: 'spell', data: spell({ spell_level: 3, school: 'Воплощение' }) } as Homebrew)).toBe('3 круг · Воплощение')
    expect(subtitleOf({ ...base, kind: 'spell', data: spell({ spell_level: 0, school: null }) } as Homebrew)).toBe('Заговор')
  })

  it('предмет: тип, редкость, настройка', () => {
    expect(subtitleOf({ ...base, kind: 'item', data: item({ item_type: 'Кольцо', rarity: 'редкий', attunement_required: true }) } as Homebrew)).toBe(
      'Кольцо · редкий · настройка',
    )
    expect(subtitleOf({ ...base, kind: 'item', data: item({ item_type: null, rarity: 'обычный' }) } as Homebrew)).toBe('обычный')
  })
})

describe('toCreature', () => {
  it('переносит поля и ставит id с приставкой hb:', () => {
    const d = creature({
      size: 'Huge',
      ac: 15,
      ac_source: 'природный доспех',
      hp: 84,
      hp_formula: '8к12 + 32',
      speed: 40,
      strenght: 18,
      wisdom: 9,
      image: '/media/troll.png',
      challenge_rating: 5,
      proficiency_bonus: 4,
      languages: ['Великаний'],
      features: [{ name: 'Регенерация', description: '10 хитов' }],
      actions: [{ name: 'Укус', description: '2к6' }],
      legendary_actions: [],
    })
    const c = toCreature('abc', d)
    expect(c.id).toBe('hb:abc')
    expect(c.name).toBe('Тролль')
    expect(c.size).toBe('Huge')
    expect(c.ac).toBe(15)
    expect(c.ac_source).toBe('природный доспех')
    expect(c.hp).toBe(84)
    expect(c.hp_formula).toBe('8к12 + 32')
    expect(c.speed).toBe(40)
    expect(c.strenght).toBe(18)
    expect(c.wisdom).toBe(9)
    expect(c.image_gallery).toEqual(['/media/troll.png'])
    expect(c.challenge_rating).toBe(5)
    expect(c.proficiency_bonus).toBe(4)
    expect(c.languages).toEqual(['Великаний'])
    expect(c.features).toEqual([{ name: 'Регенерация', description: '10 хитов' }])
    expect(c.actions).toEqual([{ name: 'Укус', description: '2к6' }])
    expect(c.legendary_actions).toBeNull()
  })

  it('пустые поля — null', () => {
    const c = toCreature('z', creature({ image: null, languages: [], features: [], description: null }))
    expect(c.image_gallery).toBeNull()
    expect(c.languages).toBeNull()
    expect(c.features).toBeNull()
    expect(c.description).toBeNull()
    expect(c.flight_speed).toBeNull()
  })

  it('без бонуса мастерства берёт его из ПО', () => {
    expect(toCreature('a', creature({ challenge_rating: 5, proficiency_bonus: null })).proficiency_bonus).toBe(3)
    expect(toCreature('a', creature({ challenge_rating: 17, proficiency_bonus: undefined })).proficiency_bonus).toBe(6)
    expect(toCreature('a', creature({ challenge_rating: 0.25, proficiency_bonus: null })).proficiency_bonus).toBe(2)
    expect(toCreature('a', creature({ challenge_rating: null, proficiency_bonus: null })).proficiency_bonus).toBe(2)
  })
})

describe('книга и мир', () => {
  it('книга: пустые названия глав — «Глава N», мир без привязки не хранит его имя', () => {
    const out = tidy('book', {
      ...emptyData('book'),
      name: '  Тени  ',
      level_range: ' ',
      setting_id: null,
      setting_name: 'Старый мир',
      chapters: [
        { id: 'a', title: ' Пролог ', body: 'текст' },
        { id: 'b', title: '', body: '' },
      ],
    })
    expect(out.name).toBe('Тени')
    expect(out.level_range).toBeNull()
    expect(out.setting_name).toBeNull()
    expect(out.chapters.map((c) => c.title)).toEqual(['Пролог', 'Глава 2'])
  })

  it('мир: теги страниц без пустых, безымянная страница подписана', () => {
    const out = tidy('setting', { ...emptyData('setting'), name: 'Аэрон', pages: [{ id: 'p', title: '', body: '', tags: ['город', ' ', 'порт '] }] })
    expect(out.pages[0]).toMatchObject({ title: 'Без названия', tags: ['город', 'порт'] })
  })

  it('подпись: уровни, мир и число глав; у карточки ленты — счётчик вместо глав', () => {
    const book = { ...base, kind: 'book' as const, data: { ...emptyData('book'), name: 'Тени', level_range: '1–4', setting_name: 'Аэрон' } }
    expect(subtitleOf(book)).toBe('уровни 1–4 · Аэрон · 1 глава')
    const card = { ...base, kind: 'book' as const, data: { name: 'Тени', chapter_count: 5 } as Homebrew['data'] } as Homebrew
    expect(subtitleOf(card)).toBe('5 глав')
    const world = { ...base, kind: 'setting' as const, data: { name: 'Аэрон', page_count: 3 } as Homebrew['data'] } as Homebrew
    expect(subtitleOf(world)).toBe('3 статьи')
    const sorted = { ...base, kind: 'setting' as const, data: { name: 'Аэрон', page_counts: { place: 2, deity: 1 }, event_count: 4 } as Homebrew['data'] } as Homebrew
    expect(subtitleOf(sorted)).toBe('2 места · 1 божество · 4 события')
  })
})
