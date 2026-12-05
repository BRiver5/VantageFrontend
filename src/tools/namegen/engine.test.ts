import { describe, expect, it } from 'vitest'
import { agree, fillTemplate, isBlocked, parseWord, pronounceable, runRecipe, seededRng, type Ctx } from './engine'

const ctx = (seed = 1, sex: 'm' | 'f' = 'm'): Ctx => ({ rng: seededRng(seed), sex, call: (id) => `<${id}>` })

describe('согласование', () => {
  it('прилагательные по родам и во мн. числе', () => {
    expect(agree('Тёмный', 'f')).toBe('Тёмная')
    expect(agree('Тёмный', 'n')).toBe('Тёмное')
    expect(agree('Тёмный', 'p')).toBe('Тёмные')
    expect(agree('Синий', 'f')).toBe('Синяя')
    expect(agree('Синий', 'n')).toBe('Синее')
    expect(agree('Синий', 'p')).toBe('Синие')
    expect(agree('Великий', 'f')).toBe('Великая')
    expect(agree('Великий', 'p')).toBe('Великие')
    expect(agree('Свежий', 'f')).toBe('Свежая')
    expect(agree('Свежий', 'n')).toBe('Свежее')
    expect(agree('Злой', 'f')).toBe('Злая')
    expect(agree('Злой', 'p')).toBe('Злые')
    expect(agree('Чужой', 'n')).toBe('Чужое')
    expect(agree('Драконов', 'f')).toBe('Драконов') // не прилагательное на -ый/-ий/-ой
  })
  it('слово с родом', () => {
    expect(parseWord('Башня|f')).toEqual({ w: 'Башня', g: 'f' })
    expect(parseWord('Замок')).toEqual({ w: 'Замок', g: 'm' })
    expect(parseWord('Врата|p')).toEqual({ w: 'Врата', g: 'p' })
  })
})

describe('шаблоны', () => {
  const lists = { adj: ['Тёмный'], noun: ['Башня|f'], g: ['Ночи', 'Пепла', 'Бури'], title: ['Король'] }
  it('согласует прилагательное с существительным, где бы оно ни стояло', () => {
    expect(fillTemplate({ kind: 'template', patterns: ['{adj>noun} {noun}'], lists }, ctx())).toBe('Тёмная Башня')
    expect(fillTemplate({ kind: 'template', patterns: ['{noun}, {adj>noun}'], lists }, ctx())).toBe('Башня, Тёмная')
  })
  it('#2 даёт другое слово того же списка', () => {
    for (let s = 1; s < 30; s++) {
      const out = fillTemplate({ kind: 'template', patterns: ['{g} и {g#2}'], lists }, ctx(s))
      const [a, b] = out.split(' и ')
      expect(a.toLowerCase()).not.toBe(b.toLowerCase())
    }
  })
  it('числа, варианты, ссылки, согласование с полом', () => {
    const out = fillTemplate({ kind: 'template', patterns: ['{N:3-3} [а|а] {@x}'], lists }, ctx())
    expect(out).toBe('3 а <x>')
    expect(fillTemplate({ kind: 'template', patterns: ['{adj>sex}'], lists }, ctx(1, 'f'))).toBe('Тёмная')
  })
  it('шаблоны по полу и вес', () => {
    const r = { kind: 'template' as const, patterns: { m: ['он'], f: ['она'] }, lists }
    expect(fillTemplate(r, ctx(1, 'f'))).toBe('Она')
    let heavy = 0
    for (let s = 1; s <= 200; s++) if (fillTemplate({ kind: 'template', patterns: ['9:а', 'б'], lists }, ctx(s)) === 'А') heavy++
    expect(heavy).toBeGreaterThan(150)
  })
})

describe('слоги и Марков', () => {
  it('повторы слогов бракуются', () => {
    expect(pronounceable('Лиллилли')).toBe(false)
    expect(pronounceable('Ракирракир')).toBe(false)
    expect(pronounceable('Анна')).toBe(true)
    expect(pronounceable('Бабара')).toBe(true)
  })
  it('слоги дают произносимое имя', () => {
    const r = { kind: 'syllables' as const, m: { pre: ['Бор', 'Ал'], suf: ['ин', 'ан'] } }
    for (let s = 1; s < 20; s++) expect(pronounceable(runRecipe(r, ctx(s)))).toBe(true)
  })
  it('Марков даёт новые имена в духе образцов', () => {
    const seeds = ['Сигурд', 'Ингвар', 'Хальвдан', 'Рагнар', 'Торвальд', 'Эйрик', 'Гуннар', 'Харальд', 'Бьёрн', 'Ульф', 'Свейн', 'Кнут', 'Олаф', 'Асгейр', 'Торстейн', 'Хакон', 'Арнбьёрн', 'Эгиль', 'Гудмунд', 'Сигмунд', 'Вальгард', 'Торгейр', 'Хёскульд', 'Скегги', 'Ормар', 'Стейнар', 'Халльдор', 'Эйвинд', 'Фроди', 'Хрольф']
    const out = new Set<string>()
    for (let s = 1; s <= 60; s++) out.add(runRecipe({ kind: 'markov', m: seeds }, ctx(s)))
    expect(out.size).toBeGreaterThan(25)
    for (const n of out) expect(seeds.map((x) => x.toLowerCase())).not.toContain(n.toLowerCase())
  })
  it('фильтр брани не режет обычные слова, но ловит брань в выдуманных именах', () => {
    expect(isBlocked('Свежего хлеба с корабля')).toBe(false)
    expect(isBlocked('Целебный отвар')).toBe(false)
    expect(isBlocked('Король дураков')).toBe(true)
    expect(isBlocked('Ааблядин', true)).toBe(true)
  })
  it('женская цепь не выдаёт имён с чисто мужским окончанием', () => {
    const m = ['Берг', 'Торд', 'Сигурд', 'Ингвар', 'Гуннар', 'Рагнар']
    const f = ['Ингеборг', 'Асгерд', 'Сигрид', 'Астрид', 'Хельга', 'Гудрун', 'Тордис', 'Сольвейг', 'Вигдис', 'Ингрид', 'Аудгерд', 'Ранвейг']
    const mEnds = new Set(m.map((x) => x.toLowerCase().slice(-3)))
    const fEnds = new Set(f.map((x) => x.toLowerCase().slice(-3)))
    for (let s = 1; s <= 80; s++) {
      const end = runRecipe({ kind: 'markov', m, f, allowSeeds: true }, ctx(s, 'f')).toLowerCase().slice(-3)
      expect(mEnds.has(end) && !fEnds.has(end), end).toBe(false)
    }
  })
})
