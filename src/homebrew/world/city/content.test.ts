import { describe, expect, it } from 'vitest'
import type { CityPlace } from '../../../api/worldCities'
import { generateCity } from './cityGen'
import { articleText } from './article'
import { populate, targets } from './populate'
import { cityContext, cityProfile, sampleLand, type CityContext } from './profile'

const base: CityContext = {
  size: 'town',
  coast: false,
  river: false,
  roads: 1,
  capital: false,
  border: false,
  people: null,
  culture: null,
  land: { mountain: 0, forest: 0.2, desert: 0, snow: 0, swamp: 0, open: 0.6 },
}

describe('профиль города', () => {
  it('горы — рудники и горная тема, порт — море, столица — двор', () => {
    const mine = cityProfile({ ...base, land: { ...base.land!, mountain: 0.6, open: 0.1 } }, 5)
    expect(mine.trades[0]).toBe('mining')
    expect(mine.theme).toBe('mountain')
    const port = cityProfile({ ...base, size: 'city', coast: true }, 5)
    expect(port.trades).toContain('harbor')
    expect(port.theme).toBe('coast')
    const cap = cityProfile({ ...base, size: 'capital', capital: true, roads: 4 }, 5)
    expect(cap.trades[0]).toBe('court')
    expect(cap.theme).toBe('city')
    const steppe = cityProfile({ ...base, people: 'nomad', land: { ...base.land!, desert: 0.4, forest: 0 } }, 5)
    expect(steppe.trades).toContain('herding')
    expect(steppe.theme).toBe('desert')
  })

  it('тот же город — тот же профиль; правка мастера — поверх', () => {
    expect(cityProfile(base, 9)).toEqual(cityProfile(base, 9))
    const own = cityProfile(base, 9, { trades: ['faith', 'crafts'], wealth: 'rich' })
    expect(own.trades).toEqual(['faith', 'crafts'])
    expect(own.wealth).toBe('rich')
  })

  it('земля из масок и контекст из карты', () => {
    const w = 20
    const h = 20
    const A = new Uint8ClampedArray(w * h * 4)
    const B = new Uint8ClampedArray(w * h * 4)
    for (let i = 0; i < w * h; i++) {
      A[i * 4] = 255
      A[i * 4 + 1] = 200
    }
    const land = sampleLand(A, B, w, h, 0.5, 0.5, 0.2)!
    expect(land.mountain).toBeCloseTo(200 / 255, 2)
    const ctx = cityContext(
      {
        width: 2048,
        height: 1440,
        layers: [],
        pins: [
          { id: 'a', x: 0.5, y: 0.5, label: 'А', icon: 'capital', realm: 'r1' },
          { id: 'b', x: 0.55, y: 0.5, label: 'Б', icon: 'town', realm: 'r2' },
        ],
        labels: [],
        lines: [
          {
            id: 'l',
            kind: 'road',
            width: 1,
            points: [
              [0.5, 0.51],
              [0.7, 0.7],
            ],
          },
        ],
        realms: [{ id: 'r1', name: 'К', culture: 'settlements-nordic', kind: 'naval' }],
      } as never,
      'a',
      { size: 'city', coast: 's', river: true, culture: null },
      land,
    )
    expect(ctx).toMatchObject({ coast: true, river: true, roads: 1, capital: true, border: true, people: 'naval', culture: 'settlements-nordic' })
  })
})

describe('план по занятиям', () => {
  const recipe = { seed: 42, size: 'city' as const, coast: 's' as const, river: false }
  const count = (p: ReturnType<typeof generateCity>, k: string) => p.wards.filter((w) => w.kind === k).length
  it('город версии 1 занятия не меняют', () => {
    expect(generateCity({ ...recipe, gen: 1, trades: ['harbor', 'trade'] })).toEqual(generateCity(recipe))
  })
  it('с версии 2: порт — больше пристаней, торговля — больше купеческих кварталов', () => {
    let harbour = 0
    let merchant = 0
    for (let seed = 1; seed <= 12; seed++) {
      const plain = generateCity({ ...recipe, seed, gen: 2, trades: [] })
      const busy = generateCity({ ...recipe, seed, gen: 2, trades: ['harbor', 'trade'] })
      harbour += count(busy, 'harbour') - count(plain, 'harbour')
      merchant += count(busy, 'merchant') - count(plain, 'merchant')
    }
    expect(harbour).toBeGreaterThan(0)
    expect(merchant).toBeGreaterThan(0)
  })
})

