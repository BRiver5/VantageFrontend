/**
 * Куда ведёт ссылка [[Статья вики]] в текстах атласа: на метку карты, в раздел
 * лора, на год или эпоху хронологии — а если у нас такого нет, на нашу страницу
 * статьи (AtlasReader): сервер берёт её из вики мира (FR Wiki, Critical Role Wiki,
 * Mistipedia…) и кэширует. Внешняя ссылка ('wiki') — только подпись источника.
 */
import { FR_WIKI, type AtlasEra, type AtlasMarker, type AtlasWiki, type LoreSection } from '../api/atlas'

export type LinkTarget =
  | { kind: 'place'; id: string }
  | { kind: 'lore'; id: string }
  | { kind: 'year'; year: number }
  | { kind: 'era'; index: number }
  | { kind: 'page'; title: string }
  | { kind: 'wiki'; url: string }

export const wikiUrl = (title: string, wiki: AtlasWiki = FR_WIKI) =>
  wiki.base + encodeURIComponent(title.replace(/ /g, '_')).replace(/%2F/g, '/').replace(/%3A/g, ':')

const norm = (s: string) => s.trim().replace(/_/g, ' ').replace(/\s+/g, ' ').toLowerCase()

// «1358 DR» (Фаэрун), «351 BC» (Равенлофт, Барованский календарь), «994 YK» (Эберрон, календарь Галифара),
// «127 YFHR» / «503 BFHR» (Планы Бытия, годы фактола Хашкара; BFHR — до его правления, год отрицательный)
const YEAR = /^([−-]?\d+)\s*(DR|BC|YK|YFHR|BFHR)$/i

export interface LinkResolver {
  resolve: (title: string) => LinkTarget
  /** есть ли статья в самом атласе (метка, лор, год, эпоха); остальные открываются страницей статьи вики */
  internal: (title: string) => boolean
  /** вики мира — источник статей */
  wiki: AtlasWiki
}

export function makeResolver(
  markers: AtlasMarker[],
  lore: LoreSection[],
  eras: AtlasEra[],
  years: Set<number>,
  wiki: AtlasWiki = FR_WIKI,
): LinkResolver {
  const places = new Map<string, string>()
  for (const m of markers) {
    if (m.wiki) places.set(norm(m.wiki), m.id)
    if (!places.has(norm(m.name))) places.set(norm(m.name), m.id)
  }
  const sections = new Map(lore.map((s) => [norm(s.title), s.id]))
  const ages = new Map(eras.map((e) => [norm(e.title), e.index]))

  const resolve = (raw: string): LinkTarget => {
    const title = norm(raw.split('#')[0])
    const y = YEAR.exec(title)
    if (y) {
      const year = Number(y[1].replace('−', '-')) * (y[2].toLowerCase() === 'bfhr' ? -1 : 1)
      if (years.has(year)) return { kind: 'year', year }
    }
    const place = places.get(title)
    if (place) return { kind: 'place', id: place }
    const sec = sections.get(title)
    if (sec) return { kind: 'lore', id: sec }
    const era = ages.get(title)
    if (era != null) return { kind: 'era', index: era }
    return { kind: 'page', title: raw.split('#')[0].trim() }
  }
  return { resolve, internal: (t) => resolve(t).kind !== 'page', wiki }
}

export function linkHint(target: LinkTarget, title: string, wiki: AtlasWiki = FR_WIKI): string {
  switch (target.kind) {
    case 'place':
      return `${title} — показать на карте`
    case 'lore':
      return `${title} — открыть в лоре`
    case 'year':
    case 'era':
      return `${title} — в хронологии`
    case 'page':
      return `${title} — открыть статью (${wiki.name})`
    case 'wiki':
      return `${title} — на сайте ${wiki.name}`
  }
}
