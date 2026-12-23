/**
 * «Заселить» поверх уже заселённого: не дописывать второй слой, а сверить (gen/origin.ts).
 *
 * - На карту идут лёгкие метки: место, значок, название, королевство и origin (стадия, ключ, отпечаток).
 *   Ни планов городов, ни статей — они появляются только по кнопке у конкретной метки.
 * - Нетронутое прошлым заселением в границах прогона (отмеченные части, виды мест, область кисти)
 *   перегенерируется; совпал ключ — остаются id и название. Ручное и правленое не трогается
 *   и мешает новым городам встать рядом, как любая стоящая метка.
 *
 * Названия: settleMerge(..., take) спрашивает take(генератор) только для новых объектов. Сухой прогон
 * с take, который считает вызовы, даёт, сколько названий заказать у сервера.
 */
import type { HomebrewMapLabel, HomebrewMapLine, HomebrewMapPin, HomebrewMapRealm, MapPinIcon } from '../../../api/homebrewTypes'
import { reconcile, stamp, untouched } from '../gen/origin'
import { round4 } from './painterTools'
import { LABEL_GENERATOR, LABEL_STYLE, PLACE_ICON, placeGenerator, withMeaning } from './placeNames'
import type { AutoLabel, PlaceKind, SettleKind, Settled } from './settle'

export const SETTLE_STAGE = 'settle'

export interface SettleVec {
  pins: HomebrewMapPin[]
  lines: HomebrewMapLine[]
  labels: HomebrewMapLabel[]
  realms: HomebrewMapRealm[]
}

/** Что перегенерируем в этот раз */
export interface SettleScope {
  towns: boolean
  roads: boolean
  labels: boolean
  kinds: Record<SettleKind, boolean>
  /** только в закрашенной области; null — по всей карте */
  inArea: ((x: number, y: number) => boolean) | null
}

export interface SettleCtx {
  genre: string | null | undefined
  /** генератор названий городов; пусто — по жанру */
  culture: string
  /** ширина карты, px: длинная подпись мельче, чтобы влезла */
  width: number
  newId: () => string
  max: { pins: number; lines: number; labels: number; realms: number }
}

export interface SettleSummary {
  added: number
  updated: number
  removed: number
}

/** Значок метки → вид места для заселения */
export const PLACE_OF_ICON: Partial<Record<MapPinIcon, PlaceKind>> = {
  capital: 'capital',
  city: 'city',
  town: 'town',
  port: 'port',
  castle: 'castle',
  ruin: 'ruin',
}
const GROUP: Record<PlaceKind, SettleKind> = { capital: 'capital', city: 'town', town: 'town', port: 'town', castle: 'castle', ruin: 'ruin' }

const Q = 200
const cell = (x: number, y: number) => `${Math.floor(x * Q)}:${Math.floor(y * Q)}`

/** Ключи без повторов: второй такой же — «~2» */
function uniq() {
  const seen = new Map<string, number>()
  return (k: string) => {
    const n = (seen.get(k) ?? 0) + 1
    seen.set(k, n)
    return n === 1 ? k : `${k}~${n}`
  }
}

const inA = (s: SettleScope, x: number, y: number) => !s.inArea || s.inArea(x, y)
const pinInScope = (s: SettleScope) => (p: HomebrewMapPin) => {
  const k = PLACE_OF_ICON[p.icon]
  return s.towns && !!k && s.kinds[GROUP[k]] && inA(s, p.x, p.y)
}
const lineInScope = (s: SettleScope) => (l: HomebrewMapLine) => {
  const a = l.points[0]
  const b = l.points[l.points.length - 1]
  return s.roads && l.kind === 'road' && inA(s, a[0], a[1]) && inA(s, b[0], b[1])
}
/** границы заселения — вместе с городами: их земли и делят */
const borderInScope = (s: SettleScope) => (l: HomebrewMapLine) => {
  const a = l.points[0]
  const b = l.points[l.points.length - 1]
  return s.towns && l.kind === 'border' && inA(s, a[0], a[1]) && inA(s, b[0], b[1])
}
const labelInScope = (s: SettleScope) => (l: HomebrewMapLabel) => s.labels && inA(s, l.x, l.y)

/** Метки, что останутся на карте: их передаём в settle как стоящие (новые сторонятся, дороги связывают) */
export function settleExisting(v: SettleVec, scope: SettleScope): { pins: HomebrewMapPin[]; places: { x: number; y: number; kind: PlaceKind }[] } {
  const gone = pinInScope(scope)
  const pins = v.pins.filter((p) => PLACE_OF_ICON[p.icon] && !(untouched('pin', p, SETTLE_STAGE) && gone(p)))
  return { pins, places: pins.map((p) => ({ x: p.x, y: p.y, kind: PLACE_OF_ICON[p.icon]! })) }
}

