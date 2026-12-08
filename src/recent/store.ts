/**
 * Недавно открытое: последние записи справочника, которые открывали в этом браузере (классы,
 * заклинания, монстры, термины, свой контент…). Только localStorage — без сервера. Повторно
 * открытая запись поднимается наверх, список не длиннее MAX_RECENT.
 */
import { useEffect, useSyncExternalStore } from 'react'
import { splitTitle } from '../api/text'

export type RecentEntry = { kind: string; ref_id: string; title: string; subtitle: string; image: string | null; opened_at: string }
export type RecentTarget = { kind: string; id: string; title: string; subtitle?: string; image?: string | null }

export const MAX_RECENT = 10
const KEY = 'vantage.recent.v1'

const plainImage = (src: string | null | undefined) => (src && /^(https?:)?\//.test(src) ? src : null)

function read(): RecentEntry[] {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY)
    const list = raw ? (JSON.parse(raw) as RecentEntry[]) : []
    return Array.isArray(list) ? list.filter((r) => r && typeof r.kind === 'string' && typeof r.ref_id === 'string').slice(0, MAX_RECENT) : []
  } catch {
    return []
  }
}

function write(list: RecentEntry[]) {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list))
    else localStorage.removeItem(KEY)
  } catch {
    /* переполнено / приватный режим */
  }
}

let items: RecentEntry[] = read()
const listeners = new Set<() => void>()
function set(next: RecentEntry[]) {
  items = next
  write(next)
  listeners.forEach((l) => l())
}

/** Запись — наверх; та же (раздел + id) не дублируется; хвост за MAX_RECENT отрезается */
export function pushed(list: RecentEntry[], entry: RecentEntry, max = MAX_RECENT): RecentEntry[] {
  return [entry, ...list.filter((r) => !(r.kind === entry.kind && r.ref_id === entry.ref_id))].slice(0, max)
}

export function recordRecent(t: RecentTarget, now = new Date()) {
  if (!t.id || !t.title) return
  set(pushed(items, { kind: t.kind, ref_id: t.id, title: (splitTitle(t.title).ru || t.title).slice(0, 200), subtitle: (t.subtitle ?? '').slice(0, 200), image: plainImage(t.image), opened_at: now.toISOString() }))
}

export function clearRecent() {
  set([])
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  // другая вкладка открыла запись — список общий
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      items = read()
      l()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', onStorage)
  }
}
const snapshot = () => items

export function useRecent(): RecentEntry[] {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

/** Отметить открытую страницу записи: вызывается из шапки записи (DetailTopline и т. п.) */
export function useRecordRecent(t: RecentTarget | null | undefined) {
  const kind = t?.kind
  const id = t?.id
  const title = t?.title
  const subtitle = t?.subtitle
  const image = t?.image
  useEffect(() => {
    if (kind && id && title) recordRecent({ kind, id, title, subtitle, image })
  }, [kind, id, title, subtitle, image])
}
