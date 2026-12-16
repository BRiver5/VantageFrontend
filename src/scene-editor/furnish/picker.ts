/**
 * Выбор ассетов для комнаты: один пак на всю мебель и одна порода дерева (гарнитур), утварь —
 * из любых паков. Детерминированно от rnd.
 */
import type { Role, KitItem, Kit } from './roles'

/** дерево одной породы на всю комнату — мебель выглядит гарнитуром */
export const WOODS = ['oak', 'pine', 'stained', 'cherry', 'walnut', 'ebony', 'mahogany']

/** мебель берём из одного пака; утварь и украшения — из любых (разнообразие важнее) */
export const FURNITURE: Role[] = [
  'bar',
  'barCorner',
  'shelf',
  'cabinet',
  'stool',
  'chair',
  'armchair',
  'bench',
  'table',
  'tableRound',
  'barrel',
  'crate',
  'chest',
]

export class Picker {
  private kit: Kit
  private rnd: () => number
  private wood: string | null
  private style: string | null
  constructor(kit: Kit, rnd: () => number, wood: string | null, style: string | null = null) {
    this.kit = kit
    this.rnd = rnd
    this.wood = wood
    this.style = style
  }
  has(r: Role) {
    return !!this.kit[r]?.length
  }
  /** ассет роли: мебель — того же пака и породы; filter — дополнительный отбор (не нашлось — без него) */
  pick(r: Role, filter?: (it: KitItem) => boolean): KitItem | null {
    let list = this.kit[r] ?? []
    if (!list.length) return null
    if (filter) {
      const f = list.filter(filter)
      if (f.length) list = f
    }
    if (FURNITURE.includes(r)) {
      if (this.style) {
        const st = list.filter((it) => it.style === this.style)
        if (st.length) list = st
      }
      if (this.wood) {
        const w = list.filter((it) => it.title.includes(this.wood!))
        if (w.length) list = w
      }
    }
    return list[Math.floor(this.rnd() * list.length)]
  }
  /** одна из ролей, у которой есть ассеты (веса — сколько раз роль в списке) */
  any(roles: Role[]): Role | null {
    const have = roles.filter((r) => this.has(r))
    return have.length ? have[Math.floor(this.rnd() * have.length)] : null
  }
}

/** пак, в котором есть больше всего мебели для шаблона (ничья — случайный из лучших) */
export function chooseStyle(kit: Kit, rnd: () => number): string | null {
  const styles = new Map<string, Set<Role>>()
  for (const r of FURNITURE)
    for (const it of kit[r] ?? []) {
      if (!it.style) continue
      const set = styles.get(it.style) ?? new Set<Role>()
      set.add(r === 'tableRound' ? 'table' : r)
      styles.set(it.style, set)
    }
  if (!styles.size) return null
  const top = Math.max(...[...styles.values()].map((x) => x.size))
  const best = [...styles.entries()].filter(([, x]) => x.size === top).map(([k]) => k)
  return best[Math.floor(rnd() * best.length)]
}

/** порода, которой в наборе больше всего вариантов у столов и стульев (ничья — случайная из лучших) */
export function chooseWood(kit: Kit, rnd: () => number, style: string | null = null): string | null {
  const of = (r: Role) => (kit[r] ?? []).filter((it) => !style || it.style === style)
  const score = WOODS.map((w) => {
    const n = (r: Role) => of(r).filter((it) => it.title.includes(w)).length
    return { w, s: Math.min(n('table') + n('tableRound'), 3) + Math.min(n('chair'), 3) + Math.min(n('bar'), 1) * 2 }
  }).filter((x) => x.s > 0)
  if (!score.length) return null
  const top = Math.max(...score.map((x) => x.s))
  const best = score.filter((x) => x.s >= top - 1)
  return best[Math.floor(rnd() * best.length)].w
}

// ---------------------------------------------------------------- таверна
