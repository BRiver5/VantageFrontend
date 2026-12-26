/** Ссылка на НИП: зерно, тема и настройки. По ней сервер соберёт того же человека где угодно на сайте. */
import type { GeneratedSet, NpcRef, SetPerson } from '../api/namegen'

const PAGE = '/tools/generators/npc'
const OPTION = 'o.'
/** остальные закреплённые строки: характер, тайна… */
const LINE = 'f.'
/** поля НИП, известные заранее, и состояние — под своими именами в адресе */
const FIXED = { person: 'name', role: 'occupation' } as const
const STATE = ['people', 'sex', 'gen'] as const

const filled = (x: Record<string, string | undefined>): Record<string, string> =>
  Object.fromEntries(Object.entries(x).filter((e): e is [string, string] => !!e[1]))
const some = <K extends string, T>(key: K, x: Record<string, T>) => (Object.keys(x).length ? { [key]: x } : {}) as { [P in K]?: Record<string, T> }

/** Человек из таверны, банды или с корабля — как НИП целиком, в теме того набора */
export const personRef = (p: SetPerson, theme: string | null): NpcRef => ({
  seed: p.seed ?? 0,
  theme: theme ?? 'none',
  fixed: filled({ name: p.name, occupation: p.role }),
  state: filled({ people: p.people, sex: p.sex, gen: p.gen }),
})

/** Настройки, отличные от обычных: «любой» в ссылку не идёт */
const chosen = (options: Record<string, string>) => filled(Object.fromEntries(Object.entries(options).filter(([, v]) => v !== 'any')))

/** НИП с экрана генератора: from — с чем его просили собрать */
export const setRef = (set: GeneratedSet, from: Partial<NpcRef>): NpcRef | null =>
  set.seed == null
    ? null
    : {
        seed: set.seed,
        theme: set.theme ?? 'none',
        ...some('options', chosen(set.options)),
        ...(from.fixed ? { fixed: from.fixed } : {}),
        ...(from.state ? { state: from.state } : {}),
        ...(set.rolls?.length ? { rolls: set.rolls } : {}),
      }

export function refQuery(ref: Partial<NpcRef>): URLSearchParams {
  const p = new URLSearchParams()
  if (ref.seed != null) p.set('seed', String(ref.seed))
  if (ref.theme) p.set('theme', ref.theme)
  for (const [k, v] of Object.entries(chosen(ref.options ?? {}))) p.set(OPTION + k, v)
  const known = new Map<string, string>(Object.entries(FIXED).map(([k, field]) => [field, k]))
  for (const [field, v] of Object.entries(ref.fixed ?? {})) if (v) p.set(known.get(field) ?? LINE + field, v)
  for (const k of STATE) if (ref.state?.[k]) p.set(k, ref.state[k])
  if (ref.rolls?.length) p.set('r', ref.rolls.join('.'))
  return p
}

/** Что в адресе просят собрать; null — ничего. Без зерна — человек с этим именем, остальное наугад. */
export function refFrom(p: URLSearchParams): Partial<NpcRef> | null {
  const raw = p.get('seed')
  const seed = raw && /^\d{1,10}$/.test(raw) ? Number(raw) : undefined
  if (seed == null && !p.get('person')) return null
  const under = (prefix: string) => Object.fromEntries([...p].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k.slice(prefix.length), v]))
  const options = filled(under(OPTION))
  const fixed = filled({ ...Object.fromEntries(Object.entries(FIXED).map(([k, field]) => [field, p.get(k) ?? ''])), ...under(LINE) })
  const state = filled(Object.fromEntries(STATE.map((k) => [k, p.get(k) ?? ''])))
  const rolls = (p.get('r') ?? '').split('.').filter((x) => /^[a-z_]+(~[a-z_]+)?$/.test(x))
  return {
    ...(seed == null ? {} : { seed }),
    ...(p.get('theme') ? { theme: p.get('theme')! } : {}),
    ...some('options', options),
    ...some('fixed', fixed),
    ...some('state', state),
    ...(rolls.length ? { rolls } : {}),
  }
}

export const npcHref = (ref: NpcRef) => `${PAGE}?${refQuery(ref)}`