describe('населить город', () => {
  const plan = generateCity({ seed: 7, size: 'city', coast: 'none', gen: 2, trades: ['mining'] })
  const profile = { trades: ['mining' as const, 'crafts' as const], wealth: 'modest' as const, theme: 'mountain', local: ['mining', 'crafts'], tropes: [] }
  let n = 0
  const id = () => `p${++n}`

  it('места по размеру, в разных домах, лавки и цех шахтёров, тема города', () => {
    const add = populate(plan, profile, 'city', 7, [], id)
    const want = targets('city', 'modest')
    for (const [k, v] of Object.entries(want)) expect(add.filter((p) => p.kind === k).length).toBeLessThanOrEqual(v!)
    expect(add.length).toBeGreaterThan(15)
    expect(new Set(add.map((p) => p.building)).size).toBe(add.length)
    expect(add.find((p) => p.kind === 'shop')!.fixed).toEqual({ kind: 'Горняцкий припас' })
    expect(add.find((p) => p.kind === 'guild')!.fixed).toEqual({ kind: 'Ремесленный цех' })
    expect(add.every((p) => p.theme === 'mountain' && p.seed != null)).toBe(true)
    // запись места — десятки байт
    expect(JSON.stringify(add).length / add.length).toBeLessThan(150)
    const temple = add.find((p) => p.kind === 'temple')!
    const ward = plan.wards.find((w) => w.buildings.some((b) => b.id === temple.building))!
    expect(ward.kind).toBe('temple')
  })

  it('повторно — только недостающее', () => {
    const first = populate(plan, profile, 'city', 7, [], id)
    expect(populate(plan, profile, 'city', 7, first, id)).toEqual([])
    const fewer = first.filter((p) => p.kind !== 'tavern')
    const again = populate(plan, profile, 'city', 7, fewer, id)
    expect(again.map((p) => p.kind)).toEqual(first.filter((p) => p.kind === 'tavern').map(() => 'tavern'))
  })
})

describe('статья города', () => {
  it('профиль, глава, беда и места по группам', () => {
    const places: CityPlace[] = [
      { id: '1', kind: 'tavern', name: 'Ржавая кирка', building: 'w1-1' },
      { id: '2', kind: 'shop', name: '', building: 'w1-2' },
    ]
    const set = (fields: Record<string, string>) => ({
      kind: 'x',
      title: '',
      title_field: 'name',
      seed: 1,
      theme: null,
      theme_label: '',
      options: {},
      state: {},
      fields: Object.entries(fields).map(([key, value]) => ({ key, label: key, value })),
    })
    const text = articleText(
      { name: 'Кузня', size: 'town', seed: 1, profile: { trades: ['mining'], wealth: 'rich', theme: 'mountain', local: [], tropes: [] }, realm: 'Велья', people: 'highland', places },
      set({ size: 'Городок, около 2 000 жителей', ruler: 'Бургомистр — Ганс', feature: 'Дым из штолен', trouble: 'Обвал', rumor: 'В шахте поют' }),
      [set({ owner: 'Брам', feature: 'Пиво с рудой' }), set({ name: 'Кирка и фонарь', kind: 'Горняцкий припас', owner: 'Ода' })],
      ['', 'Кирка и фонарь'],
    )
    expect(text).toContain('королевство [[Велья]]')
    expect(text).toContain('горцы')
    expect(text).toContain('**Чем живёт:** рудники')
    expect(text).toContain('**Жителей:** около 2 000\n')
    expect(text).toContain('Бургомистр — Ганс')
    expect(text).toContain('### Таверна')
    expect(text).toContain('**Ржавая кирка** — держит Брам; Пиво с рудой')
    expect(text).toContain('**Кирка и фонарь** — горняцкий припас; хозяин Ода')
  })
})
