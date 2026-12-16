import { describe, expect, it } from 'vitest'
import type { Creature } from '../api/types'
import {
  attackAvg,
  expectedDpr,
  heroAttacks,
  heroSnapshot,
  heroUnit,
  hitChance,
  monsterUnit,
  multiattackCount,
  parseAttacks,
  parseDice,
  simulate,
  typicalHero,
  verdict,
  type HeroSnapshot,
  type SimUnit,
} from './combatSim'
import { seededRandom } from '../lib/random'

const seeded = seededRandom

const creature = (p: Partial<Creature>): Creature => ({ id: 'x', name: 'Тест', hp: 10, ac: 12, challenge_rating: 1, actions: [], ...p }) as unknown as Creature

describe('кости', () => {
  it('читает русскую и латинскую запись', () => {
    expect(parseDice('2к6 + 3')).toEqual({ dice: [{ n: 2, d: 6 }], flat: 3 })
    expect(parseDice('1d8+1d6-1')).toEqual({ dice: [{ n: 1, d: 8 }, { n: 1, d: 6 }], flat: -1 })
    expect(parseDice('7')).toEqual({ dice: [], flat: 7 })
    expect(parseDice('колющий')).toBeNull()
  })
  it('шанс попасть ограничен 5–95%', () => {
    expect(hitChance(5, 15)).toBeCloseTo(0.55)
    expect(hitChance(30, 10)).toBe(0.95)
    expect(hitChance(-5, 30)).toBe(0.05)
  })
  it('средний урон учитывает криты', () => {
    const a = { bonus: 5, dice: [{ n: 1, d: 8 }], flat: 3 }
    expect(attackAvg(a)).toBe(7.5)
    expect(expectedDpr([a], 15)).toBeCloseTo(0.55 * 7.5 + 0.05 * 4.5)
  })
})

describe('статблок', () => {
  it('атака 2014', () => {
    const [a] = parseAttacks('Рукопашная атака оружием: +6 к попаданию, досягаемость 5 фт., одна цель. Попадание : 6 (1к4 + 4) колющего урона.')
    expect(a).toEqual({ bonus: 6, dice: [{ n: 1, d: 4 }], flat: 4 })
  })
  it('урон «плюс» и урон словом впереди', () => {
    const [a] = parseAttacks('Рукопашная атака оружием: +4 к попаданию. Попадание : 7 (1к8 + 3) колющего урона плюс 7 (2к6) урона ядом.')
    expect(a.dice).toEqual([{ n: 1, d: 8 }, { n: 2, d: 6 }])
    expect(a.flat).toBe(3)
    const [b] = parseAttacks('Рукопашная атака оружием: +4 к попаданию. Попадание : Колющий урон 5 (1к6 + 2).')
    expect(b).toEqual({ bonus: 4, dice: [{ n: 1, d: 6 }], flat: 2 })
  })
  it('атака 2024 и урон без костей', () => {
    const [a] = parseAttacks('Бросок рукопашной атаки: +2, досягаемость 5 фт. Попадание: 1 Колющего урона.')
    expect(a).toEqual({ bonus: 2, dice: [], flat: 1 })
  })
  it('Мультиатака', () => {
    expect(multiattackCount('Волк совершает две атаки укусом.')).toBe(2)
    expect(multiattackCount('Дракон совершает три атаки: одну укусом и две когтями.')).toBe(3)
    expect(multiattackCount('Существо атакует.')).toBe(1)
  })
  it('монстр с Мультиатакой чередует сильнейшие атаки', () => {
    const u = monsterUnit(
      creature({
        actions: [
          { name: 'Мультиатака', description: 'Медведь совершает две атаки: одну укусом и одну когтями.' },
          { name: 'Укус', description: 'Рукопашная атака оружием: +6 к попаданию. Попадание : 8 (1к8 + 4) колющего урона.' },
          { name: 'Когти', description: 'Рукопашная атака оружием: +6 к попаданию. Попадание : 11 (2к6 + 4) рубящего урона.' },
        ],
      }),
      'm',
      'Медведь',
    )
    expect(u.parsed).toBe(true)
    expect(u.attacks.map(attackAvg)).toEqual([11, 8.5])
  })
  it('без атак — средние по ПО', () => {
    const u = monsterUnit(creature({ actions: [], challenge_rating: 5, hp: 0, ac: 0 }), 'm', 'М')
    expect(u.parsed).toBe(false)
    expect(u.hp).toBe(138)
    expect(u.ac).toBe(15)
  })
})

