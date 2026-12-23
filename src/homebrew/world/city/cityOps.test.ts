import { describe, expect, it } from 'vitest'
import type { CityEdit, CityPlace } from '../../../api/worldCities'
import { centroid, generateCity, type CityPlan } from './cityGen'
import { dressPlan, planEdits, remapHouses, remapWards, withHouses, withoutWard } from './cityOps'

const recipe = { seed: 7, size: 'city' as const, walls: null, citadel: null, coast: 'none' as const, river: false, culture: null, gen: 2, trades: [] }
const plan = generateCity(recipe, [])
const houses = plan.wards.flatMap((w) => w.buildings)
const place = (id: string, building: string): CityPlace => ({ id, building, kind: 'tavern', name: id })
/** тот же город с другими номерами, как после перестройки */
const renumbered: CityPlan = {
  ...plan,
  wards: plan.wards.map((w, i) => ({ ...w, id: `n${i}`, buildings: w.buildings.map((b, j) => ({ ...b, id: `n${i}-${w.buildings.length - j}` })) })),
}
const at = (p: CityPlan, id: string) => centroid(p.wards.flatMap((w) => w.buildings).find((b) => b.id === id)!.poly)

describe('правки города', () => {
  const ward = plan.wards.find((w) => w.kind === 'residential' && w.buildings.length > 3)!
  const edits: CityEdit[] = [
    { target: ward.id, op: 'ward', value: 'slum' },
    { target: ward.id, op: 'name', value: 'Дно' },
    { target: ward.buildings[1].id, op: 'remove', value: '1' },
  ]

  it('снос и имя накладываются без генератора и снимаются', () => {
    expect(planEdits(edits)).toEqual([edits[0]])
    const d = dressPlan(plan, edits)
    const w = d.wards.find((x) => x.id === ward.id)!
    expect(w.name).toBe('Дно')
    expect(w.buildings.filter((b) => b.removed).map((b) => b.id)).toEqual([ward.buildings[1].id])
    const back = dressPlan(d, [])
    expect(back.wards.some((x) => x.name || x.buildings.some((b) => b.removed))).toBe(false)
    expect(withoutWard(edits, ward.id)).toEqual([])
  })

  it('тот же план — ничего не меняется', () => {
    const places = [place('a', houses[5].id), place('b', houses[40].id)]
    const w = remapWards(plan, plan, edits)
    const h = remapHouses(plan, plan, w.edits, places)
    expect([w.lost, h.lost]).toEqual([0, 0])
    expect(h.edits).toEqual(edits)
    expect(h.places).toEqual(places)
  })

  it('номера сдвинулись — правки и места остаются на своих домах', () => {
    const w = remapWards(plan, renumbered, edits)
    const h = remapHouses(plan, renumbered, w.edits, [place('a', houses[5].id)])
    expect([w.lost, h.lost]).toEqual([0, 0])
    expect(renumbered.wards.find((x) => x.id === w.edits[0].target)!.center).toEqual(ward.center)
    expect(at(renumbered, h.edits.find((e) => e.op === 'remove')!.target)).toEqual(at(plan, ward.buildings[1].id))
    expect(at(renumbered, h.places[0].building!)).toEqual(at(plan, houses[5].id))
  })

  it('дома больше нет — место остаётся точкой, снос теряется', () => {
    const empty = { ...plan, wards: plan.wards.map((w) => ({ ...w, buildings: [] })) }
    const h = remapHouses(plan, empty, withHouses([], [houses[1].id, houses[2].id], true), [place('a', houses[5].id)])
    const c = at(plan, houses[5].id)
    expect(h.lost).toBe(2)
    expect(h.places[0]).toMatchObject({ building: null, x: c[0] / plan.size, y: c[1] / plan.size })
  })

  it('два места не садятся в один дом', () => {
    const one = { ...plan, wards: plan.wards.map((w) => ({ ...w, buildings: w.buildings.filter((b) => b.id === houses[5].id) })) }
    const h = remapHouses(plan, one, [], [place('a', houses[5].id), place('b', houses[6].id)])
    expect(h.places.filter((p) => p.building).length).toBe(1)
  })
})
