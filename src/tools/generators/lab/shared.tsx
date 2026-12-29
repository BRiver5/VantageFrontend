/** Черновики новой страницы генераторов: общие броски, действия и мелочи. Удалить вместе с папкой, когда вариант выбран. */
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BookmarkCheck, BookmarkPlus, Copy, Link2, Loader2, ScrollText, Swords } from 'lucide-react'

import { request } from '../../../api/http'
import { generateSet, rerollSet, type GeneratedSet, type NamegenCatalog, type NpcRef, type SetField, type SetMeta, type SetPerson } from '../../../api/namegen'
import { useCopy } from '../../../hooks/useCopy'
import { readJson, writeJson, writeString } from '../../../lib/storage'
import { NpcQuests } from '../../../npc/NpcQuests'
import { setRef } from '../../../npc/npcRef'
import { usePortrait } from '../../../npc/portrait'
import { Button, IconButton, Modal, Select } from '../../../ui/kit'
import { buttonClass } from '../../../ui/kit/buttonClass'
import { cx } from '../../../ui/kit/cx'
import { defaultsOf, type SetOpts } from '../rolls'
import { PLANS, whoIs } from '../sheet'
import { useSearch } from '../state'
import { RANDOM_THEME, THEME_KEY, linesOf, readTheme, setLink, setToText, setValueText } from '../setLinks'
import { placeOf, startOf, toolsLike, toolsOf, type Place, type Tool } from '../tools'

export interface LabProps {
  catalog: NamegenCatalog
  place: Place
  id: string
  /** открыть другой генератор в этом же варианте */
  go: (id: string) => void
}

/* ---------- броски ---------- */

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
export const rerollField = async (r: Rolled, field: string): Promise<Rolled> => ({ ...r, set: await rerollSet(r.set, field) })

export const val = (s: GeneratedSet, key: string) => setValueText(s.fields.find((f) => f.key === key)?.value ?? '')
export const titleOfSet = (s: GeneratedSet) => val(s, s.title_field) || s.title
export const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Новый бросок, в котором закреплённые строки остаются: строки просим у сервера, списки возвращаем сами */
async function rollKeeping(kind: string, from: Partial<NpcRef>, prev: Rolled | null, locked: Set<string>, avoid: string[]): Promise<Rolled> {
  const kept = prev ? prev.set.fields.filter((f) => locked.has(f.key)) : []
  if (!prev || !kept.length) return rollSet(kind, from, avoid)
  const fixed = Object.fromEntries(kept.filter((f) => typeof f.value === 'string').map((f) => [f.key, f.value as string]))
  const same = ['name', 'people', 'appearance'].some((k) => locked.has(k)) && kind === 'npc'
  const { people, sex, gen } = prev.set.state
  const next = await rollSet(kind, {
    ...from,
    theme: from.theme === RANDOM_THEME ? (prev.set.theme ?? 'none') : from.theme,
    fixed,
    ...(same ? { state: Object.fromEntries(Object.entries({ people, sex, gen }).filter(([, v]) => v)) } : {}),
  })
  const face = locked.has('appearance') ? { look: prev.set.look, face: prev.set.face, portrait: prev.set.portrait } : {}
  return { ...next, set: { ...next.set, ...face, fields: next.set.fields.map((f) => kept.find((k) => k.key === f.key) ?? f) } }
}

/** Настройки набора: край общий на все наборы */
export function useAsk(meta: SetMeta) {
  const fits = (t: string) => t === RANDOM_THEME || t === 'none' || meta.themes.includes(t)
  const [theme, setTheme] = useState(() => (fits(readTheme()) ? readTheme() : RANDOM_THEME))
  const [opts, setOpts] = useState<SetOpts>(() => defaultsOf(meta))
  return {
    theme,
    opts,
    from: { theme, options: opts } as Partial<NpcRef>,
    pickTheme: (t: string) => {
      writeString(THEME_KEY, t)
      setTheme(t)
      return { theme: t, options: opts }
    },
    pickOpt: (k: string, v: string) => {
      const next = { ...opts, [k]: v }
      setOpts(next)
      return { theme, options: next }
    },
  }
}
export type Ask = ReturnType<typeof useAsk>

