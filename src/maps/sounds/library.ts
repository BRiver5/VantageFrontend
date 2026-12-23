/**
 * Звуки библиотеки по русскому названию — для звуков, которые карта включает сама (mapScape.ts).
 * Список грузится один раз на вкладку, и только когда на карте есть чему звучать.
 */
import { assetTitle, searchAssets } from '../assets'
import { listMusicPacks } from '../../rooms/roomsApi'
import { presetOf } from '../../rooms/sound/presets'

let urls: Map<string, string> | null = null
let loading: Promise<void> | null = null
let retryAt = 0

function load() {
  if (urls || loading || Date.now() < retryAt) return
  loading = Promise.all([searchAssets({ kind: 'ambience', limit: 200 }), searchAssets({ kind: 'sfx', limit: 200 })])
    .then(([amb, sfx]) => {
      const m = new Map<string, string>()
      for (const a of [...amb.items, ...sfx.items]) if (!m.has(assetTitle(a))) m.set(assetTitle(a), a.urls.original)
      urls = m
    })
    .catch(() => void (retryAt = Date.now() + 30_000))
    .finally(() => (loading = null))
}

/** адрес звука; null — ещё не загружено или такого нет */
export function soundUrl(title: string): string | null {
  if (!urls) load()
  return urls?.get(title) ?? null
}

let tavern: Promise<string | null> | null = null

/** пакет музыки таверны */
export function tavernPack(): Promise<string | null> {
  tavern ??= listMusicPacks().then(
    (r) => r.items.find((p) => p.slug === 'fe_t_tavern' || presetOf(p).title === 'Таверна')?.id ?? null,
    () => {
      tavern = null
      return null
    },
  )
  return tavern
}
