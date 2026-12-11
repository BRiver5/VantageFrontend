/**
 * Набор ассетов для обстановки: роль → запросы к библиотеке (категория паков и/или текст),
 * отбор по названию и по размеру следа в клетках. Видны только вошедшим (паки Dungeondraft).
 *
 * Паков в библиотеке много и названия у них разные, поэтому: запрос листается по страницам
 * (а не первые 200), запросы роли объединяются (union) или берётся первый непустой, а главное
 * сито — размер: стол — это 0,7–3 клетки, кружка — до половины клетки. Пак (style) каждого ассета
 * сохраняется: раскладка старается брать вещи одного пака, чтобы рисовка не скакала.
 */
import { assetTitle, searchAssets, type Asset } from '../../maps/assets'
import type { Kit, KitItem, Role } from './layout'

type Query = { category?: string; q?: string }
export type RoleSpec = {
  queries: Query[]
  /** объединить находки всех запросов (украшения), иначе — первый непустой после отбора */
  union?: boolean
  keep?: RegExp
  drop?: RegExp
  /** больший бок следа, клетки */
  cells?: [number, number]
}

/** каменная мебель, японское, «раскрашиваемые» заготовки и прочее не для таверны */
const ODD =
  /basalt|brownstone|granite|limestone|marble|sandstone|jade|kotatsu|zaisu|tatami|throne|toilet|japanese|irori|blockscape|soul|spirit|gigantic|sake|bento|yakiniku|wok|koshiki|bamboo|shoji|andon|mahjong|sci.?fi|modern|future|electronic|neon|computer/
const RAW = new RegExp(ODD.source + '|colorable')
const and = (re: RegExp, extra: string) => new RegExp(re.source + '|' + extra)

const LIVING = 'Мебель / Сиденья'
const TABLES = 'Мебель / Столы'
const STORAGE = 'Мебель / Шкафы и полки'
const BOXES = 'Мебель / Бочки и ящики'
const FOOD = 'Кухня и еда'
const LIGHTS = 'Освещение'

