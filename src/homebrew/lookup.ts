/**
 * Главы книги или страницы мира как «страницы» базы знаний для [[ссылок]] и ![[встраиваний]].
 */
import type { PageLookup } from '../rooms/kb/Markdown'

export const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Главы или страницы как «страницы» базы знаний: [[ссылки]] и ![[встраивания]] между ними */
export function lookupOf(parts: { id: string; title: string; body: string }[]): PageLookup {
  return {
    has: (t) => parts.some((p) => same(p.title, t)),
    body: (t) => parts.find((p) => same(p.title, t))?.body ?? null,
    titles: parts.map((p) => p.title),
    byId: (id) => {
      const p = parts.find((x) => x.id === id)
      return p ? { title: p.title, body: p.body } : null
    },
  }
}
