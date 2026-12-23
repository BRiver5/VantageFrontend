/**
 * Карта города: правки мастера поверх плана. Вид, застройку и деревья квартала учитывает генератор, снос домов
 * и имена кварталов накладываются здесь, поэтому не ждут новый план. Когда план строится заново (другой размер,
 * река, вид квартала), номера кварталов и домов сдвигаются: правки и места переезжают на ближайшие по месту.
 */
import type { CityEdit, CityPlace } from '../../../api/worldCities'
import { centroid, inside, type CityPlan, type Pt, type Ward } from './cityGen'

export type EditOp = CityEdit['op']

/** Правки, от которых меняется сам план */
export const planEdits = (edits: CityEdit[]) => edits.filter((e) => e.op !== 'remove' && e.op !== 'name')

/** План с именами кварталов и снесёнными домами; генератор мог пометить их сам — его пометки не важны */
export function dressPlan<P extends CityPlan>(plan: P, edits: CityEdit[]): P {
  const removed = new Set(edits.filter((e) => e.op === 'remove').map((e) => e.target))
  const names = new Map(edits.filter((e) => e.op === 'name').map((e) => [e.target, e.value]))
  return {
    ...plan,
    wards: plan.wards.map((w) => {
      const name = names.get(w.id)
      const touched = w.buildings.some((b) => !!b.removed !== removed.has(b.id))
      if (!touched && (name ?? '') === (w.name ?? '')) return w
      return {
        ...w,
        name: name || undefined,
        buildings: touched ? w.buildings.map((b) => (!!b.removed === removed.has(b.id) ? b : { ...b, removed: removed.has(b.id) || undefined })) : w.buildings,
      }
    }),
  }
}

/** Поставить (value — строка) или снять (null) правку */
export function withEdit(edits: CityEdit[], target: string, op: EditOp, value: string | null): CityEdit[] {
  const rest = edits.filter((e) => !(e.target === target && e.op === op))
  return value === null ? rest : [...rest, { target, op, value }]
}

/** Снести дома или вернуть */
export function withHouses(edits: CityEdit[], ids: Iterable<string>, gone: boolean): CityEdit[] {
  const set = new Set(ids)
  const rest = edits.filter((e) => !(e.op === 'remove' && set.has(e.target)))
  return gone ? [...rest, ...[...set].map((target): CityEdit => ({ target, op: 'remove', value: '1' }))] : rest
}

const houseWard = (id: string) => id.slice(0, id.lastIndexOf('-'))

/** Квартал как придумал генератор: без правок его самого и его домов */
export const withoutWard = (edits: CityEdit[], ward: string) => edits.filter((e) => e.target !== ward && !(e.op === 'remove' && houseWard(e.target) === ward))

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1])
/** Точка плана в долях: планы бывают разного размера */
const unit = (plan: CityPlan, p: Pt): Pt => [p[0] / plan.size, p[1] / plan.size]

/** Дальше этой доли плана дом уже не «тот же» (около 24 м на плане в 2000 м) */
const HOUSE_NEAR = 0.012

/** Правки кварталов — на квартал, где теперь лежит центр прежнего; второй претендент на тот же квартал теряется */
export function remapWards(from: CityPlan, to: CityPlan, edits: CityEdit[]): { edits: CityEdit[]; lost: number } {
  const old = new Map(from.wards.map((w) => [w.id, w]))
  const found = new Map<string, Ward | null>()
  const taken = new Set<string>()
  const out: CityEdit[] = []
  let lost = 0
  for (const e of edits) {
    if (e.op === 'remove') {
      out.push(e)
      continue
    }
    if (!found.has(e.target)) {
      const w = old.get(e.target)
      let hit: Ward | null = null
      if (w) {
        const u = unit(from, w.center)
        const p: Pt = [u[0] * to.size, u[1] * to.size]
        // план не сдвинулся — тот же номер на том же месте
        const same = to.wards.find((x) => x.id === w.id)
        hit = same && dist(same.center, p) < to.size * 0.002 ? same : (to.wards.find((x) => inside(p, x.poly)) ?? null)
        if (hit && (hit.kind === 'water' || taken.has(hit.id))) hit = null
        if (hit) taken.add(hit.id)
      }
      found.set(e.target, hit)
    }
    const hit = found.get(e.target)
    if (hit) out.push({ ...e, target: hit.id })
    else lost++
  }
  return { edits: out, lost }
}

/** Снос и места — на ближайший дом. Место без дома остаётся точкой там же, где стояло */
export function remapHouses(from: CityPlan, to: CityPlan, edits: CityEdit[], places: CityPlace[]): { edits: CityEdit[]; places: CityPlace[]; lost: number } {
  const index = (plan: CityPlan) => plan.wards.flatMap((w) => w.buildings.map((b) => ({ id: b.id, at: unit(plan, centroid(b.poly)) })))
  const old = new Map(index(from).map((h) => [h.id, h.at]))
  const fresh = index(to)
  // сетка по HOUSE_NEAR: столица — тысячи домов
  const cell = (p: Pt) => `${Math.floor(p[0] / HOUSE_NEAR)}:${Math.floor(p[1] / HOUSE_NEAR)}`
  const grid = new Map<string, typeof fresh>()
  for (const h of fresh) {
    const k = cell(h.at)
    const l = grid.get(k)
    if (l) l.push(h)
    else grid.set(k, [h])
  }
  const near = (p: Pt, taken: Set<string>) => {
    let best: string | null = null
    let bd = HOUSE_NEAR
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const h of grid.get(cell([p[0] + dx * HOUSE_NEAR, p[1] + dy * HOUSE_NEAR])) ?? []) {
          const d = dist(h.at, p)
          if (d < bd && !taken.has(h.id)) {
            bd = d
            best = h.id
          }
        }
    return best
  }
  let lost = 0
  const homes = new Set<string>()
  const nextPlaces = places.map((p): CityPlace => {
    if (!p.building) return p
    const at = old.get(p.building)
    if (!at) return p
    const b = near(at, homes)
    if (!b) return { ...p, building: null, x: at[0], y: at[1] }
    homes.add(b)
    return b === p.building ? p : { ...p, building: b }
  })
  // дом под местом сносить нельзя: место важнее
  const gone = new Set(homes)
  const nextEdits: CityEdit[] = []
  for (const e of edits) {
    if (e.op !== 'remove') {
      nextEdits.push(e)
      continue
    }
    const at = old.get(e.target)
    const b = at && near(at, gone)
    if (b) {
      gone.add(b)
      nextEdits.push({ ...e, target: b })
    } else lost++
  }
  return { edits: nextEdits, places: nextPlaces, lost }
}
