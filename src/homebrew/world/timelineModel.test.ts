import { describe, expect, it } from 'vitest'
import type { HomebrewTimelineEvent } from '../../api/homebrewTypes'
import { anchorsFor, eraOf, exampleEras, scaleLayout } from './timelineModel'
import { PAGE_PROMPTS, promptBody } from './wizard/wizardModel'
import { tidy } from '../model'

const ev = (year: number, id = String(year)): HomebrewTimelineEvent => ({ id, year, title: `e${year}`, body: '', page_id: null })

describe('хронология мира', () => {
  it('подсказки: жанровые добавляются, порядок — от древних к нынешним', () => {
    const base = anchorsFor(null)
    const sea = anchorsFor('sea')
    expect(sea.length).toBe(base.length + 2)
    expect(sea.some((a) => a.title === 'Великий потоп')).toBe(true)
    expect(sea.map((a) => a.ago)).toEqual([...sea.map((a) => a.ago)].sort((a, b) => b - a))
    expect(sea.at(-1)?.ago).toBe(0)
    expect(anchorsFor('свой жанр')).toEqual(base)
  })

  it('пример эпох: подряд, последняя — до сих пор', () => {
    let n = 0
    const eras = exampleEras(1492, () => `e${++n}`)
    expect(eras.map((e) => e.id)).toEqual(['e1', 'e2', 'e3'])
    expect(eras[0].end).toBe(eras[1].start)
    expect(eras[1].end).toBe(eras[2].start)
    expect(eras[2].end).toBeNull()
    expect(eraOf(1492, eras)?.name).toBe('Нынешние дни')
    expect(eraOf(1492 - 2000, eras)?.name).toBe('Эпоха Основания')
    expect(eraOf(-10_000, eras)).toBeNull()
  })

  it('шкала: нечего рисовать — null; доли внутри 0…1; «сейчас» на месте', () => {
    expect(scaleLayout([], [ev(5)])).toBeNull()
    const s = scaleLayout([{ id: 'a', name: 'А', start: 0, end: null }], [ev(100), ev(-50)], 200)!
    expect(s).not.toBeNull()
    for (const x of [...s.events.map((e) => e.x), s.now!, s.eras[0].from, s.eras[0].to]) {
      expect(x).toBeGreaterThan(0)
      expect(x).toBeLessThan(1)
    }
    expect(s.events.map((e) => e.event.year)).toEqual([-50, 100])
    // эпоха без конца тянется до самого позднего года — «сейчас»
    expect(s.eras[0].to).toBeCloseTo(s.now!)
    // один и тот же год у всех — шкала не схлопывается
    const one = scaleLayout([{ id: 'a', name: '', start: 7, end: 7 }], [], null)!
    expect(Number.isFinite(one.at(7))).toBe(true)
  })

  it('сохранение переворачивает эпоху с концом раньше начала', () => {
    const w = tidy('setting', { name: 'М', pages: [], eras: [{ id: 'a', name: ' Эпоха ', start: 1200, end: 12 }] })
    expect(w.eras).toEqual([{ id: 'a', name: 'Эпоха', start: 12, end: 1200 }])
  })
})

describe('вопросы-подсказки к статьям', () => {
  it('у каждого раздела есть вопросы', () => {
    for (const qs of Object.values(PAGE_PROMPTS)) expect(qs.length).toBeGreaterThan(0)
  })
  it('текст из ответов: пустые пропускаются', () => {
    const qs = PAGE_PROMPTS.faction
    expect(promptBody(qs, ['Власти', '', ' Гильдия воров '])).toBe('**Чего хотят?** Власти\n\n**Кто их враги?** Гильдия воров')
    expect(promptBody(qs, [])).toBe('')
  })
})