export const TAVERN_ROLES: Partial<Record<Role, RoleSpec>> = {
  bar: { queries: [{ q: 'counter wood bar middle' }, { q: 'bar counter' }, { q: 'стойка' }], drop: and(ODD, 'corner|end'), cells: [0.6, 2.2] },
  barCorner: { queries: [{ q: 'counter wood bar corner exterior' }, { q: 'counter corner' }], drop: ODD, cells: [0.6, 2] },
  shelf: { queries: [{ category: STORAGE, q: 'shelf' }, { category: STORAGE, q: 'полк' }, { q: 'bookshelf' }], union: true, drop: RAW, cells: [0.6, 2.6] },
  cabinet: {
    queries: [
      { category: STORAGE, q: 'cabinet' },
      { category: STORAGE, q: 'dresser' },
      { category: STORAGE, q: 'cupboard' },
      { category: STORAGE, q: 'шкаф' },
    ],
    union: true,
    drop: RAW,
    cells: [0.5, 2.2],
  },
  stool: {
    queries: [
      { category: LIVING, q: 'stool' },
      { category: LIVING, q: 'табур' },
    ],
    union: true,
    drop: and(RAW, 'step|foot'),
    cells: [0.2, 0.75],
  },
  chair: {
    queries: [
      { category: LIVING, q: 'chair' },
      { category: LIVING, q: 'стул' },
    ],
    union: true,
    drop: and(RAW, 'arm|floor|throne|sofa|couch|wheel|office'),
    cells: [0.3, 0.95],
  },
  armchair: {
    queries: [
      { category: LIVING, q: 'armchair' },
      { category: LIVING, q: 'кресл' },
    ],
    union: true,
    drop: ODD,
    cells: [0.5, 1.3],
  },
  bench: {
    queries: [
      { category: LIVING, q: 'bench' },
      { category: LIVING, q: 'скамь' },
      { category: LIVING, q: 'лавк' },
    ],
    union: true,
    drop: and(RAW, 'pew|cushion|park|stone'),
    cells: [0.9, 3.2],
  },
  brokenChair: { queries: [{ q: 'broken furniture chair' }, { q: 'broken chair' }], union: true, cells: [0.3, 1] },
  table: {
    queries: [
      { category: TABLES, q: 'table' },
      { category: TABLES, q: 'стол' },
    ],
    union: true,
    drop: and(RAW, 'round|circle|desk|altar|billiard|drafting|counter|coffee|night|bedside|alchemy|operating|work|craft'),
    cells: [0.7, 3.2],
  },
  tableRound: {
    queries: [
      { category: TABLES, q: 'circle' },
      { category: TABLES, q: 'round' },
      { category: TABLES, q: 'кругл' },
    ],
    union: true,
    drop: and(RAW, 'quarter|hemi|half'),
    cells: [0.6, 1.7],
  },
  barrel: {
    queries: [
      { category: BOXES, q: 'barrel' },
      { category: BOXES, q: 'keg' },
      { category: BOXES, q: 'бочк' },
    ],
    union: true,
    drop: and(ODD, 'giant|gold|silver|broken|explosive|powder'),
    cells: [0.4, 1.3],
  },
  crate: {
    queries: [
      { category: BOXES, q: 'crate' },
      { category: BOXES, q: 'box' },
      { category: BOXES, q: 'ящик' },
    ],
    union: true,
    drop: and(RAW, 'gold|broken|small misc'),
    cells: [0.4, 1.4],
  },
  sack: { queries: [{ q: 'sack' }, { q: 'мешок' }, { q: 'grain bag' }], union: true, drop: RAW, cells: [0.3, 1.1] },
  chest: { queries: [{ q: 'chest' }, { q: 'сундук' }], union: true, drop: and(RAW, 'broken|open|treasure|gold|ornate|mimic'), cells: [0.5, 1.5] },
  basket: { queries: [{ q: 'basket' }, { q: 'корзин' }, { q: 'bucket' }, { q: 'ведро' }], union: true, drop: ODD, cells: [0.2, 0.9] },
  plant: { queries: [{ q: 'potted' }, { q: 'plant pot' }, { q: 'flower pot' }, { q: 'горшок' }], union: true, drop: ODD, cells: [0.3, 1.2] },
  rug: {
    queries: [
      { category: 'Мебель / Ковры', q: 'rug' },
      { category: 'Мебель / Ковры', q: 'carpet' },
      { category: 'Мебель / Ковры', q: 'ковёр' },
      { category: 'Мебель / Ковры', q: 'ковер' },
    ],
    union: true,
    drop: and(ODD, 'modular|tiger|yinyang|towel|target|bath|skin|bear'),
    cells: [1, 5],
  },
  food: {
    queries: [{ category: FOOD }],
    keep: /bread|mutton|roast|chicken|meat|ham|apple|peach|pear|cheese|fish|pie|platter|carrot|onion|potato|berries|eggs|grapes|sausage|хлеб|мясо|сыр|рыб|яблок|пирог/,
    drop: and(RAW, 'raw|dough|flour|uncooked|spilled|knife|crate|barrel|sack'),
    cells: [0.08, 0.9],
  },
  plate: { queries: [{ category: FOOD }], keep: /plate|dish|bowl|trencher|board|тарел|миск/, drop: and(RAW, 'porcelain|tea|stack'), cells: [0.08, 0.6] },
  drink: {
    queries: [{ category: FOOD }],
    keep: /mug|cup|pitcher|tankard|goblet|stein|jug|кружк|кубок|кувшин/,
    drop: and(RAW, 'tea|porcelain'),
    cells: [0.05, 0.45],
  },
  bottle: {
    queries: [
      { category: FOOD, q: 'bottle' },
      { category: FOOD, q: 'wine' },
      { category: FOOD, q: 'бутыл' },
    ],
    union: true,
    drop: RAW,
    cells: [0.05, 0.5],
  },
  candle: {
    queries: [
      { category: LIGHTS, q: 'candle' },
      { category: LIGHTS, q: 'свеч' },
    ],
    union: true,
    drop: /unlit|holder|candelabra|канделябр/,
    cells: [0.05, 0.5],
  },
  candelabra: {
    queries: [
      { category: LIGHTS, q: 'candelabra' },
      { category: LIGHTS, q: 'candle holder' },
      { category: LIGHTS, q: 'канделябр' },
    ],
    union: true,
    drop: /unlit/,
    cells: [0.15, 1],
  },
  fireplace: { queries: [{ q: 'fireplace' }, { q: 'камин' }, { q: 'hearth' }], union: true, drop: and(ODD, 'chimney|unlit'), cells: [0.8, 3.2] },
  stage: { queries: [{ q: 'stage' }, { q: 'сцена' }, { q: 'wooden platform' }, { q: 'помост' }], union: true, drop: /mast|ship|rock|stone/, cells: [2, 6] },
  instrument: {
    queries: [{ q: 'piano' }, { q: 'пианино' }, { q: 'рояль' }, { category: 'Музыка' }],
    union: true,
    drop: /koto|biwa|gong|bell|chime|soul/,
    cells: [0.3, 3],
  },
  banner: {
    queries: [{ q: 'banner' }, { q: 'flag' }, { q: 'знам' }, { q: 'флаг' }, { q: 'pennant' }, { q: 'tapestry' }, { q: 'гобелен' }],
    union: true,
    drop: /calligraphy|festival|stand|pole|ship|8ft|full long/,
    cells: [0.4, 3],
  },
  wallLight: {
    queries: [{ q: 'torch bracket' }, { q: 'sconce' }, { q: 'wall torch' }, { q: 'настенный факел' }, { q: 'wall lantern' }, { q: 'lantern wall' }],
    union: true,
    drop: /soul|shoji|unlit/,
    cells: [0.12, 1],
  },
  wallDecor: {
    queries: [
      { q: 'painting' },
      { q: 'картин' },
      { q: 'mirror' },
      { q: 'зеркал' },
      { q: 'shield' },
      { q: 'щит' },
      { q: 'trophy' },
      { q: 'antler' },
      { q: 'mounted' },
      { q: 'deer head' },
      { q: 'wall map' },
      { q: 'wreath' },
      { q: 'sign wall' },
      { q: 'hanging sign' },
    ],
    union: true,
    drop: and(ODD, 'standing|floor|broken|dust sheet|stand|road|street|festival'),
    cells: [0.3, 2.6],
  },
  weaponRack: { queries: [{ q: 'weapon rack' }, { q: 'стойка для оружия' }, { q: 'spear rack' }], union: true, drop: ODD, cells: [0.6, 2.5] },
  board: { queries: [{ q: 'bulletin board' }, { q: 'notice board' }, { q: 'доска объявлений' }, { q: 'quest board' }], union: true, cells: [0.4, 2.2] },
  game: {
    queries: [{ category: 'Досуг', q: 'cards' }, { category: 'Досуг', q: 'dice' }, { category: 'Досуг', q: 'chess' }, { q: 'игральн' }],
    union: true,
    drop: /giant|soul|mahjong|asian|piece/,
    cells: [0.05, 0.8],
  },
  debris: { queries: [{ q: 'broken pottery' }, { q: 'broken shards' }, { q: 'spilled' }, { q: 'черепк' }], union: true, drop: /blood|bone/, cells: [0.1, 0.8] },
}

