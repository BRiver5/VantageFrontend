/**
 * Карта города: рецепт → план. Вода и занятия «по карте мира» берутся у метки. Правка, от которой план строится
 * заново, ждёт новый план и ложится вместе с переехавшими правками и местами: дома не прыгают дважды.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { CityData } from '../../../api/worldCities'
import type { HomebrewWorldMap } from '../../../api'
import { generateCity, type CityPlan } from './cityGen'
import { dressPlan, planEdits, remapHouses, remapWards } from './cityOps'
import { cityContext, cityProfile, riverNear, type CityLand, type CityProfile, type CoastSide } from './profile'
import { asServerPlan, fetchPlan, isServerGen, recipeOf, useServerPlan, waterOf } from './serverPlan'

/** Что известно о месте города на карте мира */
export interface CitySite {
  map: HomebrewWorldMap | null | undefined
  pinId: string | null
  land: CityLand | null
  coast: CoastSide | null
  river: number | null
}

/** Настройки, от которых меняется план */
export type PlanPatch = Partial<
  Pick<CityData, 'seed' | 'gen' | 'size' | 'walls' | 'citadel' | 'coast' | 'river' | 'river_width' | 'density' | 'greenery' | 'culture' | 'trades'>
>

const EMPTY_PLAN = asServerPlan({})

export function siteOf(map: HomebrewWorldMap | null | undefined, pinId: string | null, land: CityLand | null, coast: CoastSide | null): CitySite {
  return { map, pinId, land, coast, river: riverNear(map, pinId) }
}

/** Старые города — как были: «auto» там без воды, их правки привязаны к плану */
const wetOf = (s: CitySite, d: CityData) => (isServerGen(d.gen) ? waterOf(d, s.coast, s.river) : d)

export const profileOf = (s: CitySite, d: CityData): CityProfile =>
  cityProfile(cityContext(s.map, s.pinId, wetOf(s, d), s.land), d.seed, { trades: d.trades, wealth: d.wealth })

const serverRecipe = (s: CitySite, d: CityData) => ({ ...recipeOf(wetOf(s, d), profileOf(s, d).trades, s.river), edits: planEdits(d.edits) })
const localPlan = (s: CitySite, d: CityData) =>
  generateCity(
    {
      seed: d.seed,
      size: d.size,
      walls: d.walls,
      citadel: d.citadel,
      coast: d.coast,
      river: d.river,
      culture: d.culture,
      gen: d.gen,
      trades: profileOf(s, d).trades,
    },
    planEdits(d.edits),
  )
const planFor = (s: CitySite, d: CityData, signal?: AbortSignal): Promise<CityPlan> =>
  isServerGen(d.gen) ? fetchPlan(serverRecipe(s, d), signal) : Promise.resolve(localPlan(s, d))

export function useCityPlan({
  site,
  data,
  live,
  change,
}: {
  /** null — карта мира ещё не прочитана */
  site: CitySite | null
  data: CityData
  live: { current: CityData }
  change: (fn: (d: CityData) => CityData) => void
}) {
  const server = isServerGen(data.gen)
  const { seed, gen, size, walls, citadel, coast, river, river_width, density, greenery, culture, trades, wealth, edits } = data
  // правки сноса и имён плана не меняют: ключ — только то, что уйдёт генератору
  const planKey = JSON.stringify([seed, gen, size, walls, citadel, coast, river, river_width, density, greenery, culture, trades, wealth, planEdits(edits)])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const recipeData = useMemo(() => data, [planKey])
  const recipe = useMemo(() => (site && server ? serverRecipe(site, recipeData) : null), [site, server, recipeData])
  const remote = useServerPlan(recipe)
  const local = useMemo(() => (site && !server ? localPlan(site, recipeData) : null), [site, server, recipeData])
  const base = server ? remote.plan : local
  const plan = useMemo(() => (base ? dressPlan(base, edits) : EMPTY_PLAN), [base, edits])
  const profile = useMemo(() => (site ? profileOf(site, recipeData) : null), [site, recipeData])

  /** настройки, которые уже выбраны, но план под них ещё строится */
  const [draft, setDraft] = useState<PlanPatch | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [lost, setLost] = useState(0)
  const job = useRef<{ ac: AbortController; patch: PlanPatch; fns: ((d: CityData) => CityData)[] } | null>(null)
  useEffect(() => () => job.current?.ac.abort(), [])

  /**
   * Перестроить план: patch — настройки, fn — правки кварталов кистью. Новый вызов до готовности прежнего
   * складывается с ним. fresh — другой город: правки кварталов и домов не переезжают, что делать с местами, решает fn.
   */
  const rebuild = useCallback(
    async (patch: PlanPatch, fn?: (d: CityData) => CityData, fresh = false): Promise<boolean> => {
      if (!site) return false
      const prev = job.current
      prev?.ac.abort()
      const ac = new AbortController()
      const me = { ac, patch: { ...prev?.patch, ...patch }, fns: [...(prev?.fns ?? []), ...(fn ? [fn] : [])] }
      job.current = me
      setDraft(me.patch)
      setError(null)
      setLost(0)
      try {
        for (;;) {
          const start = live.current
          const want: CityData = me.fns.reduce((d, f) => f(d), { ...start, ...me.patch })
          let next = want
          let missed = 0
          if (!fresh) {
            const from = dressPlan(await planFor(site, start, ac.signal), start.edits)
            // номера кварталов сдвигают только настройки: сначала голый план, по нему — правки кварталов
            const moved = Object.keys(me.patch).length > 0
            const w = moved ? remapWards(from, await planFor(site, { ...want, edits: [] }, ac.signal), want.edits) : { edits: want.edits, lost: 0 }
            const to = await planFor(site, { ...want, edits: w.edits }, ac.signal)
            const h = remapHouses(from, to, w.edits, want.places)
            missed = w.lost + h.lost
            next = { ...want, edits: h.edits, places: h.places }
          } else await planFor(site, want, ac.signal)
          if (ac.signal.aborted) return false
          // пока строилось, поправили дома или места — посчитать заново по ним
          if (live.current.edits !== start.edits || live.current.places !== start.places) continue
          change((d) => ({ ...d, ...me.patch, edits: next.edits, places: next.places }))
          setLost(missed)
          return true
        }
      } catch (e) {
        if (!ac.signal.aborted) setError(e instanceof Error ? e.message : 'План не построился')
        return false
      } finally {
        if (job.current === me) {
          job.current = null
          setDraft(null)
        }
      }
    },
    [site, live, change],
  )

  return {
    server,
    /** план с наложенными правками; пока нет — пустой */
    plan,
    /** тот же план без сноса и имён: меняется, только когда генератор построил новый */
    base,
    ready: !!base && !remote.busy,
    profile,
    draft,
    busy: !!draft || remote.busy,
    error: error ?? (server ? remote.error : null),
    lost,
    rebuild,
  }
}