/** ширина буквы вместе с разрядкой при размере 1, px: прописные названия королевств вдвое шире остальных */
const LETTER = 26
const REALM_LETTER = 37
/** название королевства не длиннее этой доли карты и этой доли своих земель */
const REALM_MAX = 0.16
const REALM_FILL = 0.7

/** Подпись генератора с текстом: длинная — мельче, и вся остаётся на карте; королевство — ещё и в своих землях */
function autoLabel(l: AutoLabel, text: string, width: number): Omit<HomebrewMapLabel, 'id'> {
  const t = text || '—'
  const realm = l.what === 'kingdom'
  const letter = realm ? REALM_LETTER : LETTER
  const room = realm ? Math.min(REALM_MAX, REALM_FILL * (l.span ?? 1)) : 0.34
  const size = Math.round(Math.max(realm ? 0.34 : 0.4, Math.min(l.size, (room * width) / (t.length * letter))) * 100) / 100
  const half = (t.length * letter * size) / 2 / width
  return {
    x: round4(Math.min(1 - half, Math.max(half, l.x))),
    y: l.y,
    text: t,
    style: LABEL_STYLE[l.what],
    size,
    angle: l.angle,
    ...(l.curve ? { curve: l.curve } : {}),
  }
}

/**
 * Свести результат settle с картой. existingPins — те, что передавали в settle (settleExisting(...).pins),
 * по ним королевства уже стоящих столиц.
 */
