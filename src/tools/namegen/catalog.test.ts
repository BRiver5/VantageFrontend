/**
 * Проверка качества всего каталога: каждый генератор прогоняется на сидированном ГПСЧ.
 * Добавили генератор — этот тест должен остаться зелёным.
 */
import { describe, expect, it } from 'vitest'
import { ALL_GENERATORS, CATEGORIES, generate, isGendered, seededRng } from './index'

const SAMPLE = 40

describe('каталог генераторов', () => {
  it('id уникальны и в формате латиницы через дефис', () => {
    const seen = new Set<string>()
    for (const g of ALL_GENERATORS) {
      expect(g.id, g.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      expect(seen.has(g.id), `повтор id ${g.id}`).toBe(false)
      seen.add(g.id)
    }
  })

  it('у каждого есть название, описание и известная категория', () => {
    const cats = new Set(CATEGORIES.map((c) => c.id))
    for (const g of ALL_GENERATORS) {
      expect(g.title.trim(), g.id).not.toBe('')
      expect(g.description.trim().length, g.id).toBeGreaterThan(10)
      expect(cats.has(g.category), g.id).toBe(true)
    }
  })

  it('у цепей Маркова достаточно образцов', () => {
    for (const g of ALL_GENERATORS) {
      for (const r of [g.recipe]) {
        if (r.kind !== 'markov') continue
        expect(r.m.length, `${g.id}: мужские образцы`).toBeGreaterThanOrEqual(25)
        if (r.f) expect(r.f.length, `${g.id}: женские образцы`).toBeGreaterThanOrEqual(25)
      }
    }
  })

  for (const g of ALL_GENERATORS) {
    it(`${g.id}: чистые и разнообразные результаты`, () => {
      const sexes = isGendered(g) ? (['m', 'f'] as const) : (['any'] as const)
      for (const sex of sexes) {
        for (const family of g.family ? [false, true] : [false]) {
          const out = generate(g, { count: SAMPLE, gender: sex, family, rng: seededRng(7) })
          // разнообразие: хотя бы половина из 40 различна
          expect(out.length, `${g.id} ${sex} family=${family}: мало разных результатов`).toBeGreaterThanOrEqual(SAMPLE / 2)
          for (const { text } of out) {
            expect(text, g.id).not.toMatch(/[{}|@]|\?\w+\?|undefined|null/)
            expect(text, `${g.id}: латиница в «${text}»`).not.toMatch(/[a-zA-Z]/)
            // UTF-8, прочитанный как cp1251: «Р“РёР»СЊРґ»
            expect(text, `${g.id}: битая кодировка в «${text}»`).not.toMatch(/Р[°µёѕ°ІЅЂ“”]|С[‚ЊЏ]|вЂ/)
            expect(text.length, `${g.id}: слишком длинно «${text}»`).toBeLessThanOrEqual(140)
            expect(text, g.id).toBe(text.trim())
          }
        }
      }
    })
  }
})
