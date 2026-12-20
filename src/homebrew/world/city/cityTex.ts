/**
 * Текстуры плана города из ассетов боевых карт: земля, трава, грунт, брусчатка и камень — из биома места
 * (лето, зима, пустыня), черепица крыш — из паков по культуре города, деревья и кусты — из биома.
 * Паки видны вошедшим (members); что не нашлось, рисуется цветом.
 */
import { textureUrl } from '../../../api/devMedia'
import { searchAssets, type Asset } from '../../../maps/assets'
import { biomeKeyOf, defaultBiome, defaultDirt, listBiomes, loadBiome, type BiomeInfo, type BiomeSet } from '../../../scene/biome'
import type { CityLand } from './profile'

export type Img = HTMLImageElement | HTMLCanvasElement

export interface CityTex {
  grass: Img | null
  /** тёмная пара травы: сады, пустоши, дворы */
  grass2: Img | null
  dirt: Img | null
  /** утоптанная земля: улицы, слободы */
  dirty: Img | null
  stone: Img | null
  /** мостовая в стенах */
  pebbles: Img | null
  water: Img | null
  /** крыши: имя файла → картинка; порядок — предпочтение культуры */
  roofs: Img[]
  /** большие здания (храм, цитадель) */
  roofBig: Img | null
  /** доски: причалы, мосты, ворота */
  wood: Img | null
  woodDark: Img | null
  trees: Img[]
  bushes: Img[]
}

const imgs = new Map<string, Promise<HTMLImageElement | null>>()
function image(url: string): Promise<HTMLImageElement | null> {
  let p = imgs.get(url)
  if (!p) {
    p = new Promise((done) => {
      const im = new Image()
      im.decoding = 'async'
      // как на боевой карте: с CORS, иначе холст «испорчен»
      im.crossOrigin = 'anonymous'
      im.onload = () => done(im)
      im.onerror = () => (imgs.delete(url), done(null))
      im.src = textureUrl(url)
    })
    imgs.set(url, p)
  }
  return p
}

type Urls = { urls: { original: string; medium?: string | null } }
const load = (a: Urls | null | undefined) => {
  const u = a ? a.urls.medium || a.urls.original : null
  return u ? image(u) : Promise.resolve(null)
}

type WithData = Asset & { data?: { source?: string } | null }
const fileOf = (a: WithData) => biomeKeyOf(a.data?.source)?.split('/').pop() ?? null

const found = new Map<string, Promise<Map<string, WithData>>>()
/** Ассеты поиска q по имени файла в паке: «textures/paths/roof_tilesred.png» → «roof_tilesred» */
function byFile(kind: string, q: string): Promise<Map<string, WithData>> {
  const key = `${kind}:${q}`
  let p = found.get(key)
  if (!p) {
    p = searchAssets({ kind, q, limit: 200 })
      .then((r) => {
        const m = new Map<string, WithData>()
        for (const a of r.items as WithData[]) {
          const f = fileOf(a)
          if (f && !m.has(f)) m.set(f, a)
        }
        if (!m.size) found.delete(key)
        return m
      })
      .catch(() => (found.delete(key), new Map()))
    found.set(key, p)
  }
  return p
}

/** Крыши по культуре: имена файлов по порядку, первая найденная — основная */
const ROOFS: Record<string, string[]> = {
  '': ['roof_tilesred', 'roof_tilesred', 'roof_wooddark', 'roof_tilesred', 'roof_woodlight', 'roof_2a'],
  'settlements-nordic': ['roof_wooddark', 'roof_woodlight', 'roof_hay', 'roof_wood_1a'],
  'settlements-dwarf': ['roofstone', 'roofstone', 'roof_wooddark', 'roof_3e'],
  'settlements-orc': ['roof_hay', 'roof_wooddark', 'roof_hay_1a'],
  'settlements-steppe': ['roof_hay', 'roof_woodlight', 'roof_hay_1a'],
  'settlements-elf': ['roof_woodlight', 'roof_hay', 'roof_tilesblue', 'roof_1c'],
  'settlements-elf-markov': ['roof_woodlight', 'roof_hay', 'roof_tilesblue', 'roof_1c'],
  'settlements-far-east': ['roof_tilesblue', 'roof_wooddark', 'roof_japanese_1a'],
  'settlements-cathay': ['roof_tilesblue', 'roof_wooddark', 'roof_japanese_1a'],
  'settlements-mediterranean': ['roof_tilesred', 'roof_2a'],
  'settlements-antique': ['roof_tilesred', 'roofstone', 'roof_2a'],
  'settlements-eastern': ['roof_tilesred', 'roofstone', 'roof_2d'],
  'settlements-slavic': ['roof_woodlight', 'roof_wooddark', 'roof_wood_1a'],
  'settlements-celtic': ['roof_hay', 'roof_woodlight', 'roof_hay_1a'],
  'settlements-halfling': ['roof_hay', 'roof_tilesred', 'roof_hay_1a'],
}