const PAGE = 200
const MAX_PAGES = 4
const queryCache = new Map<string, Promise<Asset[]>>()
/** все страницы запроса (до 800), кэш на сессию */
function query(q: Query): Promise<Asset[]> {
  const k = `${q.category ?? ''}|${q.q ?? ''}`
  let p = queryCache.get(k)
  if (!p) {
    p = (async () => {
      const out: Asset[] = []
      for (let page = 0; page < MAX_PAGES; page++) {
        const r = await searchAssets({ kind: 'decor', category: q.category, q: q.q, limit: PAGE, offset: page * PAGE })
        out.push(...r.items)
        if (r.items.length < PAGE || out.length >= r.total) break
      }
      return out
    })().catch(() => {
      queryCache.delete(k)
      return []
    })
    queryCache.set(k, p)
  }
  return p
}

type AssetLike = Pick<Asset, 'title' | 'tags' | 'footprint'>
const text = (a: AssetLike) => `${a.title.en ?? ''} ${a.title.ru ?? ''} ${a.tags.join(' ')}`.toLowerCase()
const titleOf = (a: AssetLike) => `${a.title.en ?? ''} ${a.title.ru ?? ''}`.toLowerCase()

/** подходит ли ассет роли: слова названия и размер следа */
export function suits(spec: RoleSpec, a: AssetLike): boolean {
  if (spec.keep && !spec.keep.test(text(a))) return false
  if (spec.drop && spec.drop.test(titleOf(a))) return false
  if (spec.cells) {
    const big = Math.max(a.footprint?.w_cells ?? 1, a.footprint?.h_cells ?? 1)
    if (big < spec.cells[0] || big > spec.cells[1]) return false
  }
  return true
}

export type KitAssets = Map<string, Asset>

/** набор для шаблона: роль → ассеты (размер — по следу в клетках); assets — по id, чтобы собрать объект */
export async function loadKit(roles: Partial<Record<Role, RoleSpec>>, cell: number): Promise<{ kit: Kit; assets: KitAssets }> {
  const kit: Kit = {}
  const assets: KitAssets = new Map()
  await Promise.all(
    (Object.entries(roles) as [Role, RoleSpec][]).map(async ([role, spec]) => {
      const seen = new Set<string>()
      const found: Asset[] = []
      for (const q of spec.queries) {
        const got = (await query(q)).filter((a) => !seen.has(a.id) && suits(spec, a))
        for (const a of got) seen.add(a.id)
        found.push(...got)
        if (found.length && !spec.union) break
      }
      if (!found.length) return
      kit[role] = found.map((a): KitItem => {
        assets.set(a.id, a)
        return {
          id: a.id,
          w: Math.max(0.1, a.footprint?.w_cells ?? 1) * cell,
          h: Math.max(0.1, a.footprint?.h_cells ?? 1) * cell,
          title: (a.title.en || assetTitle(a)).toLowerCase(),
          style: a.style,
        }
      })
    }),
  )
  return { kit, assets }
}
