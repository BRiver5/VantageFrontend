/**
 * Выделение в редакторе сцены: виды выбранного (для фильтра в полосе действий), «выбрать всё»,
 * массовые правки — копия, этаж, скрыть от игроков.
 */
import type { BattleMap } from '../maps/types'
import type { ScenePath, SceneWall } from '../scene/types'
import { uid } from './batch'
import { duplicateNear } from './edit'
import { kindOf } from './placeables'
import { sceneOf, splineKindOf, withScene } from './sceneOps'

export type SelKind = 'objects' | 'walls' | 'paths' | 'lights' | 'tokens' | 'items' | 'zones'

export const SEL_KINDS: { id: SelKind; label: string }[] = [
  { id: 'objects', label: 'Объекты' },
  { id: 'walls', label: 'Стены' },
  { id: 'paths', label: 'Пути' },
  { id: 'lights', label: 'Свет' },
  { id: 'tokens', label: 'Жетоны' },
  { id: 'items', label: 'Находки' },
  { id: 'zones', label: 'Зоны' },
]

/** вид по id: стена-сплайн и игровая стена — «Стены», путь — «Пути» */
export function selKindOf(m: BattleMap, id: string): SelKind | null {
  const sp = splineKindOf(m.scene, id)
  if (sp) return sp === 'wall' ? 'walls' : 'paths'
  return kindOf(m, id)
}

/** сколько выбрано каждого вида, только непустые, в порядке SEL_KINDS */
export function countKinds(m: BattleMap, ids: readonly string[]): { id: SelKind; label: string; n: number }[] {
  const n = new Map<SelKind, number>()
  for (const id of ids) {
    const k = selKindOf(m, id)
    if (k) n.set(k, (n.get(k) ?? 0) + 1)
  }
  return SEL_KINDS.filter((k) => n.has(k.id)).map((k) => ({ ...k, n: n.get(k.id)! }))
}

/** оставить в выборе только один вид */
export const onlyKind = (m: BattleMap, ids: readonly string[], kind: SelKind) => ids.filter((id) => selKindOf(m, id) === kind)

/** всё, что можно выбрать на виде карты (уже отфильтрованном по этажу): без закреплённого и без стен, собранных из сплайнов */
export function allIds(view: BattleMap): string[] {
  const free = <T extends { id: string; locked?: boolean }>(xs: T[]) => xs.filter((x) => !x.locked).map((x) => x.id)
  const s = view.scene
  return [
    ...free(view.objects),
    ...free(view.walls.filter((w) => !w.source_id)),
    ...(s ? [...s.walls_art, ...s.paths].map((x) => x.id) : []),
    ...free(view.lights),
    ...free(view.tokens),
    ...free(view.items.filter((i) => !i.carried_by)),
    ...free(view.zones),
  ]
}

/** копии выбранного со сдвигом: объекты, свет, жетоны врагов и сплайны; возвращает карту и id копий */
export function duplicateMany(m: BattleMap, ids: readonly string[], shift: number): { map: BattleMap; ids: string[] } {
  let out = m
  const made: string[] = []
  // группы копий — новые, чтобы копия не слиплась с оригиналом
  const groups = new Map<string, string>()
  for (const id of ids) {
    const kind = splineKindOf(m.scene, id)
    if (kind) {
      const s = sceneOf(m)
      const x = (kind === 'path' ? s.paths : s.walls_art).find((y) => y.id === id)
      if (!x) continue
      const copy = { ...structuredClone(x), id: uid(kind === 'path' ? 'sp' : 'sw'), points: x.points.map((q) => ({ ...q, x: q.x + shift, y: q.y + shift })) }
      out = withScene(out, (sc) => (kind === 'path' ? { ...sc, paths: [...sc.paths, copy as ScenePath] } : { ...sc, walls_art: [...sc.walls_art, copy as SceneWall] }))
      made.push(copy.id)
      continue
    }
    const before = new Set([...out.objects, ...out.lights, ...out.tokens].map((x) => x.id))
    out = duplicateNear(out, id)
    const fresh = [...out.objects, ...out.lights, ...out.tokens].find((x) => !before.has(x.id))
    if (!fresh) continue
    made.push(fresh.id)
    const src = m.objects.find((o) => o.id === id)
    if (src?.group) {
      if (!groups.has(src.group)) groups.set(src.group, uid('g'))
      out = { ...out, objects: out.objects.map((o) => (o.id === fresh.id ? { ...o, group: groups.get(src.group!)! } : o)) }
    }
  }
  return { map: out, ids: made }
}

/** перенести выбранное на этаж (null — на все этажи) */
export function setLevelMany(m: BattleMap, ids: readonly string[], level: string | null): BattleMap {
  const has = new Set(ids)
  const lv = <T extends { id: string; level_id?: string | null }>(xs: T[]) => (xs.some((x) => has.has(x.id)) ? xs.map((x) => (has.has(x.id) ? { ...x, level_id: level } : x)) : xs)
  const out: BattleMap = { ...m, walls: lv(m.walls), objects: lv(m.objects), lights: lv(m.lights), items: lv(m.items), zones: lv(m.zones) }
  return m.scene ? withScene(out, (s) => ({ ...s, paths: lv(s.paths), walls_art: lv(s.walls_art) })) : out
}

/** скрыть от игроков или показать: объекты, жетоны, находки */
export function setHiddenMany(m: BattleMap, ids: readonly string[], hidden: boolean): BattleMap {
  const has = new Set(ids)
  const hd = <T extends { id: string; hidden?: boolean }>(xs: T[]) => (xs.some((x) => has.has(x.id)) ? xs.map((x) => (has.has(x.id) ? { ...x, hidden } : x)) : xs)
  return { ...m, objects: hd(m.objects), tokens: hd(m.tokens), items: hd(m.items) }
}

/** можно ли что-то из выбранного спрятать от игроков */
export const canHide = (m: BattleMap, ids: readonly string[]) => ids.some((id) => m.objects.some((o) => o.id === id) || m.tokens.some((t) => t.id === id) || m.items.some((i) => i.id === id))

/** все ли из прячущихся уже скрыты */
export const allHidden = (m: BattleMap, ids: readonly string[]) => {
  const xs = [...m.objects, ...m.tokens, ...m.items].filter((x) => ids.includes(x.id))
  return xs.length > 0 && xs.every((x) => !!x.hidden)
}
