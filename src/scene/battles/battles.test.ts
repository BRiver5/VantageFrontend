import { describe, expect, it } from 'vitest'
import { cellOf } from '../../maps/geometry'
import { groundLevel, mapOnLevel, othersInView, tokenLevel } from '../../maps/levels'
import type { Asset } from '../../maps/assets'
import { OFFICIAL } from '../../tools/quests/official'
import { houseTops } from '../interiors'
import { BATTLES } from './index'
import { battlePreset } from './preset'
import { battleMap, exitMarks, refsOf, secretStairs, stairMarks, toggleDoor, type BattlePlan } from './plan'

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
    // сервер комнаты принимает только целый порядок
    expect(map.objects.filter((o) => !Number.isInteger(o.z)).map((o) => o.name)).toEqual([])
  })
  it('стены не бросают тень на крыши: у каждой есть глухая стена или край по её контуру', async () => {
    const { map } = await build(id)
    const tops = new Set(houseTops(map.scene!))
    expect(map.scene!.interiors!.filter((r) => /^Крыша/.test(r.name ?? '') && !tops.has(r)).map((r) => `${r.name}, ${r.level_id}`)).toEqual([])
  })
  it('выходы подписаны коротко, стоят на карте и на своём этаже', async () => {
    const { plan, map } = await build(id)
    const { cols, rows, cell_px } = map.grid
    const bad = (plan.exits ?? []).filter((e) => {
      const at = exitMarks(plan, e.on, false).find((m) => m.exit === e.dir && m.label === e.label)?.at
      const inside = at && at.x > 0 && at.x < cols! * cell_px && at.y > 0 && at.y < rows! * cell_px
      return !inside || !plan.levels.some((l) => l.id === e.on) || !e.label || e.label.length > 14
    })
    expect(plan.exits?.length).toBeGreaterThan(0)
    expect(bad).toEqual([])
  })
  it('в комнату уходит без героев из примера: NPC на своих местах и со статблоком, герои рядом в стороне от них', async () => {
    const { plan, map } = await build(id)
    const body = battlePreset(id, plan, map)
    const npc = body.encounters[0].creatures
    expect(body.map.tokens).toEqual([])
    expect(npc).toHaveLength(plan.fighters.filter((f) => f[3] !== 'party').length)
    expect(npc.filter((c) => !c.catalog_ref).map((c) => c.name)).toEqual([])
    const placed = map.tokens.filter((t) => t.side !== 'party')
    expect(npc.map((c) => [c.name, c.x, c.y, c.elevation_ft])).toEqual(placed.map((t) => [t.label, t.x, t.y, t.elevation_ft]))
    const start = body.map.zones!.find((z) => z.name === 'старт')!.shape.cells!
    // десять мест, а в запертой каморке — сколько влезет
    expect(start.length).toBeGreaterThanOrEqual(8)
    expect(start.length).toBeLessThanOrEqual(10)
    expect(dupes(start)).toEqual([])
    const taken = placed.filter((t) => tokenLevel(map, t) === groundLevel(map)).map((t) => cellOf(map.grid, t).join())
    expect(start.filter((c) => taken.includes(c))).toEqual([])
    expect(body.layers.notes).toHaveLength(plan.stairs.length + plan.exits!.length)
  })
  it('каждая дверь одна, даже в круглой стене', async () => {
    const { plan, map } = await build(id)
    const holes = plan.walls.flatMap((w) => w.holes ?? []).filter(([, , , style]) => style !== 'gap' && style !== 'glass')
    expect(map.walls.filter((w) => w.door).length).toBe(holes.length)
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

it('склад: через проём видно бойцов другого этажа, но не тех, кто за стеной', async () => {
  const { plan, map } = await build('warehouse')
  const names = (level: string, m = map) => othersInView(m, level).map((t) => t.label)
  // с балкона видно кенку в зале; Ренаэр в чулане и герои во дворе не видны
  expect(names('upper')).toEqual(['Кенку 1', 'Кенку 2', 'Кенку 3', 'Кенку 4'])
  expect(names('ground')).toEqual([])
  const put = (x: number, y: number) => ({
    ...map,
    tokens: map.tokens.map((t, i) => (i ? t : { ...t, x: (x + plan.offset[0]) * 70, y: (y + plan.offset[1]) * 70, elevation_ft: 15 })),
  })
  expect(names('ground', put(12, 9))).toEqual(['Воин'])
  expect(names('ground', put(8.5, -1.5))).toEqual([])
})
it('склад: стрелка лестницы ведёт вверх из зала и вниз с балкона', async () => {
  const { map } = await build('warehouse')
  const marks = (level: string) => stairMarks(mapOnLevel(map, level)).map((s) => [s.label, s.up])
  expect(marks('ground')).toEqual([['Балкон', true]])
  expect(marks('upper')).toEqual([['Зал', false]])
})

it('укрытие: выходы подписаны, но не переносят, портал видит только мастер', async () => {
  const { plan, map } = await build('hideout')
  const labels = (asPlayer: boolean) => exitMarks(plan, 'hide', asPlayer).map((e) => e.label)
  expect(labels(false)).toEqual(['К люку', 'Стоки', 'Стоки', 'Таверна', 'Дом', 'Портал'])
  expect(labels(true)).not.toContain('Портал')
  expect(exitMarks(plan, 'low', false)).toEqual([])
  expect(map.zones).toHaveLength(plan.stairs.length)
})

it('театр: люк в гримёрной видит только мастер, на странице и в комнате', async () => {
  const { plan, map } = await build('theatre')
  const hall = mapOnLevel(map, 'hall')
  expect(stairMarks(hall).map((s) => s.label)).toEqual(['Ход'])
  expect(stairMarks(hall, secretStairs(plan))).toEqual([])
  const notes = battlePreset('theatre', plan, map).layers.notes.filter((n) => n.icon === 'flag')
  expect(notes.map((n) => [n.label, n.hidden])).toEqual([
    ['↑ Театр', false],
    ['↓ Ход', true],
  ])
})

it('засада: в комнату уходит скрытой, на странице помечена', async () => {
  const { plan, map } = await build('warehouse')
  const hidden = battlePreset('warehouse', plan, map).encounters[0].creatures.filter((c) => c.hidden)
  expect(hidden.map((c) => c.name)).toEqual(['Кенку 1', 'Кенку 2', 'Кенку 3', 'Кенку 4'])
  expect(map.tokens.filter((t) => t.hidden)).toHaveLength(4)
})

it('проёмы между этажами уходят в комнату вместе с картой', async () => {
  const { plan, map } = await build('princes-canyon')
  const { openings, levels } = battlePreset('princes-canyon', plan, map).map
  expect(openings).toHaveLength(plan.open!.length)
  expect(openings!.every((o) => levels!.some((l) => l.id === o.lower) && levels!.some((l) => l.id === o.upper))).toBe(true)
  expect(othersInView(map, 'floor').map((t) => t.label)).toEqual(['Грифон 1', 'Грифон 2'])
})

it('карта сцены существует, и её кампания та же', async () => {
  const bad: string[] = []
  const linked = new Set<string>()
  for (const info of OFFICIAL)
    for (const [i, act] of (await info.load()).default.acts.entries())
      for (const s of act.scenes) {
        if (!s.battle) continue
        for (const id of new Set([s.battle.id, ...(s.battle.seasons ?? []).map((v) => v[1])])) {
          const plan: BattlePlan | undefined = (await BATTLES[id]?.())?.default
          linked.add(id)
          if (!plan) bad.push(`нет карты ${id}: ${s.id}`)
          else if (plan.scene.campaign !== info.id || plan.scene.act !== i + 1) bad.push(`чужой акт: ${s.id}`)
          else if (s.battle.floor && !plan.levels.some((l) => l.id === s.battle!.floor)) bad.push(`нет этажа: ${s.id}`)
        }
      }
  for (const id of Object.keys(BATTLES)) if (!linked.has(id)) bad.push(`карта без сцены: ${id}`)
  expect(bad).toEqual([])
})
