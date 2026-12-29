/** Генераторы: броски набора — настройки, прошлые броски, замки на строках, отложенные наборы. */
import { useRef, useState, useSyncExternalStore } from 'react'

import { generateSet, rerollSet, type GeneratedSet, type NpcRef, type SetMeta, type SetOption } from '../../api/namegen'
import { readJson, writeJson, writeString } from '../../lib/storage'
import { NO_THEME, RANDOM_THEME, THEME_KEY, linesOf, readTheme } from './setLinks'
import { keepLocked } from './sheet'

/** Набор и то, с чем его просили собрать: ссылка повторяет просьбу, а не то, что выбрано сейчас */
export interface Rolled {
  id: string
  set: GeneratedSet
  from: Partial<NpcRef>
}

const newId = () => Math.random().toString(36).slice(2, 10)

export const rollSet = async (kind: string, from: Partial<NpcRef>, avoid?: string[]): Promise<Rolled> => ({
  id: newId(),
  from,
  set: await generateSet(kind, { ...from, avoid }),
})

/** Переброс одной строки: закреплённые остаются, набор без зерна так без него и живёт */
export async function rerollField(r: Rolled, field: string, locked: ReadonlySet<string> = new Set()): Promise<Rolled> {
  const rest = new Set([...locked].filter((k) => k !== field))
  const set = keepLocked(r.set, await rerollSet(r.set, field), rest)
  return { ...r, set: r.set.seed == null ? { ...set, seed: null } : set }
}

const filled = (x: Record<string, string | undefined>) => Object.fromEntries(Object.entries(x).filter((e): e is [string, string] => !!e[1]))

/** Новый бросок с замками: тексты просим у сервера оставить, людей, списки и внешность возвращаем сами */
async function rollKeeping(kind: string, from: Partial<NpcRef>, prev: Rolled | null, locked: ReadonlySet<string>, avoid: string[]): Promise<Rolled> {
  const kept = prev ? prev.set.fields.filter((f) => locked.has(f.key)) : []
  if (!prev || !kept.length) return rollSet(kind, from, avoid)
  const fixed = Object.fromEntries(
    kept.filter((f) => typeof f.value === 'string' && !f.persons?.length && f.key !== 'appearance').map((f) => [f.key, f.value as string]),
  )
  // имя и лицо держатся за народ и пол: новый человек должен быть того же рода
  const same = kind === 'npc' && ['name', 'people', 'appearance'].some((k) => locked.has(k))
  const { people, sex, gen } = prev.set.state
  const next = await rollSet(
    kind,
    { ...from, ...(Object.keys(fixed).length ? { fixed } : {}), ...(same ? { state: filled({ people, sex, gen }) } : {}) },
    avoid,
  )
  return { ...next, set: keepLocked(prev.set, next.set, locked) }
}

/* ---------- настройки ---------- */

export type SetOpts = Record<string, string>
export const defaultsOf = (meta: SetMeta): SetOpts => Object.fromEntries(meta.options.map((o) => [o.key, o.default]))

const BEARDED = ['any', 'dwarf']
/** Настройка, которая при остальных выбранных ни на что не влияет, не показывается */
export function optionShown(o: SetOption, opts: SetOpts): boolean {
  if (o.key === 'origin') return ['any', 'human'].includes(opts.people)
  if (o.key === 'beard') return opts.gender !== 'f' || BEARDED.includes(opts.people)
  return true
}

/** Настройки набора; край один на все наборы и запоминается */
export function useAsk(meta: SetMeta) {
  const fits = (t: string) => t === RANDOM_THEME || t === NO_THEME || meta.themes.includes(t)
  const [theme, setTheme] = useState(() => (fits(readTheme()) ? readTheme() : RANDOM_THEME))
  const [opts, setOpts] = useState<SetOpts>(() => defaultsOf(meta))
  const shown = meta.options.filter((o) => optionShown(o, opts))
  return {
    theme,
    opts,
    shown,
    fits,
    from: { theme, options: opts } as Partial<NpcRef>,
    changed: Number(theme !== RANDOM_THEME) + shown.filter((o) => (opts[o.key] ?? o.default) !== o.default).length,
    pickTheme(t: string): Partial<NpcRef> {
      writeString(THEME_KEY, t)
      setTheme(t)
      return { theme: t, options: opts }
    },
    pickOpt(key: string, value: string): Partial<NpcRef> {
      const next = { ...opts, [key]: value }
      setOpts(next)
      return { theme, options: next }
    },
    reset(): Partial<NpcRef> {
      writeString(THEME_KEY, RANDOM_THEME)
      setTheme(RANDOM_THEME)
      setOpts(defaultsOf(meta))
      return { theme: RANDOM_THEME, options: defaultsOf(meta) }
    },
    /** настройки из ссылки: чужое и устаревшее — обычным значением */
    adopt(from: Partial<NpcRef>, t: string): SetOpts {
      const o = defaultsOf(meta)
      for (const opt of meta.options) {
        const v = from.options?.[opt.key]
        if (v && opt.choices.some((c) => c.key === v)) o[opt.key] = v
      }
      setTheme(t)
      setOpts(o)
      return o
    },
  }
}
export type Ask = ReturnType<typeof useAsk>