describe('герои', () => {
  it('выбирает лучшее: оружие × атак за действие или заговор', () => {
    const w = heroAttacks({ weapons: [{ bonus: 6, damage: '1к8+4' }], perAction: 2, spellAttack: 5, level: 5, vsAc: 14 })
    expect(w).toHaveLength(2)
    const s = heroAttacks({ weapons: [{ bonus: 2, damage: '1к4' }], perAction: 1, spellAttack: 7, level: 11, vsAc: 14 })
    expect(s[0].dice).toEqual([{ n: 3, d: 10 }])
  })
  it('снимок листа', () => {
    const h = heroSnapshot({
      characterId: 'c',
      name: 'Арья',
      image: null,
      level: 5,
      values: { 'char.hp.max': 44, 'char.ac': 17, 'char.attacks.per_action': 2, 'char.class.wizard.spell_attack': 7 },
      attacks: [{ name: 'Меч', attack_bonus: 7, damage: '1к8 + 4' }, { name: 'Странное', attack_bonus: 1, damage: '' }],
    })
    expect(h).toMatchObject({ hp: 44, ac: 17, perAction: 2, spellAttack: 7, level: 5 })
    expect(h.weapons).toHaveLength(1)
  })
})

describe('бой', () => {
  const goblin: SimUnit = { key: 'g', name: 'Гоблин', hp: 7, ac: 15, attacks: [{ bonus: 4, dice: [{ n: 1, d: 6 }], flat: 2 }] }
  const party = [1, 2, 3, 4].map((i) => typicalHero(5, `h${i}`, `Герой ${i}`))

  it('партия 5 уровня легко разбирает пару гоблинов', () => {
    const r = simulate(party, [goblin, { ...goblin, key: 'g2' }], 500, seeded(3))
    expect(r.win).toBeGreaterThan(0.99)
    expect(verdict(r).tone).toBe(1)
  })
  it('огромный монстр почти всегда побеждает', () => {
    const giant: SimUnit = { key: 'd', name: 'Дракон', hp: 400, ac: 20, attacks: Array(3).fill({ bonus: 14, dice: [{ n: 4, d: 10 }], flat: 8 }) }
    const r = simulate(party, [giant], 300, seeded(5))
    expect(r.win).toBeLessThan(0.05)
    expect(r.heroes.every((h) => h.down > 0.9)).toBe(true)
    expect(verdict(r).tone).toBe(4)
  })
  it('пусто — без расчёта', () => {
    expect(simulate([], [goblin]).runs).toBe(0)
  })
})

