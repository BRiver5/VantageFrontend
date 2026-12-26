import { describe, expect, it } from 'vitest'
import { mapOnLevel, tokenLevel } from '../../maps/levels'
import type { Asset } from '../../maps/assets'
import { OFFICIAL } from '../../tools/quests/official'
import { BATTLES } from './index'
import { battleMap, refsOf, toggleDoor, type BattlePlan } from './plan'

const build = async (id: string) => {
  const plan = (await BATTLES[id]()).default
  const art = new Map(refsOf(plan).map((r) => [r, { id: r, footprint: { w_cells: 1, h_cells: 1 }, urls: { original: '' } } as Asset]))
  return { plan, map: battleMap(plan, null, art) }
}
const dupes = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i)

describe.each(Object.keys(BATTLES))('боевая карта %s', (id) => {
  it('всё стоит на карте, этажи существуют, номера не повторяются', async () => {
    const { plan, map } = await build(id)
    const { cols, rows, cell_px } = map.grid
    const out = [...map.objects, ...map.tokens].filter((o) => !(o.x > 0 && o.x < cols! * cell_px && o.y > 0 && o.y < rows! * cell_px))
    expect(out.map((o) => ('label' in o ? o.label : o.name))).toEqual([])
    const levels = new Set<string | null>([null, ...plan.levels.map((l) => l.id)])
    const used = [...plan.walls.map((w) => w.on), ...plan.rooms.map((r) => r[1]), ...Object.keys(plan.items), ...plan.stairs.flatMap((s) => [s[2], s[3]])]
    expect(used.filter((l) => !levels.has(l))).toEqual([])
    expect(dupes([...map.objects, ...map.tokens, ...map.walls].map((o) => o.id))).toEqual([])
    expect(map.tokens.every((t) => levels.has(tokenLevel(map, t)))).toBe(true)
  })
  it('дверь открывается вместе с рисунком', async () => {
    const { plan, map } = await build(id)
    const open = (m: typeof map) => m.scene!.walls_art.flatMap((a) => a.doors).filter((d) => d.open).length
    for (const lv of plan.levels)
      for (const w of mapOnLevel(map, lv.id).walls.filter((x) => x.door)) {
        const next = toggleDoor(map, w.id)
        expect(next.walls.find((x) => x.id === w.id)!.door!.open).toBe(!w.door!.open)
        expect(open(next)).toBe(open(map) + (w.door!.open ? -1 : 1))
      }
  })
  it('портреты берутся из листов кампании', async () => {
    const { plan } = await build(id)
    expect(plan.fighters.flatMap((f) => f[4]?.sheet ?? []).filter((s) => !plan.sheets?.[s])).toEqual([])
  })
})

it('карта сцены существует, и её кампания та же', async () => {
  const bad: string[] = []
  const linked = new Set<string>()
  for (const info of OFFICIAL)
    for (const [i, act] of (await info.load()).default.acts.entries())
      for (const s of act.scenes) {
        if (!s.battle) continue
        const plan: BattlePlan | undefined = (await BATTLES[s.battle.id]?.())?.default
        linked.add(s.battle.id)
        if (!plan) bad.push(`нет карты ${s.battle.id}: ${s.id}`)
        else if (plan.scene.campaign !== info.id || plan.scene.act !== i + 1) bad.push(`чужой акт: ${s.id}`)
        else if (s.battle.floor && !plan.levels.some((l) => l.id === s.battle!.floor)) bad.push(`нет этажа: ${s.id}`)
      }
  for (const id of Object.keys(BATTLES)) if (!linked.has(id)) bad.push(`карта без сцены: ${id}`)
  expect(bad).toEqual([])
})