/** Биом земли по месту города на карте мира: снег — зимний, пустыня — пустынный, иначе — лето */
export function biomeFor(items: BiomeInfo[], land: CityLand | null | undefined): BiomeInfo | null {
  const by = (re: RegExp) => items.find((b) => b.family.startsWith('biomes') && re.test(b.label)) ?? items.find((b) => re.test(b.label))
  if (land && land.snow > 0.35) return by(/winter snow/i) ?? by(/winter/i) ?? defaultBiome(items)
  if (land && land.snow > 0.12) return by(/winter alt/i) ?? by(/winter/i) ?? defaultBiome(items)
  if (land && land.desert > 0.3) return by(/^desert$/i) ?? by(/desert/i) ?? defaultBiome(items)
  return defaultBiome(items)
}

/** Деревья биома без сухих, пней и теней — по одному-два варианта каждого вида */
export function treeKeysOf(keys: string[]): string[] {
  const kinds = new Map<string, string[]>()
  for (const k of keys.filter((k) => /^objects\/[a-z_]*trees?_\d+[a-z]?$/.test(k) && !/dead|stump|shadow|log/.test(k)).sort()) {
    const kind = k.replace(/[a-z]$/, '')
    kinds.set(kind, [...(kinds.get(kind) ?? []), k])
  }
  return [...kinds.values()].flatMap((l) => l.filter((_, i) => i % 2 === 0)).slice(0, 24)
}

/** Ключ биома по имени файла (последняя часть): «ch_stone_base» → «terrain/ch_stone_base» */
const keyByName = (set: BiomeSet | null, name: string) => Object.keys(set?.assets ?? {}).find((k) => k.split('/').pop() === name) ?? null

const done = new Map<string, Promise<CityTex | null>>()

/** Текстуры для города этой культуры и места; паки не видны — null (рисуем цветом) */
export function loadCityTex(culture: string | null | undefined, land?: CityLand | null): Promise<CityTex | null> {
  const key = `${culture ?? ''}|${land ? [land.snow > 0.35, land.snow > 0.12, land.desert > 0.3].join() : ''}`
  let p = done.get(key)
  if (!p) {
    p = build(culture, land).then((t) => {
      if (!t) done.delete(key)
      return t
    })
    done.set(key, p)
  }
  return p
}

async function build(culture: string | null | undefined, land?: CityLand | null): Promise<CityTex | null> {
  const list = await listBiomes().catch(() => [] as BiomeInfo[])
  const info = biomeFor(list, land)
  const [biome, roofsFound, waterFound] = await Promise.all([
    info ? loadBiome(info.id).catch(() => null) : Promise.resolve(null),
    byFile('terrain', 'roof'),
    byFile('terrain', 'ocean'),
  ])
  const b = biome?.assets ?? {}
  // деревьев в биоме места нет (пустыня, голая зима) — летние
  let treeSet = biome
  if (!treeKeysOf(Object.keys(b)).length) {
    const def = defaultBiome(list)
    treeSet = def && def.id !== biome?.id ? await loadBiome(def.id).catch(() => null) : null
  }
  const ts = treeSet?.assets ?? {}
  const asset = (name: string) => {
    const k = keyByName(biome, name)
    return k ? b[k] : null
  }
  const ground = biome?.ground ?? keyByName(biome, 'ch_grass_base')
  const detail = ground?.includes('_base') ? ground.replace('_base', '_detail') : null
  const dirtKey = defaultDirt(biome)
  const roofNames = ROOFS[culture ?? ''] ?? ROOFS['']
  const roofAsset = (n: string) => roofsFound.get(n) ?? (asset(n) as WithData | null)
  const bushKeys = Object.keys(ts)
    .filter((k) => /^objects\/bush/.test(k) && !/shadow|dead/.test(k))
    .sort()
    .slice(0, 8)
  const [grass, grass2, dirt, dirty, stone, pebbles, water, roofs, roofBig, wood, woodDark, trees, bushes] = await Promise.all([
    load(ground ? b[ground] : null),
    load(detail ? b[detail] : null),
    load(dirtKey ? b[dirtKey] : null),
    load(asset('ch_dirty') ?? (dirtKey ? b[dirtKey] : null)),
    load(asset('ch_stone_base') ?? asset('stone_base')),
    load(asset('dirt_pebbles') ?? asset('ch_stone_base')),
    load(asset('ocean_tile') ?? waterFound.get('ocean_tile') ?? waterFound.values().next().value),
    Promise.all(roofNames.map((n) => load(roofAsset(n)))).then((l) => l.filter((x): x is HTMLImageElement => !!x)),
    load(roofAsset(culture === 'settlements-far-east' ? 'roof_tilesblue' : 'roofstone') ?? roofAsset('roof_3e')),
    load(roofAsset('roof_woodlight') ?? roofAsset('roof_wood_1a')),
    load(roofAsset('roof_wooddark') ?? roofAsset('roof_wood_1a')),
    Promise.all(treeKeysOf(Object.keys(ts)).map((k) => load(ts[k]))).then((l) => l.filter((x): x is HTMLImageElement => !!x)),
    Promise.all(bushKeys.map((k) => load(ts[k]))).then((l) => l.filter((x): x is HTMLImageElement => !!x)),
  ])
  if (!grass && !roofs.length) return null
  return { grass, grass2: grass2 ?? grass, dirt, dirty: dirty ?? dirt, stone, pebbles: pebbles ?? stone, water, roofs, roofBig: roofBig ?? roofs[0] ?? null, wood, woodDark: woodDark ?? wood, trees, bushes }
}
