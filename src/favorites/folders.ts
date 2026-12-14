/**
 * Подборки как папки: дерево по parent_id, порядок среди соседей по position. Чистые функции —
 * для дерева слева, хлебных крошек и перетаскивания.
 */
import type { FavoriteCollection } from '../api/userContent'

export const parentOf = (c: FavoriteCollection) => c.parent_id ?? null

/** Соседи в папке parent (null — корень) по порядку; папка с потерянным родителем — в корне */
export function childrenOf(cols: FavoriteCollection[], parent: string | null): FavoriteCollection[] {
  const ids = new Set(cols.map((c) => c.id))
  return cols
    .filter((c) => {
      const p = parentOf(c)
      return parent === null ? p === null || !ids.has(p) : p === parent
    })
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || a.created_at.localeCompare(b.created_at))
}

/** Путь от корня до папки включительно */
export function pathTo(cols: FavoriteCollection[], id: string): FavoriteCollection[] {
  const byId = new Map(cols.map((c) => [c.id, c]))
  const path: FavoriteCollection[] = []
  let cur = byId.get(id)
  while (cur && !path.includes(cur)) {
    path.unshift(cur)
    const p = parentOf(cur)
    cur = p ? byId.get(p) : undefined
  }
  return path
}

/** Лежит ли папка inner внутри outer (или это она сама) */
export function isInside(cols: FavoriteCollection[], inner: string, outer: string): boolean {
  return pathTo(cols, inner).some((c) => c.id === outer)
}

/** Сколько всего папок внутри (на всех уровнях) */
export function countDescendants(cols: FavoriteCollection[], id: string): number {
  return childrenOf(cols, id).reduce((n, c) => n + 1 + countDescendants(cols, c.id), 0)
}

export type Place = 'before' | 'after' | 'in'

export interface Move {
  parent: string | null
  position: number
  /** у соседей были одинаковые места (старые папки): им тоже нужны новые */
  renumber: { id: string; position: number }[]
}

/**
 * Куда встанет папка id, если её бросить на target (null — в корень, в конец) в место place.
 * null — так нельзя: в саму себя или в свою вложенную.
 */
export function planMove(cols: FavoriteCollection[], id: string, target: string | null, place: Place): Move | null {
  const tgt = target ? cols.find((c) => c.id === target) : null
  if (target && !tgt) return null
  const parent = !tgt ? null : place === 'in' ? tgt.id : parentOf(tgt)
  if (parent && isInside(cols, parent, id)) return null
  let siblings = childrenOf(cols, parent).filter((c) => c.id !== id)
  const renumber: Move['renumber'] = []
  const pos = siblings.map((c) => c.position ?? 0)
  if (new Set(pos).size !== pos.length) {
    siblings = siblings.map((c, i) => ({ ...c, position: i + 1 }))
    renumber.push(...siblings.map((c) => ({ id: c.id, position: c.position as number })))
  }
  const at = (i: number) => siblings[i].position as number
  if (!tgt || place === 'in') return { parent, position: siblings.length ? at(siblings.length - 1) + 1 : 1, renumber }
  const i = siblings.findIndex((c) => c.id === tgt.id)
  if (i < 0) return null
  const position = place === 'before' ? (i > 0 ? (at(i - 1) + at(i)) / 2 : at(i) - 1) : i < siblings.length - 1 ? (at(i) + at(i + 1)) / 2 : at(i) + 1
  return { parent, position, renumber }
}
