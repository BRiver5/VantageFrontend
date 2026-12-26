import { describe, expect, it } from 'vitest'
import { loadOfficial, officialOf } from './official'
import { forWay, wayOf } from './way'

describe('акт с цепочкой на каждого злодея', async () => {
  const heist = await loadOfficial(officialOf('heist')!)
  const act = heist.acts[3]
  it('без ответа видны все сцены', () => {
    expect(wayOf(act)).toBe('villain')
    expect(forWay(act, {})).toBe(act)
  })
  it.each(['spring', 'summer', 'autumn', 'winter'])('%s: восемь своих сцен, и до каждой можно дойти', (option) => {
    const { scenes, edges, start } = forWay(act, { villain: option }).timeline
    expect(scenes.filter((s) => s.way)).toHaveLength(8)
    expect(scenes.every((s) => !s.way || s.way.option === option)).toBe(true)
    const seen = new Set([start])
    for (const id of seen) for (const e of edges) if (e.from === id) seen.add(e.to)
    expect(scenes.filter((s) => !seen.has(s.id))).toEqual([])
  })
})
