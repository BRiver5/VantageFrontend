import { describe, expect, it } from 'vitest'
import { inside, type Pt, type Ward } from './cityGen'
import { localOf, cityProfile, riverNear, sampleCoast } from './profile'
import { populate } from './populate'
import { asServerPlan, isServerGen, recipeOf, waterOf } from './serverPlan'
import type { HomebrewWorldMap } from '../../../api/homebrewTypes'
import type { CityData } from '../../../api/worldCities'

const sq = (x: number, y: number, s: number): Pt[] => [
  [x, y],
  [x + s, y],
  [x + s, y + s],
  [x, y + s],
]

/** План как у сервера: площадь со статуей и жилые кварталы с домами */
function fakePlan() {
  const wards: Ward[] = [
    { id: 'w0', kind: 'market', poly: sq(950, 950, 100), center: [1000, 1000], inner: true, buildings: [{ id: 'w0-0', poly: sq(1010, 995, 6) }] },
  ]
  const kinds = ['residential', 'merchant', 'craft', 'temple', 'slum', 'harbour', 'fishing', 'residential'] as const
  kinds.forEach((kind, i) => {
    const x = 600 + (i % 4) * 200
    const y = i < 4 ? 700 : 1200
    wards.push({
      id: `w${i + 1}`,
      kind,
      poly: sq(x, y, 150),
      center: [x + 75, y + 75],
      inner: true,
      buildings: Array.from({ length: 12 }, (_, k) => ({ id: `w${i + 1}-${k}`, poly: sq(x + 10 + (k % 4) * 30, y + 10 + Math.floor(k / 4) * 40, 12), big: kind === 'temple' && k === 0 })),
    })
  })
  return asServerPlan({ size: 2000, wards })
}

describe('город версии 3', () => {
  it('рецепт и версия', () => {
    expect(isServerGen(3)).toBe(true)
    expect(isServerGen(2)).toBe(false)
    const r = recipeOf({ name: '', seed: 5, gen: 3, size: 'town', coast: 'e', edits: [], places: [], labels: [] }, ['fishing'])
    expect(r).toMatchObject({ seed: 5, size: 'town', coast: 'e', trades: ['fishing'] })
    expect(asServerPlan({}).size).toBe(2000)
  })

  it('местное: рыбаки ловят рыбу, у руин — руины', () => {
    const fish = localOf(['fishing'])
    expect(fish.local).toEqual(['fishing'])
    expect(fish.tropes).toContain('smugglers')
    const ruin = localOf(['farming'], ['ruin'])
    expect(ruin.local[0]).toBe('ruin')
    expect(ruin.tropes).toContain('expedition')
    // профиль по месту: город у моря с руинами рядом
    const p = cityProfile({ size: 'town', coast: true, river: false, roads: 1, capital: false, border: false, people: null, culture: null, land: null, near: ['ruin'] }, 3)
    expect(p.local[0]).toBe('ruin')
    expect(p.local).toContain('fishing')
  })

  it('заселение: доска на площади, местные жители и задания, статуя — не дом', () => {
    const plan = fakePlan()
    const profile = { trades: ['fishing' as const], wealth: 'modest' as const, theme: 'coast', ...localOf(['fishing'], ['ruin']) }
    let n = 0
    const places = populate(plan, profile, 'town', 7, [], () => `p${n++}`)
    const board = places.filter((p) => p.kind === 'board')
    expect(board).toHaveLength(1)
    expect(board[0].building).toBeUndefined()
    const at: Pt = [board[0].x! * plan.size, board[0].y! * plan.size]
    expect(inside(at, plan.wards[0].poly)).toBe(true)
    expect(places.some((p) => p.building === 'w0-0')).toBe(false)
    const hooks = places.filter((p) => p.kind === 'hook')
    expect(hooks.every((h) => h.options?.local)).toBe(true)
    expect(new Set(hooks.map((h) => h.options!.local))).toEqual(new Set(['ruin', 'fishing']))
    expect(places.filter((p) => p.kind === 'npc' && p.options?.local).length).toBeGreaterThan(0)
    // храм — в главном здании храмового квартала
    expect(places.find((p) => p.kind === 'temple')?.building).toBe('w4-0')
    // повторно — ничего нового
    expect(populate(plan, profile, 'town', 7, places, () => `q${n++}`)).toEqual([])
  })
})

describe('вода по карте мира', () => {
  /** маска 400×400: суша, кроме того, что wet(x, y) */
  const mask = (wet: (x: number, y: number) => boolean) => {
    const A = new Uint8ClampedArray(400 * 400 * 4)
    for (let y = 0; y < 400; y++) for (let x = 0; x < 400; x++) A[(y * 400 + x) * 4] = wet(x, y) ? 0 : 255
    return A
  }

  it('берег — в сторону моря', () => {
    expect(sampleCoast(mask((x) => x > 208), 400, 400, 0.5, 0.5)).toBe('e')
    expect(sampleCoast(mask((_, y) => y < 192), 400, 400, 0.5, 0.5)).toBe('n')
    expect(sampleCoast(mask(() => false), 400, 400, 0.5, 0.5)).toBeNull()
    // море далеко: только порт ищет дальше
    const far = mask((x) => x > 220)
    expect(sampleCoast(far, 400, 400, 0.5, 0.5)).toBeNull()
    expect(sampleCoast(far, 400, 400, 0.5, 0.5, 0.07)).toBe('e')
  })

  it('река у метки — с направлением русла', () => {
    const map = {
      width: 1000,
      height: 1000,
      pins: [{ id: 'p', x: 0.5, y: 0.5 }],
      lines: [{ id: 'r', kind: 'river', width: 3, points: [[0.5, 0.1], [0.505, 0.3], [0.5, 0.5], [0.495, 0.7], [0.5, 0.9]] }],
    } as unknown as HomebrewWorldMap
    const dir = riverNear(map, 'p')
    expect(dir).not.toBeNull()
    expect(Math.abs(dir! - 90)).toBeLessThan(10)
    const away = { ...map, pins: [{ id: 'p', x: 0.8, y: 0.5 }] } as unknown as HomebrewWorldMap
    expect(riverNear(away, 'p')).toBeNull()
  })

  it('заданное мастером — сильнее карты', () => {
    const d = { coast: 'auto', river: null } as unknown as CityData
    expect(waterOf(d, 's', 45)).toMatchObject({ coast: 's', river: true })
    expect(waterOf({ ...d, coast: 'none', river: false }, 's', 45)).toMatchObject({ coast: 'none', river: false })
    expect(recipeOf(waterOf(d, null, 45), [], 45)).toMatchObject({ coast: 'none', river: true, river_dir: 45 })
    expect(recipeOf(waterOf(d, null, null), [], null)).toMatchObject({ river: false, river_dir: null })
  })
})
