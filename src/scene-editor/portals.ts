/**
 * Двери и окна из библиотеки: порталы паков Dungeondraft (категории «Двери и окна / …»).
 * Видны только вошедшим; пусто — дверь рисуется сама (scene/openingArt.ts).
 */
import { searchAssets, type Asset } from '../maps/assets'

export const PORTAL_TABS = {
  door: [
    ['Двери', 'Двери и окна / Двери'],
    ['Арки', 'Двери и окна / Арки'],
    ['Порталы', 'Двери и окна / Порталы'],
  ],
  window: [['Окна', 'Двери и окна / Окна']],
} as const

const cache = new Map<string, Promise<Asset[]>>()

/** порталы категории (и поиска q); кэш на сессию */
export function portalAssets(category: string, q = ''): Promise<Asset[]> {
  const k = `${category}|${q}`
  let p = cache.get(k)
  if (!p) {
    p = searchAssets({ kind: 'decor', category, q: q || undefined, limit: 96 }).then(
      (r) => r.items,
      () => (cache.delete(k), []),
    )
    cache.set(k, p)
  }
  return p
}

/** ассет по умолчанию для новой двери/окна: первый подходящий (дверь — лучше деревянная) */
export async function defaultPortal(kind: 'door' | 'window'): Promise<string | null> {
  const list = await portalAssets(PORTAL_TABS[kind][0][1])
  if (!list.length) return null
  const text = (a: Asset) => `${a.title.ru ?? ''} ${a.title.en ?? ''} ${a.tags.join(' ')}`.toLowerCase()
  const pick =
    kind === 'door' ? list.find((a) => /дерев|wood/.test(text(a)) && !/двойн|double/.test(text(a))) : list.find((a) => !/break|слом|разбит/.test(text(a)))
  return (pick ?? list[0]).id
}
