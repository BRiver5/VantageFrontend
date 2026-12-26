import { describe, expect, it } from 'vitest'
import { ACT_MAP } from './ActMap'
import { loadOfficial, OFFICIAL } from './official'
import { layoutTimeline } from './timelineLayout'

describe('узкая схема акта', () => {
  it.each(OFFICIAL)('$label: каждая стрелка ведёт вниз, в ряду не больше двух сцен, схема узкая', async (info) => {
    const c = await loadOfficial(info)
    for (const { timeline: t } of c.acts) {
      const ids = [...t.scenes, ...t.endings].map((x) => x.id)
      const map = layoutTimeline(
        t.start,
        t.scenes.map((s) => s.id),
        t.endings.map((e) => e.id),
        t.edges,
        ACT_MAP,
      )
      expect([...map.nodes.keys()].sort()).toEqual([...ids].sort())
      for (const e of t.edges) expect(map.nodes.get(e.to)!.y, `${e.from} > ${e.to}`).toBeGreaterThan(map.nodes.get(e.from)!.y)
      const inRow = [...map.nodes.values()].map((n) => [...map.nodes.values()].filter((m) => m.layer === n.layer).length)
      expect(Math.max(...inRow)).toBeLessThanOrEqual(ACT_MAP.maxRow)
      expect(map.width).toBeLessThanOrEqual(345)
    }
  })
})
