import { expect, it } from 'vitest'
import { cleanParty, forParty } from './party'
import { loadOfficial, officialOf } from './official'

const book = await loadOfficial(officialOf('phandelver')!)

it('без правок кампания та же самая', () => {
  expect(forParty(book, cleanParty(null, book))).toBe(book)
})

it('больше героев и выше уровень – бой легче, опыт тот же', () => {
  const [act] = book.acts
  const i = act.fights.findIndex((f) => f.rating === 'deadly')
  const big = forParty(book, { size: 6, levels: { [act.n]: 10 } })
  expect(big.size).toBe(6)
  expect(big.acts[0].level).toBe(10)
  expect(big.acts[0].fights[i].rating).not.toBe('deadly')
  expect(big.acts[0].fights[i].xp).toBe(act.fights[i].xp)
  expect(big.acts[0].fights[i].tactics).toBe(act.fights[i].tactics)
  expect(big.acts[1].level).toBe(book.acts[1].level)
})

it('чужое и лишнее из браузера отбрасывается', () => {
  const same = book.acts[1].level
  expect(cleanParty({ size: 99, levels: { 1: 40, 2: same, 77: 5, 3: 'x' } }, book)).toEqual({ size: 8, levels: { 1: 20 } })
  expect(cleanParty('мусор', book)).toEqual({ size: 4, levels: {} })
})
