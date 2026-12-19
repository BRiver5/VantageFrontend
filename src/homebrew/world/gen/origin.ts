/**
 * Происхождение объектов карты и сверка повторного прогона генератора.
 *
 * Сгенерированный объект несёт origin = {stage, key, h}: стадия, устойчивый ключ (вид + клетка),
 * отпечаток сгенерированных полей. Объект без origin поставлен руками — генератор его не трогает.
 * Отпечаток не совпал (подвинули, переименовали, привязали статью) — правлен руками, тоже не трогаем.
 *
 * Повторный прогон не дописывает поверх, а сверяет по ключу (reconcile): нетронутое с тем же ключом
 * остаётся со своим id и названием, исчезнувшее удаляется, новое добавляется.
 */
import type { HomebrewMapLabel, HomebrewMapLine, HomebrewMapPin, HomebrewMapRealm, MapOrigin } from '../../../api/homebrewTypes'
import { hash32 } from './seed'

export type GenKind = 'pin' | 'label' | 'line' | 'realm'
type Of<K extends GenKind> = K extends 'pin' ? HomebrewMapPin : K extends 'label' ? HomebrewMapLabel : K extends 'line' ? HomebrewMapLine : HomebrewMapRealm

/** Поля, которые генератор задаёт и которые человек может поменять; умолчания сервера — как пустые */
const FIELDS: { [K in GenKind]: (o: Of<K>) => unknown[] } = {
  pin: (p) => [p.x, p.y, p.label, p.icon, p.realm ?? null, p.page_id ?? null, p.city_id ?? null],
  label: (l) => [l.x, l.y, l.text, l.style, l.size ?? 1, l.angle ?? 0, l.curve ?? 0, l.spacing ?? 0],
  line: (l) => [l.kind, l.width ?? 1, l.points],
  realm: (r) => [r.name, r.culture ?? null, r.people_page ?? null],
}

const round = (v: unknown): unknown => (typeof v === 'number' ? Math.round(v * 1e4) : Array.isArray(v) ? v.map(round) : v)

/** Отпечаток: числа до 4 знаков (как их хранит карта), 8 hex-символов */
export function fingerprint<K extends GenKind>(kind: K, o: Of<K>): string {
  return hash32(JSON.stringify(round(FIELDS[kind](o))))
    .toString(16)
    .padStart(8, '0')
}

/** Пометить объект как сгенерированный стадией stage под ключом key (отпечаток — по нынешним полям) */
export function stamp<K extends GenKind>(kind: K, o: Of<K>, stage: string, key: string): Of<K> {
  const bare = { ...o, origin: null } as Of<K>
  const origin: MapOrigin = { stage, key, h: fingerprint(kind, bare) }
  return { ...o, origin }
}

/** Сделан этой стадией и с тех пор не тронут руками */
export function untouched<K extends GenKind>(kind: K, o: Of<K>, stage: string): boolean {
  return !!o.origin && o.origin.stage === stage && o.origin.h === fingerprint(kind, o)
}

export interface Reconciled<T> {
  list: T[]
  /** новые объекты (те же ссылки, что в desired): им ещё нужны названия */
  added: T[]
  updated: number
  removed: number
}

/**
 * Сверка: current — что на карте, desired — что выдал генератор (с origin.key).
 * - ключ совпал с нетронутым — merge(старое, новое): id и название обычно берутся из старого;
 * - ключ совпал с правленым руками — новое отбрасывается, правленое остаётся;
 * - нетронутое без пары и в границах прогона (inScope) — удаляется;
 * - ручное, правленое и всё вне границ — остаётся как было; новое — в конец.
 */
export function reconcile<K extends GenKind>(
  kind: K,
  stage: string,
  current: Of<K>[],
  desired: Of<K>[],
  opts: { inScope: (o: Of<K>) => boolean; merge: (old: Of<K>, want: Of<K>) => Of<K> },
): Reconciled<Of<K>> {
  const byKey = new Map<string, Of<K>>()
  for (const o of current) if (o.origin?.stage === stage) byKey.set(o.origin.key, o)
  const replace = new Map<Of<K>, Of<K>>()
  const add: Of<K>[] = []
  for (const d of desired) {
    const old = d.origin ? byKey.get(d.origin.key) : undefined
    if (!old) add.push(d)
    else if (untouched(kind, old, stage) && !replace.has(old)) replace.set(old, opts.merge(old, d))
    else if (!replace.has(old)) replace.set(old, old)
  }
  let removed = 0
  let updated = 0
  const list: Of<K>[] = []
  for (const o of current) {
    const r = replace.get(o)
    if (r) {
      if (r !== o && fingerprint(kind, r) !== fingerprint(kind, o)) updated++
      list.push(r)
    } else if (untouched(kind, o, stage) && opts.inScope(o)) removed++
    else list.push(o)
  }
  return { list: [...list, ...add], added: add, updated, removed }
}
