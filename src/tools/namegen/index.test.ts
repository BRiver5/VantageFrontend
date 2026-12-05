import { describe, expect, it } from 'vitest'
import { generate, seededRng, type GeneratorDef } from './index'

const def: GeneratorDef = {
  id: 'test-names',
  title: 'Тест',
  category: 'races',
  description: 'Проверочный генератор для теста.',
  recipe: { kind: 'template', patterns: { m: ['{m}'], f: ['{f}'] }, lists: { m: ['Борис', 'Глеб', 'Олег', 'Ярослав', 'Игорь'], f: ['Ольга', 'Анна', 'Мира', 'Злата', 'Вера'] } },
  family: { label: 'Фамилия', recipe: { kind: 'template', patterns: { m: ['{name} {s}ов'], f: ['{name} {s}ова'] }, lists: { s: ['Ковыл', 'Ольх', 'Сокол'] } } },
}

describe('generate', () => {
  it('без повторов и не больше, чем можно', () => {
    const out = generate(def, { count: 50, gender: 'm', rng: seededRng(1) })
    expect(new Set(out.map((x) => x.text)).size).toBe(out.length)
    expect(out.length).toBeLessThanOrEqual(5)
    expect(out.every((x) => x.sex === 'm')).toBe(true)
  })
  it('пол «любой» даёт и мужские, и женские', () => {
    const out = generate(def, { count: 10, gender: 'any', rng: seededRng(2) })
    expect(out.some((x) => x.sex === 'm')).toBe(true)
    expect(out.some((x) => x.sex === 'f')).toBe(true)
  })
  it('фамилия согласуется с полом', () => {
    const out = generate(def, { count: 10, gender: 'f', family: true, rng: seededRng(3) })
    expect(out.every((x) => / [А-Я][а-я]+ова$/.test(x.text))).toBe(true)
  })
})
