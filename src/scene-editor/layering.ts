/**
 * Слои объектов сцены: поставленный поверх другого объекта встаёт выше тех, с кем пересекается;
 * «наверх»/«назад» — над/под всеми пересекающимися. Рисуются по z, при равном — по y.
 */
import type { BattleMap, MapObject } from '../maps/types'
import { lightFor } from '../maps/objectLight'

/** пересечение считаем по ужатой (0.7) рамке: прозрачные поля спрайтов и касания не в счёт */
const CORE = 0.7

function box(o: MapObject) {
  const k = (o.scale ?? 1) * CORE
  const a = ((o.rotation ?? 0) * Math.PI) / 180
  const c = Math.abs(Math.cos(a))
  const s = Math.abs(Math.sin(a))
  const hw = ((o.w * c + o.h * s) * k) / 2
  const hh = ((o.w * s + o.h * c) * k) / 2
  return { x0: o.x - hw, x1: o.x + hw, y0: o.y - hh, y1: o.y + hh }
}

const sameLevel = (a: MapObject, b: MapObject) => a.level_id == null || b.level_id == null || a.level_id === b.level_id

export function overlaps(a: MapObject, b: MapObject): boolean {
  if (a.id === b.id || !sameLevel(a, b)) return false
  const p = box(a)
  const q = box(b)
  return p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1
}

export const overlapping = (objects: MapObject[], o: MapObject) => objects.filter((x) => overlaps(o, x))

/** z, чтобы встать над всеми пересекающимися (или остаться, если уже выше) */
export function zAbove(objects: MapObject[], o: MapObject): number {
  const under = overlapping(objects, o)
  return under.length ? Math.max(o.z, Math.max(...under.map((x) => x.z)) + 1) : o.z
}

/** «наверх»: над всеми, кто пересекается; никого — на слой выше */
export function bringUp(m: BattleMap, id: string): BattleMap {
  const o = m.objects.find((x) => x.id === id)
  if (!o) return m
  const near = overlapping(m.objects, o)
  const z = near.length ? Math.max(...near.map((x) => x.z)) + 1 : o.z + 1
  return z === o.z ? m : { ...m, objects: m.objects.map((x) => (x.id === id ? { ...x, z } : x)) }
}

/** «назад»: под всеми, кто пересекается; никого — на слой ниже */
export function sendDown(m: BattleMap, id: string): BattleMap {
  const o = m.objects.find((x) => x.id === id)
  if (!o) return m
  const near = overlapping(m.objects, o)
  const z = near.length ? Math.min(...near.map((x) => x.z)) - 1 : o.z - 1
  return z === o.z ? m : { ...m, objects: m.objects.map((x) => (x.id === id ? { ...x, z } : x)) }
}

/**
 * После правки — новым объектам (которых не было в prev): свет по названию (факел, лампа) и слой
 * над старыми объектами, с которыми пересекаются. Порядок внутри пачки (вставка группы) не трогаем.
 */
export function settleNewObjects(prev: BattleMap, next: BattleMap): BattleMap {
  if (prev === next || prev.objects === next.objects) return next
  const had = new Set(prev.objects.map((o) => o.id))
  if (next.objects.every((o) => had.has(o.id))) return next
  const old = next.objects.filter((o) => had.has(o.id))
  let changed = false
  const objects = next.objects.map((o) => {
    if (had.has(o.id)) return o
    let out = o
    if (o.light === undefined) {
      const light = lightFor(o)
      if (light) out = { ...out, light }
    }
    const z = zAbove(old, out)
    if (z !== out.z) out = { ...out, z }
    if (out !== o) changed = true
    return out
  })
  return changed ? { ...next, objects } : next
}