export function settleMerge(
  v: SettleVec,
  res: Settled,
  existingPins: HomebrewMapPin[],
  scope: SettleScope,
  ctx: SettleCtx,
  take: (gen: string) => string,
): SettleVec & { summary: SettleSummary } {
  const S = SETTLE_STAGE
  const pinKey = uniq()
  const placeKeys = res.places.map((p) => pinKey(`${p.kind}:${cell(p.x, p.y)}`))

  // королевства: ключ — столица (уже стоящая метка или новое место), id — прежний, если ключ знаком
  const realmKey = (k: number): string | null => {
    if (k < 0 || k >= res.heads.length) return null
    const head = res.heads[k]
    if (head >= 0) {
      // стоящая столица от прошлого заселения — тот же ключ, что был у неё новой
      const cap = existingPins[head]
      if (!cap) return null
      return cap.origin?.stage === S ? `cap:${cap.origin.key}` : `pin:${cap.id}`
    }
    const i = res.places.findIndex((p) => p.kind === 'capital' && p.realm === k)
    return i >= 0 ? `cap:${placeKeys[i]}` : null
  }
  const oldRealm = new Map(v.realms.filter((r) => r.origin?.stage === S).map((r) => [r.origin!.key, r]))
  const realmIds = new Map<number, string>()
  const realmIdOf = (k: number): string | null => {
    if (realmIds.has(k)) return realmIds.get(k)!
    const head = k >= 0 && k < res.heads.length ? res.heads[k] : -1
    const key = realmKey(k)
    const id = (head >= 0 ? existingPins[head]?.realm : null) || (key ? (oldRealm.get(key)?.id ?? ctx.newId()) : null)
    if (id) realmIds.set(k, id)
    return id
  }

  // метки
  const genOfPin = new Map<HomebrewMapPin, string>()
  const wantPins = res.places.map((p, i) => {
    const realm = realmIdOf(p.realm)
    const pin: HomebrewMapPin = {
      id: '',
      x: p.x,
      y: p.y,
      label: '',
      icon: PLACE_ICON[p.kind],
      page_id: null,
      ...(realm ? { realm } : {}),
      origin: { stage: S, key: placeKeys[i], h: '' },
    }
    const gen = placeGenerator(p.kind, p.realm, ctx.genre, ctx.culture, res.kinds[p.realm])
    genOfPin.set(pin, p.meaning ? withMeaning(gen, p.meaning) : gen)
    return pin
  })
  const pins = reconcile('pin', S, v.pins, wantPins, {
    inScope: pinInScope(scope),
    merge: (old, want) => stamp('pin', { ...want, id: old.id, label: old.label }, S, want.origin!.key),
  })

  // дороги
  const roadKey = uniq()
  const wantRoads = res.roads.map((points): HomebrewMapLine => ({
    id: '',
    kind: 'road',
    width: 1,
    points,
    origin: { stage: S, key: roadKey(`road:${[cell(...points[0]), cell(...points[points.length - 1])].sort().join('>')}`), h: '' },
  }))
  // границы королевств
  const wantBorders = (res.borders ?? []).map((points): HomebrewMapLine => ({
    id: '',
    kind: 'border',
    width: 1,
    points,
    origin: { stage: S, key: roadKey(`border:${[cell(...points[0]), cell(...points[points.length - 1])].sort().join('>')}`), h: '' },
  }))
  const roadIn = lineInScope(scope)
  const borderIn = borderInScope(scope)
  const lines = reconcile('line', S, v.lines, [...wantRoads, ...wantBorders], {
    inScope: (l) => roadIn(l) || borderIn(l),
    merge: (old, want) => stamp('line', { ...want, id: old.id }, S, want.origin!.key),
  })

  // подписи; у королевства ключ — его столица
  const labelKey = uniq()
  const raw = new Map<HomebrewMapLabel, AutoLabel>()
  const wantLabels = res.labels.map((l) => {
    const rk = l.what === 'kingdom' ? realmKey(l.realm) : null
    if (rk) realmIdOf(l.realm)
    const o: HomebrewMapLabel = {
      id: '',
      ...autoLabel(l, '', ctx.width),
      origin: { stage: S, key: labelKey(rk ? `kingdom:${rk}` : `${l.what}:${cell(l.x, l.y)}`), h: '' },
    }
    raw.set(o, l)
    return o
  })
  const labels = reconcile('label', S, v.labels, wantLabels, {
    inScope: labelInScope(scope),
    merge: (old, want) => stamp('label', { ...autoLabel(raw.get(want)!, old.text, ctx.width), id: old.id }, S, want.origin!.key),
  })

  // названия — только новым; сперва городам, потом подписям
  const named = new Map<object, object>()
  for (const p of pins.added) named.set(p, stamp('pin', { ...p, id: ctx.newId(), label: take(genOfPin.get(p)!) }, S, p.origin!.key))
  for (const l of lines.added) named.set(l, stamp('line', { ...l, id: ctx.newId() }, S, l.origin!.key))
  for (const l of labels.added) {
    const a = raw.get(l)!
    named.set(l, stamp('label', { ...autoLabel(a, take(LABEL_GENERATOR[a.what]), ctx.width), id: ctx.newId() }, S, l.origin!.key))
  }
  const fin = <T extends object>(list: T[], max: number) => list.map((o) => (named.get(o) as T) ?? o).slice(0, max)
  let outPins = fin(pins.list, ctx.max.pins)
  const outLines = fin(lines.list, ctx.max.lines)
  const outLabels = fin(labels.list, ctx.max.labels)

  // королевства: имя — по подписи королевства; нетронутое и ничьё — убрать
  const labelOfRealm = new Map<string, string>()
  for (const l of outLabels) if (l.origin?.stage === S && l.origin.key.startsWith('kingdom:')) labelOfRealm.set(l.origin.key.slice(8), l.text)
  const wantRealms: HomebrewMapRealm[] = []
  for (const [k, id] of realmIds) {
    const key = realmKey(k)
    const head = res.heads[k] ?? -1
    if (!key || (head >= 0 && existingPins[head]?.realm)) continue
    wantRealms.push({
      id,
      name: labelOfRealm.get(key) ?? '',
      culture: placeGenerator('capital', k, ctx.genre, ctx.culture, res.kinds[k]),
      ...(res.kinds[k] ? { kind: res.kinds[k] } : {}),
      origin: { stage: S, key, h: '' },
    })
  }
  const used = new Set(outPins.map((p) => p.realm).filter(Boolean))
  for (const r of wantRealms) used.add(r.id)
  const realms = reconcile('realm', S, v.realms, wantRealms, {
    inScope: (r) => scope.towns && !used.has(r.id),
    merge: (old, want) => stamp('realm', { ...want, id: old.id, name: want.name || old.name }, S, want.origin!.key),
  })
  const outRealms = realms.list.map((r) => (realms.added.includes(r) ? stamp('realm', r, S, r.origin!.key) : r)).slice(0, ctx.max.realms)

  // стоящей столице без королевства — её новое; королевства, что не влезли, — снять с меток
  const ok = new Set(outRealms.map((r) => r.id))
  const headOf = new Map<string, string>()
  realmIds.forEach((id, k) => {
    const head = res.heads[k] ?? -1
    if (head >= 0 && existingPins[head] && !existingPins[head].realm) headOf.set(existingPins[head].id, id)
  })
  outPins = outPins.map((p) => {
    const want = headOf.get(p.id) ?? (p.realm && !ok.has(p.realm) && p.origin?.stage === S ? null : undefined)
    if (want === undefined || (want && !ok.has(want))) return p
    const was = untouched('pin', p, S)
    const next = { ...p, realm: want }
    return was && p.origin ? stamp('pin', next, S, p.origin.key) : next
  })

  const count = (f: (r: { added: unknown[]; updated: number; removed: number }) => number) => f(pins) + f(lines) + f(labels)
  return {
    pins: outPins,
    lines: outLines,
    labels: outLabels,
    realms: outRealms,
    summary: { added: count((r) => r.added.length), updated: count((r) => r.updated), removed: count((r) => r.removed) },
  }
}
