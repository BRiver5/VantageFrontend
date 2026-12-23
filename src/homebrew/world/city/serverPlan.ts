/**
 * План города генератора версии 3: строит сервер (app/citygen, схема Town Generator — кварталы Вороного,
 * стена с воротами, улицы от ворот к площади, река переменной ширины, порт и причалы). Здесь — тип ответа,
 * разбор и хук, который держит план в такт рецепту (с паузой на ввод и кешем одинаковых рецептов).
 */
import { useEffect, useState } from 'react'
import { getCityPlan, type CityData, type CityPlanRecipe, type CityTrade } from '../../../api/worldCities'
import type { CityPlan, Pt, Ward, WardKind } from './cityGen'
import type { CoastSide } from './profile'

/** Версия, с которой план строит сервер (у старых городов — генератор на клиенте) */
export const SERVER_GEN = 3

export const isServerGen = (gen: number | null | undefined) => (gen ?? 1) >= SERVER_GEN

/** Виды квартала, которые мастер может выбрать в плане сервера */
export const WARD_CHOICES_V3: WardKind[] = ['market', 'temple', 'castle', 'merchant', 'craft', 'residential', 'slum', 'park', 'harbour', 'fishing', 'suburb', 'farm', 'wild']

export interface ServerWard extends Ward {
  /** плотность застройки квартала (0.05–1.6); у площади, полей и пустошей нет */
  density?: number
  /** доля клеток ~8×8 м под деревом */
  trees?: number
}

export interface ServerPlan extends CityPlan {
  gen: number
  wards: ServerWard[]
  /** ширина русла, м, в каждой точке river */
  river_width: number[] | null
  bridges: { at: Pt; dir: Pt; len?: number }[]
  /** переулки: отрезки между застроенными кварталами */
  lanes: Pt[][]
  /** набережные — ленты: осевая линия и ширина, м */
  quays: { line: Pt[]; width: number }[]
  piers: { poly: Pt[]; kind: string }[]
  boats: { at: Pt; dir: Pt; len: number }[]
}

/** Ответ сервера → план; пропущенные поля — пустые (старый сервер, частичный ответ) */
export function asServerPlan(raw: unknown): ServerPlan {
  const r = (raw ?? {}) as Partial<ServerPlan>
  return {
    gen: r.gen ?? SERVER_GEN,
    size: r.size ?? 2000,
    wards: r.wards ?? [],
    walls: r.walls ?? [],
    towers: r.towers ?? [],
    gates: r.gates ?? [],
    streets: r.streets ?? [],
    water: r.water ?? null,
    river: r.river ?? null,
    river_width: r.river_width ?? null,
    bridges: r.bridges ?? [],
    lanes: r.lanes ?? [],
    quays: r.quays ?? [],
    piers: r.piers ?? [],
    boats: r.boats ?? [],
  }
}

/**
 * Рецепт для сервера из данных города; занятия — из профиля (по карте мира или поправленные).
 * Вода d — уже по карте мира (см. waterOf), riverDir — направление реки карты у метки.
 */
export function recipeOf(d: CityData, trades: CityTrade[], riverDir: number | null = null): CityPlanRecipe {
  return {
    seed: d.seed,
    size: d.size,
    walls: d.walls ?? null,
    citadel: d.citadel ?? null,
    coast: d.coast,
    river: d.river ?? null,
    river_width: d.river_width ?? null,
    river_dir: d.river ? riverDir : null,
    density: d.density ?? null,
    greenery: d.greenery ?? null,
    culture: d.culture ?? null,
    trades,
    edits: d.edits,
  }
}

const cache = new Map<string, ServerPlan>()

/** План с сервера; одинаковые рецепты — из памяти (отмена и перенос правок спрашивают прежние планы) */
export async function fetchPlan(recipe: CityPlanRecipe, signal?: AbortSignal): Promise<ServerPlan> {
  const key = JSON.stringify(recipe)
  const hit = cache.get(key)
  if (hit) {
    // свежее — в конец: выбрасывается самый давний
    cache.delete(key)
    cache.set(key, hit)
    return hit
  }
  const plan = asServerPlan(await getCityPlan(recipe, signal))
  cache.set(key, plan)
  if (cache.size > 24) cache.delete(cache.keys().next().value!)
  return plan
}

/**
 * План по рецепту; null — рецепта нет (старый город). Пока строится новый, отдаётся прежний план:
 * правка квартала не мигает пустым холстом.
 */
export function useServerPlan(recipe: CityPlanRecipe | null): { plan: ServerPlan | null; busy: boolean; error: string | null } {
  const key = recipe ? JSON.stringify(recipe) : null
  const [state, setState] = useState<{ key: string | null; plan: ServerPlan | null; busy: boolean; error: string | null }>(() => ({
    key,
    plan: key ? (cache.get(key) ?? null) : null,
    busy: false,
    error: null,
  }))
  useEffect(() => {
    if (!key) return
    const hit = cache.get(key)
    if (hit) {
      setState({ key, plan: hit, busy: false, error: null })
      return
    }
    const ac = new AbortController()
    setState((s) => ({ ...s, busy: true, error: null }))
    // пауза на ввод: ползунок плотности не шлёт десяток запросов
    const t = setTimeout(() => {
      fetchPlan(JSON.parse(key) as CityPlanRecipe, ac.signal)
        .then((plan) => !ac.signal.aborted && setState({ key, plan, busy: false, error: null }))
        .catch((e: unknown) => {
          if (ac.signal.aborted) return
          setState((s) => ({ ...s, busy: false, error: e instanceof Error ? e.message : 'План не построился' }))
        })
    }, 250)
    return () => {
      clearTimeout(t)
      ac.abort()
    }
  }, [key])
  return { plan: state.plan, busy: state.busy, error: state.error }
}

/** Вода города: «по карте мира» (берег auto, река не задана) — как у метки на карте; заданное мастером — как есть */
export function waterOf(d: CityData, mapCoast: CoastSide | null, mapRiver: number | null): CityData {
  const coast = d.coast === 'auto' ? (mapCoast ?? 'none') : d.coast
  const river = d.river ?? mapRiver != null
  return coast === d.coast && river === d.river ? d : { ...d, coast, river }
}