const KEEP = 24
/** Броски одного набора: лента прошлых, замки на строках */
export function useRolls(meta: SetMeta, ask: Ask) {
  const [list, setList] = useState<Rolled[]>([])
  const [at, setAt] = useState(0)
  const [busy, setBusy] = useState<string | null>('all')
  const [failed, setFailed] = useState(false)
  const [locked, setLocked] = useState<Set<string>>(new Set())
  const alive = useRef(0)
  const cur = list[at] ?? null
  const run = (p: Promise<Rolled>, what: string, replace = false) => {
    const my = ++alive.current
    setBusy(what)
    setFailed(false)
    p.then(
      (r) => {
        if (my !== alive.current) return
        setList((l) => (replace ? l.map((x) => (x.id === r.id ? r : x)) : [...l, r].slice(-KEEP)))
        if (!replace) setAt(Math.min(list.length, KEEP - 1))
        setBusy(null)
      },
      () => {
        if (my !== alive.current) return
        setFailed(true)
        setBusy(null)
      },
    )
  }
  const roll = (from: Partial<NpcRef> = ask.from) => run(rollKeeping(meta.id, from, cur, locked, linesOf(list.slice(-5).map((r) => r.set))), 'all')
  useEffect(() => {
    roll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return {
    cur,
    list,
    at,
    go: setAt,
    busy,
    failed,
    roll,
    reroll: (key: string) => cur && run(rerollField(cur, key), key, true),
    locked,
    lock: (key: string) =>
      setLocked((s) => {
        const n = new Set(s)
        if (!n.delete(key)) n.add(key)
        return n
      }),
  }
}

/* ---------- что где стоит ---------- */

export function readSheet(set: GeneratedSet) {
  const plan = PLANS[set.kind] ?? {}
  const by = (k?: string) => set.fields.find((f) => f.key === k)
  const head = by(set.title_field)
  const lead = by(plan.lead)
  const sub = (plan.sub ?? []).map(by).filter((f): f is SetField => !!f)
  const cast = set.fields.filter((f) => f.persons?.length && f !== head)
  const facts = set.fields.filter((f) => f !== head && f !== lead && !sub.includes(f) && !cast.includes(f))
  return { head, lead, sub, cast, facts, title: titleOfSet(set), place: set.kind !== 'npc' && set.theme ? set.theme_label : '' }
}

export interface Someone {
  person: SetPerson
  name: string
  role: string
}
/** Люди поля по строкам: имя и кем приходится */
export const peopleOf = (f: SetField): Someone[] =>
  (f.persons ?? []).map((person) => {
    const line = Array.isArray(f.value) ? (f.value[person.line ?? 0] ?? '') : f.value
    const [name, role] = whoIs(line, f.label)
    return { person, name, role }
  })

/* ---------- закладки: наборы целиком ---------- */

const KEPT = 'vantage.generators.lab.kept'
const loadKept = (): Rolled[] => {
  const v = readJson(KEPT)
  return Array.isArray(v) ? (v as Rolled[]) : []
}
let kept: Rolled[] = typeof localStorage === 'undefined' ? [] : loadKept()
const ears = new Set<() => void>()
export function useKept() {
  const list = useSyncExternalStore(
    (l) => {
      ears.add(l)
      return () => ears.delete(l)
    },
    () => kept,
    () => kept,
  )
  return {
    list,
    has: (r: Rolled) => list.some((x) => x.id === r.id),
    toggle: (r: Rolled) => {
      kept = (kept.some((x) => x.id === r.id) ? kept.filter((x) => x.id !== r.id) : [r, ...kept]).slice(0, 60)
      writeJson(KEPT, kept)
      ears.forEach((e) => e())
    },
  }
}

/* ---------- картинки ---------- */

/** Живой портрет НИП во весь блок */
export function Photo({ set, className }: { set: GeneratedSet; className?: string }) {
  const src = usePortrait(set.look, set.face, set.theme, 'photo', set.portrait)
  return (
    <span className={cx('lab-photo', className)} aria-hidden="true">
      {src ? <img src={src} alt="" draggable={false} /> : src === undefined && <Loader2 className="gen-spin" />}
    </span>
  )
}

/* ---------- статблок ---------- */

interface Stat {
  id: string
  name: string
  ac: number
  hp: number
}
const stats = new Map<string, Promise<Stat | null>>()
export function useStat(slug?: string | null): Stat | null {
  const [stat, setStat] = useState<Stat | null>(null)
  useEffect(() => {
    setStat(null)
    if (!slug) return
    let live = true
    if (!stats.has(slug))
      stats.set(
        slug,
        request<{ items: Stat[] }>(`/creatures?skip=0&limit=1&q=${encodeURIComponent(slug)}`).then(
          (r) => r.items[0] ?? null,
          () => null,
        ),
      )
    void stats.get(slug)!.then((s) => live && setStat(s))
    return () => {
      live = false
    }
  }, [slug])
  return stat
}

/* ---------- действия ---------- */

/** Всё, что можно сделать с набором. words — кнопками со словами, иначе значками */
export function SetActions({ r, meta, words, extra }: { r: Rolled; meta: SetMeta; words?: boolean; extra?: ReactNode }) {
  const store = useKept()
  const { copied, copy } = useCopy()
  const [quests, setQuests] = useState(false)
  const stat = useStat(r.set.stat)
  const on = store.has(r)
  const npc = r.set.kind === 'npc' ? setRef(r.set, r.from) : null
  const act = (label: string, icon: ReactNode, onClick: () => void, pressed?: boolean) =>
    words ? (
      <Button variant="bare" on={pressed} onClick={onClick}>
        {icon} {label}
      </Button>
    ) : (
      <IconButton shape="bare" label={label} on={pressed} onClick={onClick}>
        {icon}
      </IconButton>
    )
  return (
    <div className={cx('lab-acts', words && 'is-words')}>
      {extra}
      {act(on ? 'Сохранено' : 'Сохранить', on ? <BookmarkCheck aria-hidden="true" /> : <BookmarkPlus aria-hidden="true" />, () => store.toggle(r), on)}
      {act(copied === 'текст' ? 'Скопировано' : 'Копировать', <Copy aria-hidden="true" />, () => copy(setToText(r.set), 'текст'))}
      {r.set.seed != null &&
        act(copied === 'ссылка' ? 'Скопировано' : 'Ссылка', <Link2 aria-hidden="true" />, () => copy(setLink(meta, r.set, r.from), 'ссылка'))}
      {npc && act('Задание', <ScrollText aria-hidden="true" />, () => setQuests(true))}
      {stat && (
        <Link
          className={words ? buttonClass({ variant: 'bare' }) : 'ui-icon-btn ui-icon-btn--bare'}
          to={`/bestiary/${stat.id}`}
          target="_blank"
          rel="noopener"
          title={`Статблок: ${stat.name}, КД ${stat.ac}, хитов ${stat.hp}`}
          aria-label={`Статблок: ${stat.name}`}
        >
          <Swords aria-hidden="true" />
          {words && <> Статблок: {stat.name}</>}
        </Link>
      )}
      {npc && (
        <Modal open={quests} onClose={() => setQuests(false)} size="drawer" title={`Задание: ${titleOfSet(r.set)}`}>
          <NpcQuests npc={npc} />
        </Modal>
      )}
    </div>
  )
}

/* ---------- выбор инструмента ---------- */

/** Разделы и инструменты открытого раздела одной строкой, рядом — поиск по всем генераторам */
export function ToolBar({ catalog, place, id, go }: LabProps) {
  const tools = toolsOf(catalog)
  const sections = [...new Set(tools.map((t) => t.section))]
  const [open, setOpen] = useState(place.tool.section)
  useEffect(() => setOpen(place.tool.section), [place.tool.section])
  return (
    <nav className="lab-tools" aria-label="Генераторы">
      {sections.map((s) => (
        <div key={s} className={cx('lab-tools-sec', s === open && 'is-open')}>
          <Button variant="bare" aria-expanded={s === open} onClick={() => setOpen(s)}>
            {s}
          </Button>
          {s === open &&
            tools
              .filter((t) => t.section === s)
              .map((t) => (
                <Button key={t.id} variant="bare" on={t === place.tool} onClick={() => go(startOf(t))}>
                  {t.label}
                </Button>
              ))}
        </div>
      ))}
      <Find catalog={catalog} id={id} go={go} />
    </nav>
  )
}

/** Поиск по всем генераторам сервера */
export function Find({ catalog, id, go }: { catalog: NamegenCatalog; id: string; go: (id: string) => void }) {
  const [q, setQ] = useState('')
  const { ids, busy } = useSearch(q)
  const tools = toolsOf(catalog)
  const rows = q.trim()
    ? [
        ...toolsLike(tools, q).map((t) => ({ value: startOf(t), label: t.label })),
        ...(ids ?? []).slice(0, 30).flatMap((g) => {
          const p = placeOf(catalog, g)
          return p?.gen ? [{ value: g, label: `${p.gen.title} · ${p.tool.label}` }] : []
        }),
      ].filter((x, i, a) => a.findIndex((y) => y.value === x.value) === i)
    : tools.map((t) => ({ value: startOf(t), label: t.label, group: t.section }))
  return (
    <div className="lab-find">
      <Select
        label="Найти генератор"
        size="sm"
        value=""
        placeholder={`Найти среди ${catalog.generators.length}`}
        searchable
        onSearch={setQ}
        empty={busy ? 'Ищем…' : 'Ничего не нашлось'}
        options={rows}
        onChange={(v) => {
          setQ('')
          if (v && v !== id) go(v)
        }}
      />
    </div>
  )
}

/** Режим «целиком / названия» у инструментов, где есть и то и другое */
export const modesOf = (tool: Tool, place: Place): { value: string; label: string }[] =>
  tool.set && tool.kinds.length
    ? [
        { value: tool.set.id, label: tool.modes[0] },
        { value: place.gen?.id ?? tool.kinds[0].variants[0].id, label: tool.modes[1] },
      ]
    : []
