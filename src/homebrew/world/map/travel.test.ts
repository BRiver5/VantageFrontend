import { describe, expect, it } from 'vitest'

import { fmtDuration, mainTerrain, plan, routeLegs, type Leg, type Terrain } from './travel'
import { ENCOUNTERS, journey } from './journey'
import { generateWorld } from './worldgen'

/** Прямая нога по одной местности: n точек на отрезке */
function leg(x0: number, x1: number, t: Terrain, n = 50, ford = -1): Leg {
  const pts: [number, number][] = []
  for (let i = 0; i <= n; i++) pts.push([x0 + ((x1 - x0) * i) / n, 0.5])
  return { pts, terr: pts.map(() => t), ford: pts.map((_, i) => i === ford) }
}

// карта 1000 px шириной, 1 км на пиксель: доля 0.1 = 100 км
const base = { kmPerPx: 1, W: 1000, H: 1000, places: [] }

describe('путешествие по правилам 5e', () => {
  it('обычный темп: 24 мили (≈38,6 км) за 8-часовой день', () => {
    const km = 24 * 1.609344
    const p = plan([leg(0, km / 1000, 'road')], { ...base, mode: 'foot', pace: 'normal' })
    expect(p.miles).toBeCloseTo(24, 1)
    expect(p.hours).toBeCloseTo(8, 1)
    expect(p.nights.length).toBe(0)
  })

  it('быстрый и медленный темп, лес вдвое медленнее', () => {
    const d = 0.3
    const fast = plan([leg(0, d, 'open')], { ...base, mode: 'foot', pace: 'fast' })
    const slow = plan([leg(0, d, 'open')], { ...base, mode: 'foot', pace: 'slow' })
    expect(fast.hours / slow.hours).toBeCloseTo(0.5, 2)
    const forest = plan([leg(0, d, 'forest')], { ...base, mode: 'foot', pace: 'fast' })
    expect(forest.hours / fast.hours).toBeCloseTo(2, 2)
  })

  it('ночлеги: в городе, если рядом, иначе лагерь; брод — +1 час', () => {
    const km = 24 * 1.609344
    const places = [{ x: km / 1000, y: 0.5, name: 'Белая Гавань' }]
    const p = plan([leg(0, (2.5 * km) / 1000, 'open', 100)], { ...base, places, mode: 'foot', pace: 'normal' })
    expect(p.nights.length).toBe(2)
    expect(p.nights[0].where).toBe('в «Белая Гавань»')
    expect(p.nights[1].where).toBe('лагерь: равнина')
    const f = plan([leg(0, 0.1, 'open', 50, 10)], { ...base, mode: 'foot', pace: 'normal' })
    const nof = plan([leg(0, 0.1, 'open', 50)], { ...base, mode: 'foot', pace: 'normal' })
    expect(f.fords).toBe(1)
    expect(f.hours - nof.hours).toBeCloseTo(1, 5)
  })

  it('корабль: 48 миль в сутки, навигация и вода', () => {
    const p = plan([leg(0, (96 * 1.609344) / 1000, 'water')], { ...base, mode: 'ship', pace: 'normal' })
    expect(p.days).toBeCloseTo(2, 2)
    expect(p.nights.length).toBe(1)
    expect(p.nights[0].where).toBe('на борту')
    const land = plan([leg(0, 0.2, 'forest'), leg(0.2, 0.4, 'desert')], { ...base, mode: 'foot', pace: 'normal' })
    expect(land.nav[0]).toEqual({ terrain: 'forest', dc: 15 })
    expect(land.water).toBeGreaterThan(Math.ceil(land.days))
  })

  it('длительность словами', () => {
    expect(fmtDuration(5, 8)).toBe('5 ч')
    expect(fmtDuration(19, 8)).toBe('2 дня 3 ч')
    expect(fmtDuration(40, 8)).toBe('5 дней')
    expect(fmtDuration(8, 8)).toBe('1 день')
  })
})

describe('пути по местности', () => {
  const w = generateWorld(512, 360, 99, 'continent')
  const land: [number, number][] = []
  for (let y = 0.3; y < 0.7 && land.length < 2; y += 0.01)
    for (let x = 0.3; x < 0.7 && land.length < 2; x += 0.01) {
      const z = w.heights[Math.floor(y * 360) * 512 + Math.floor(x * 512)]
      if (z > 50 && z < 800 && (!land.length || Math.hypot(land[0][0] - x, land[0][1] - y) > 0.25)) land.push([x, y])
    }

  it('пешком — по суше от остановки до остановки', () => {
    const legs = routeLegs(w.heights, w.A, w.B, 512, 360, { stops: land, mode: 'foot', roads: [], rivers: [] })
    expect(legs.length).toBe(1)
    const l = legs[0]!
    expect(l.pts[0]).toEqual(land[0])
    expect(l.pts[l.pts.length - 1]).toEqual(land[1])
    expect(l.terr.includes('water')).toBe(false)
  })

  it('корабль по суше не пройдёт', () => {
    const legs = routeLegs(w.heights, w.A, w.B, 512, 360, { stops: [land[0], land[0]], mode: 'ship', roads: [], rivers: [] })
    expect(legs[0] === null || legs[0].terr.every((t) => t === 'water')).toBe(true)
  })
})

describe('дорога по дням', () => {
  const km = 24 * 1.609344
  // 3 дня: день по дороге, потом полтора по лесу (лес вдвое медленнее)
  const p = plan([leg(0, km / 1000, 'road', 60), leg(km / 1000, (km * 1.75) / 1000, 'forest', 60)], { ...base, mode: 'foot', pace: 'normal' })

  it('делит путь на дни: км сходятся, у дня главная местность и место к вечеру', () => {
    expect(p.dayLegs.length).toBe(3)
    expect(p.dayLegs.reduce((a, d) => a + d.km, 0)).toBeCloseTo(p.km, 3)
    expect(mainTerrain(p.dayLegs[0])).toBe('road')
    expect(mainTerrain(p.dayLegs[1])).toBe('forest')
    expect(p.dayLegs[0].x).toBeCloseTo(km / 1000, 2)
  })

  it('погода и встречи от зерна: одно зерно — одни дни, в пустыне летом не льёт', () => {
    const a = journey(p, { season: 'summer', seed: 5 })
    expect(journey(p, { season: 'summer', seed: 5 })).toEqual(a)
    expect(a.map((d) => d.day)).toEqual([1, 2, 3])
    expect(a[1].terrain).toBe('forest')
    const desert = plan([leg(0, (km * 3) / 1000, 'desert', 90)], { ...base, mode: 'foot', pace: 'normal' })
    const kinds = new Set<string>()
    for (let s = 1; s < 60; s++) for (const d of journey(desert, { season: 'summer', seed: s })) kinds.add(d.weather.id)
    expect(kinds.has('heat')).toBe(true)
    expect(kinds.has('snow')).toBe(false)
    expect(kinds.has('fog')).toBe(false)
  })

  it('встречи бывают, и только из таблицы своей местности', () => {
    let n = 0
    for (let s = 1; s < 40; s++)
      for (const d of journey(p, { season: 'autumn', seed: s }))
        if (d.encounter) {
          n++
          expect(ENCOUNTERS[d.terrain]).toContain(d.encounter)
        }
    expect(n).toBeGreaterThan(5)
  })
})