describe('способности классов', () => {
  const hero = (p: Partial<HeroSnapshot>): HeroSnapshot => ({
    characterId: 'c',
    name: 'Г',
    image: null,
    level: 5,
    hp: 40,
    ac: 16,
    weapons: [{ name: 'Меч', bonus: 7, damage: '1к8+4', melee: true }],
    perAction: 1,
    spellAttack: null,
    classes: [],
    mods: { str: 4, dex: 4, cha: 4 },
    slots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    pact: null,
    ...p,
  })
  const ogre: SimUnit = { key: 'o', name: 'Огр', hp: 400, ac: 13, attacks: [{ bonus: 6, dice: [{ n: 2, d: 8 }], flat: 4 }] }
  const dprOf = (h: HeroSnapshot, spend: 'half' | 'all' = 'half') => simulate([heroUnit(h, 'h', 13, spend)], [ogre], 400, seededRandom(2)).heroes[0].dpr

  it('Плут: Скрытая атака раз в ход', () => {
    const u = heroUnit(hero({ classes: [{ slug: 'rogue', level: 5, subclass: null }] }), 'h', 13)
    expect(u.onHit).toEqual([{ n: 3, d: 6 }])
    expect(dprOf(hero({ classes: [{ slug: 'rogue', level: 5, subclass: null }] }))).toBeGreaterThan(dprOf(hero({})) + 7)
  })
  it('Варвар: Ярость к урону и половина входящего', () => {
    const u = heroUnit(hero({ classes: [{ slug: 'barbarian', level: 5, subclass: null }] }), 'h', 13)
    expect(u.attacks).toHaveLength(2)
    expect(u.attacks[0].flat).toBe(6)
    expect(u.resist).toBe(0.5)
  })
  it('Воин-чемпион: Всплеск действий и крит на 19', () => {
    const u = heroUnit(hero({ classes: [{ slug: 'fighter', level: 5, subclass: 'champion' }] }), 'h', 13)
    expect(u.bursts?.[0].uses).toBe(1)
    expect(u.critMin).toBe(19)
  })
  it('Паладин: кара из ячеек, экономно — половина', () => {
    const p = hero({ classes: [{ slug: 'paladin', level: 5, subclass: null }], slots: [4, 2, 0, 0, 0, 0, 0, 0, 0] })
    expect(heroUnit(p, 'h', 13, 'half').smites).toEqual([3, 3, 2])
    expect(heroUnit(p, 'h', 13, 'all').smites).toHaveLength(6)
  })
  it('Колдун: лучи Мистического заряда с Мучительным взрывом и Порчей', () => {
    const u = heroUnit(hero({ weapons: [], spellAttack: 7, classes: [{ slug: 'warlock', level: 5, subclass: null }], pact: { level: 3, count: 2 } }), 'h', 13)
    expect(u.attacks).toHaveLength(2)
    expect(u.attacks[0]).toMatchObject({ bonus: 7, flat: 4, dice: [{ n: 1, d: 10 }, { n: 1, d: 6 }] })
  })
  it('Монах: Боевые искусства и Шквал', () => {
    const u = heroUnit(hero({ classes: [{ slug: 'monk', level: 5, subclass: null }] }), 'h', 13)
    expect(u.bonusAttacks?.[0].dice).toEqual([{ n: 1, d: 6 }])
    expect(u.bursts?.[0].uses).toBe(3)
  })
  it('Волшебник тратит ячейки на урон и бьёт сильнее заговора', () => {
    const w = hero({ weapons: [], spellAttack: 7, classes: [{ slug: 'wizard', level: 5, subclass: null }], slots: [4, 3, 2, 0, 0, 0, 0, 0, 0] })
    const u = heroUnit(w, 'h', 13, 'all')
    expect(u.spells?.slots).toEqual([4, 3, 2, 0, 0, 0, 0, 0, 0])
    expect(heroUnit(w, 'h', 13, 'half').spells?.slots.reduce((a, b) => a + b)).toBe(5)
    expect(dprOf(w, 'all')).toBeGreaterThan(dprOf({ ...w, slots: [] }) + 5)
  })
  it('снимок читает классы, подклассы и ячейки из листа', () => {
    const h = heroSnapshot({
      characterId: 'c',
      name: 'П',
      image: null,
      level: 0,
      values: { 'char.class.rogue.level': 3, 'char.class.fighter_2024.level': 2, 'char.class.fighter_2024.subclass': 'champion', 'char.abilities.dex.mod': 3 },
      attacks: [{ name: 'Лук', attack_bonus: 5, damage: '1к8+3', type: 'ranged' }],
      slots: [{ pool: 'spell', level: 1, max: 2 }, { pool: 'pact', level: 2, max: 2 }],
    })
    expect(h.level).toBe(5)
    expect(h.classes).toEqual([{ slug: 'rogue', level: 3, subclass: null }, { slug: 'fighter', level: 2, subclass: 'champion' }])
    expect(h.slots?.[0]).toBe(2)
    expect(h.pact).toEqual({ level: 2, count: 2 })
    expect(h.weapons[0].melee).toBe(false)
  })
  it('средний герой без листа: правдоподобный урон за раунд', () => {
    const at = (L: number) => simulate([typicalHero(L, 'h', 'Г')], [{ ...ogre, ac: 13 + Math.floor(L / 4) }], 400, seededRandom(4)).heroes[0].dpr
    expect(at(1)).toBeGreaterThan(6)
    expect(at(5)).toBeGreaterThan(15)
    expect(at(11)).toBeGreaterThan(25)
  })
})
