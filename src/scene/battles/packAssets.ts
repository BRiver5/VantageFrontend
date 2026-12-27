/**
 * Ассеты библиотеки по пути внутри пака: «D:bed_1a» — textures/objects/bed_1a пака Dungeondraft,
 * «I:walls/bricks1e» — стена пака Interior. id ассетов на разных серверах разные, поэтому карта,
 * собранная кодом, хранит пути, а id узнаёт при загрузке. Паки видны только вошедшим.
 */
import { request } from '../../api'
import type { Asset } from '../../maps/assets'

const PACKS: Record<string, RegExp> = {
  D: /^CH - Dungeondraft\b/,
  I: /^CH - Interior\b/,
  B: /^CH - Buildings\b/,
  M: /^CH - Modular\b/,
  // зима: снег и деревья в снегу
  S: /^CH - Seasons\b/,
  // трава и тропы комнатой своего этажа, когда ground занят скалой подвала
  N: /^CH - BIOMES Summer New\b/,
  // лёд, снег и валуны зимнего биома
  W: /^CH - BIOMES Winter New\b/,
  // льдины
  E: /^CH - Elements\b/,
  // кости, в том числе великаньи
  K: /^CH - Death\b/,
  // лодки и кирки
  A: /^CH - Above&Below\b/,
  // киты и прочее море
  O: /^CH - Sea$/,
}
const AT_ONCE = 8

export type PackAssets = Map<string, Asset>
type Found = Asset & { data?: { source?: string } }

const stemOf = (path: string) =>
  path
    .split('/')
    .pop()!
    .replace(/\.[a-z]+$/i, '')

/** найденные ассеты по ссылкам; чего нет в библиотеке — в missing */
export async function loadPackAssets(refs: readonly string[]): Promise<{ assets: PackAssets; missing: string[] }> {
  const packs = (await request<{ items: { id: string; title: string }[] }>('/asset-packs', { auth: 'optional' }))?.items ?? []
  const idOf = new Map(Object.entries(PACKS).map(([k, re]) => [k, packs.find((p) => re.test(p.title))?.id]))
  const assets: PackAssets = new Map()
  const queue = [...new Set(refs)]
  const missing: string[] = []
  const work = async () => {
    for (let ref = queue.pop(); ref; ref = queue.pop()) {
      const [key, path] = ref.split(':')
      const pack = idOf.get(key)
      const full = `textures/${path.includes('/') ? path : `objects/${path}`}`
      const q = encodeURIComponent(stemOf(path).replace(/_/g, ' '))
      const r = pack ? await request<{ items: Found[] }>(`/assets?pack=${pack}&q=${q}&limit=200`, { auth: 'optional' }).catch(() => null) : null
      const hit = r?.items.find((a) => a.data?.source?.replace(/\.[a-z]+$/i, '') === full)
      if (hit) assets.set(ref, hit)
      else missing.push(ref)
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work))
  return { assets, missing }
}
