import { describe, expect, it } from 'vitest'
import {
  PEOPLE_KEYS,
  TAVERN_ADJECTIVES,
  TAVERN_NOUNS,
  agree,
  generateName,
  generateNames,
  generateNpc,
  generateTavern,
  givenName,
  isBlocked,
  isPronounceable,
  npcToText,
  rerollNpcField,
  rerollTavernField,
  seededRng,
  tavernName,
  tavernToText,
  type NounGender,
} from './generators'

const ENDINGS: Record<NounGender, RegExp> = {
  m: /(ый|ий|ой)$/,
  f: /(ая|яя)$/,
  n: /(ое|ее)$/,
}

describe('seeded rng', () => {
  it('одинаковый сид — одинаковый результат', () => {
    expect(generateNames('elf', 'any', 10, seededRng(42))).toEqual(generateNames('elf', 'any', 10, seededRng(42)))
    expect(generateNpc({}, seededRng(7))).toEqual(generateNpc({}, seededRng(7)))
    expect(generateTavern(seededRng(99))).toEqual(generateTavern(seededRng(99)))
  })

  it('разные сиды дают разное', () => {
    expect(generateTavern(seededRng(1))).not.toEqual(generateTavern(seededRng(2)))
  })

  it('значения в [0, 1)', () => {
    const rng = seededRng(5)
    for (let i = 0; i < 1000; i++) {
      const v = rng()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
})

describe('имена', () => {
  it.each(PEOPLE_KEYS)('%s: непустые, произносимые имена для обоих полов', (people) => {
    const rng = seededRng(123)
    for (const sex of ['m', 'f'] as const) {
      const names = generateNames(people, sex, 10, rng)
      expect(names).toHaveLength(10)
      for (const n of names) {
        expect(n.given.length).toBeGreaterThan(2)
        expect(n.given[0]).toBe(n.given[0].toUpperCase())
        expect(n.family.length).toBeGreaterThan(0)
        expect(n.full.startsWith(n.given)).toBe(true)
        expect(n.sex).toBe(sex)
        expect(isBlocked(n.full)).toBe(false)
      }
      // 10 имён — без повторов
      expect(new Set(names.map((n) => n.given)).size).toBe(10)
    }
  })

  it('без фамилии — только имя', () => {
    const n = generateName('dwarf', 'm', seededRng(3), false)
    expect(n.family).toBe('')
    expect(n.full).toBe(n.given)
  })

  it('орочьи прозвища согласуются с полом', () => {
    const rng = seededRng(11)
    for (let i = 0; i < 50; i++) {
      expect(generateName('orc', 'm', rng).family).toMatch(ENDINGS.m)
      expect(generateName('orc', 'f', rng).family).toMatch(ENDINGS.f)
    }
  })

  it('все личные имена проходят фильтр на многих сидах', () => {
    for (let seed = 0; seed < 200; seed++) {
      const rng = seededRng(seed)
      for (const p of PEOPLE_KEYS) {
        const name = givenName(p, rng() < 0.5 ? 'm' : 'f', rng)
        expect(isPronounceable(name), `${p}: ${name}`).toBe(true)
      }
    }
  })
})

describe('стоп-слова', () => {
  it('ловят грубые подстроки без учёта регистра и ё', () => {
    expect(isBlocked('Бляран')).toBe(true)
    expect(isBlocked('ХУЕвин')).toBe(true)
    expect(isBlocked('Ёбарь')).toBe(true)
    expect(isBlocked('Аэлинор')).toBe(false)
  })

  it('заблокированное имя не считается произносимым', () => {
    expect(isPronounceable('Сукарин')).toBe(false)
    expect(isPronounceable('Радомир')).toBe(true)
  })

  it('отсекает завалы букв', () => {
    expect(isPronounceable('Брдгрм')).toBe(false)
    expect(isPronounceable('Аоуэль')).toBe(false)
    expect(isPronounceable('Хильхильд')).toBe(false)
  })
})

describe('согласование', () => {
  it('прилагательные по родам', () => {
    expect(agree('Пьяный', 'f')).toBe('Пьяная')
    expect(agree('Золотой', 'n')).toBe('Золотое')
    expect(agree('Синий', 'f')).toBe('Синяя')
    expect(agree('Синий', 'n')).toBe('Синее')
    expect(agree('Тихий', 'n')).toBe('Тихое')
    expect(agree('Свежий', 'n')).toBe('Свежее')
    expect(agree('Горячий', 'f')).toBe('Горячая')
    expect(agree('Последний', 'f')).toBe('Последняя')
  })

  it.each(['m', 'f', 'n'] as const)('каждое прилагательное с существительным рода %s', (g) => {
    const nouns = TAVERN_NOUNS.filter((n) => n.g === g)
    expect(nouns.length).toBeGreaterThan(0)
    for (const adj of TAVERN_ADJECTIVES) expect(agree(adj, g)).toMatch(ENDINGS[g])
  })

  it('в сгенерированных названиях таверн род совпадает', () => {
    const seen = new Set<NounGender>()
    for (let seed = 0; seed < 300; seed++) {
      const t = tavernName(seededRng(seed))
      if (!t.adjective) continue
      seen.add(t.noun.g)
      const [adj, noun] = t.name.replace(/[«»]/g, '').split(' ')
      expect(noun).toBe(t.noun.w)
      expect(adj).toMatch(ENDINGS[t.noun.g])
      expect(adj).toBe(agree(t.adjective, t.noun.g))
    }
    expect(seen).toEqual(new Set(['m', 'f', 'n']))
  })
})

describe('НИП и таверна', () => {
  it('нет undefined ни на одном сиде', () => {
    for (let seed = 0; seed < 300; seed++) {
      const rng = seededRng(seed)
      let npc = generateNpc({}, rng)
      npc = rerollNpcField(npc, 'people', rng)
      npc = rerollNpcField(npc, 'secret', rng)
      let tav = generateTavern(rng)
      tav = rerollTavernField(tav, 'owner', rng)
      const names = generateNames(PEOPLE_KEYS[seed % PEOPLE_KEYS.length], 'any', 10, rng)
      const text = [npcToText(npc), tavernToText(tav), JSON.stringify(npc), JSON.stringify(tav), JSON.stringify(names)].join('\n')
      expect(text).not.toMatch(/undefined|null|NaN/)
      expect(Object.values(npc).every((v) => typeof v === 'string' && v.length > 0)).toBe(true)
    }
  })

  it('переброс поля меняет только его', () => {
    const rng = seededRng(8)
    const npc = generateNpc({ people: 'dwarf', gender: 'f' }, rng)
    expect(npc.people).toBe('dwarf')
    expect(npc.sex).toBe('f')
    const next = rerollNpcField(npc, 'voice', rng)
    expect(next.voice).not.toBe(npc.voice)
    expect({ ...next, voice: npc.voice }).toEqual(npc)
  })

  it('меню: цены в зм/см/мм', () => {
    const t = generateTavern(seededRng(4))
    expect(t.menu.length).toBe(5)
    for (const m of t.menu) expect(m.price).toMatch(/^\d+ (зм|см|мм)$/)
  })
})
