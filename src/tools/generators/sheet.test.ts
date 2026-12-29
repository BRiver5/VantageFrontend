import { describe, expect, it } from 'vitest'

import type { GeneratedSet, SetField } from '../../api/namegen'
import { keepLocked, peopleOf, placeAsSet, readSheet, whoIs } from './sheet'

const set = (fields: SetField[], more: Partial<GeneratedSet> = {}): GeneratedSet => ({
  kind: 'npc',
  title: 'НИП',
  title_field: 'name',
  seed: 7,
  theme: null,
  theme_label: '',
  options: {},
  state: {},
  fields,
  ...more,
})
const f = (key: string, value: string | string[], more: Partial<SetField> = {}): SetField => ({ key, label: key, value, ...more })

describe('whoIs', () => {
  it('отделяет роль от имени', () => {
    expect(whoIs('Бывший жрец: Вильма (человек)', 'Приближённые')).toEqual(['Вильма (человек)', 'Бывший жрец'])
    expect(whoIs('Глашатай — Риран (эльф)', 'Команда')).toEqual(['Риран (эльф)', 'Глашатай'])
  })
  it('без роли берёт подпись поля', () => {
    expect(whoIs('Орм Синезубый (человек)', 'Держит')).toEqual(['Орм Синезубый (человек)', 'Держит'])
  })
})

describe('readSheet', () => {
  it('раскладывает НИП: имя, строка под именем, описание, остальное', () => {
    const s = readSheet(set([f('name', 'Мира'), f('people', 'Эльф'), f('occupation', 'писарь'), f('appearance', 'Высокая'), f('secret', 'тайна')]))
    expect(s.title).toBe('Мира')
    expect(s.sub.map((x) => x.key)).toEqual(['people', 'occupation'])
    expect(s.lead?.key).toBe('appearance')
    expect(s.facts.map((x) => x.key)).toEqual(['secret'])
  })
  it('людей набора отдаёт отдельно, с ролью из строки', () => {
    const person = { line: 0, name: 'Риран', people: 'эльф', sex: 'm' as const, gen: 'g', role: 'глашатай' }
    const crew = f('crew', ['Глашатай — Риран (эльф)'], { label: 'Команда', persons: [person] })
    const s = readSheet(set([f('name', 'Чайка'), crew, f('cargo', 'соль')], { kind: 'ship' }))
    expect(s.cast).toEqual([crew])
    expect(s.facts.map((x) => x.key)).toEqual(['cargo'])
    expect(peopleOf(crew)[0]).toMatchObject({ name: 'Риран (эльф)', role: 'Глашатай' })
  })
})

describe('placeAsSet', () => {
  it('узнаёт таверну и лавку по роду места', () => {
    expect(placeAsSet('Постоялый двор: Сонный Кров')).toEqual({ kind: 'tavern', name: 'Сонный Кров' })
    expect(placeAsSet('Ювелир: Лунная Огранка')).toEqual({ kind: 'shop', name: 'Лунная Огранка' })
  })
  it('остальные места своим генератором не открываются', () => {
    expect(placeAsSet('Донжон: Бастион Трёх Стрел')).toBeNull()
    expect(placeAsSet('Просто строка')).toBeNull()
  })
})

describe('keepLocked', () => {
  const prev = set([f('name', 'Мира'), f('secret', 'старая тайна'), f('trait', 'тихая')], {
    look: { people: 'эльф' },
    face: 1,
    state: { face: '1', 'look:hair': 'рыжие', type: 'scribe' },
  })
  const next = set([f('name', 'Орм'), f('secret', 'новая тайна'), f('trait', 'громкий')], {
    seed: 9,
    look: { people: 'дварф' },
    face: 2,
    state: { face: '2', 'look:hair': 'седые', type: 'smith' },
  })

  it('без замков набор не трогает', () => {
    expect(keepLocked(prev, next, new Set())).toBe(next)
  })
  it('возвращает закреплённые строки, остальное новое; зерна больше нет', () => {
    const out = keepLocked(prev, next, new Set(['secret']))
    expect(out.fields.map((x) => x.value)).toEqual(['Орм', 'старая тайна', 'громкий'])
    expect(out.seed).toBeNull()
  })
  it('зерно остаётся, когда сервер сам вернул закреплённое', () => {
    const kept = set([f('name', 'Орм'), f('secret', 'старая тайна'), f('trait', 'громкий')], { seed: 9 })
    expect(keepLocked(prev, kept, new Set(['secret'])).seed).toBe(9)
  })
  it('закреплённая внешность держит портрет и его состояние', () => {
    const out = keepLocked(
      { ...prev, fields: [...prev.fields, f('appearance', 'рыжая')] },
      { ...next, fields: [...next.fields, f('appearance', 'седой')] },
      new Set(['appearance']),
    )
    expect(out.look).toEqual({ people: 'эльф' })
    expect(out.face).toBe(1)
    expect(out.state).toEqual({ face: '1', 'look:hair': 'рыжие', type: 'smith' })
    expect(out.seed).toBeNull()
  })
  it('людей закреплённого поля не теряет', () => {
    const person = { line: null, name: 'Орм', people: 'человек', sex: 'm' as const, gen: 'g', role: 'держит' }
    const a = set([f('name', 'Кров'), f('owner', 'Орм', { persons: [person] })], { kind: 'tavern' })
    const b = set([f('name', 'Якорь'), f('owner', 'Орм')], { kind: 'tavern' })
    expect(keepLocked(a, b, new Set(['owner'])).fields[1].persons).toEqual([person])
  })
})