/* ---------- броски ---------- */

const KEEP = 24

/** Броски одного набора: прошлые лежат лентой, закреплённые строки переживают новый бросок */
export function useSetRolls(kind: string) {
  const [{ list, at }, setTrail] = useState<{ list: Rolled[]; at: number }>({ list: [], at: -1 })
  const [busy, setBusy] = useState<string | null>('all')
  const [failed, setFailed] = useState(false)
  const [locked, setLocked] = useState<ReadonlySet<string>>(new Set())
  const turn = useRef(0)
  const cur = list[at] ?? null

  /** what — что бросаем: «all» или поле */
  const run = (p: Promise<Rolled>, what: string) => {
    const my = ++turn.current
    setBusy(what)
    setFailed(false)
    p.then(
      (r) => {
        if (my !== turn.current) return
        setTrail((t) => {
          const i = t.list.findIndex((x) => x.id === r.id)
          if (i >= 0) return { list: t.list.map((x) => (x.id === r.id ? r : x)), at: i }
          const next = [...t.list, r].slice(-KEEP)
          return { list: next, at: next.length - 1 }
        })
        setBusy(null)
        refreshKept(r)
      },
      () => {
        if (my !== turn.current) return
        setFailed(true)
        setBusy(null)
      },
    )
  }
  const go = (to: number) => {
    turn.current++
    setBusy(null)
    setFailed(false)
    setTrail((t) => ({ list: t.list, at: to }))
  }
  return {
    cur,
    list,
    at,
    busy,
    failed,
    locked,
    go,
    back: at > 0 ? () => go(at - 1) : undefined,
    forward: at < list.length - 1 ? () => go(at + 1) : undefined,
    roll: (from: Partial<NpcRef>) => run(rollKeeping(kind, from, cur, locked, linesOf(list.slice(-6).map((r) => r.set))), 'all'),
    reroll: (key: string) => cur && run(rerollField(cur, key, locked), key),
    /** показать готовый набор: отложенный или из другого места сайта */
    show: (r: Rolled) => run(Promise.resolve(r), 'all'),
    lock: (key: string) =>
      setLocked((s) => {
        const n = new Set(s)
        if (!n.delete(key)) n.add(key)
        return n
      }),
  }
}
export type SetRolls = ReturnType<typeof useSetRolls>

/* ---------- отложенные наборы ---------- */

const KEPT_KEY = 'vantage.generators.kept'
const KEPT_MAX = 60

function readKept(): Rolled[] {
  const v = readJson(KEPT_KEY)
  return Array.isArray(v) ? v.filter((x): x is Rolled => !!x && typeof x.id === 'string' && Array.isArray(x.set?.fields)) : []
}
let kept: Rolled[] = typeof localStorage === 'undefined' ? [] : readKept()
const ears = new Set<() => void>()
const tell = () => ears.forEach((e) => e())
function setKept(next: Rolled[]) {
  kept = next.slice(0, KEPT_MAX)
  writeJson(KEPT_KEY, kept)
  tell()
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEPT_KEY) return
    kept = readKept()
    tell()
  })
}

export function useKept(): Rolled[] {
  return useSyncExternalStore(
    (l) => {
      ears.add(l)
      return () => ears.delete(l)
    },
    () => kept,
    () => kept,
  )
}
export const isKept = (list: Rolled[], r: Rolled) => list.some((x) => x.id === r.id)
/** Отложить набор или убрать его; переброшенный после этого набор откладывается заново, со свежими строками */
export const toggleKept = (r: Rolled) => setKept(isKept(kept, r) ? kept.filter((x) => x.id !== r.id) : [r, ...kept])
export const removeKept = (id: string) => setKept(kept.filter((x) => x.id !== id))
/** Набор изменили (перебросили строку) — отложенная копия идёт следом */
export function refreshKept(r: Rolled) {
  if (isKept(kept, r)) setKept(kept.map((x) => (x.id === r.id ? r : x)))
}
