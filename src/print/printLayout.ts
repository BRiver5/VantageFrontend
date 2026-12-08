/**
 * Настройка печатного листа пользователем: расстановка блоков первой страницы по
 * колонкам, скрытые блоки и правки текста. Хранится в localStorage на героя —
 * печать по ссылке ничего не пишет на сервер.
 */

export type BlockId = 'abilities' | 'passive' | 'profs' | 'combat' | 'attacks' | 'equipment' | 'persona' | 'looks' | 'features'

export const BLOCK_LABEL: Record<BlockId, string> = {
  abilities: 'Характеристики, спасброски, навыки',
  passive: 'Пассивная внимательность',
  profs: 'Владения и языки',
  combat: 'КД, хиты, кости хитов',
  attacks: 'Атаки и заклинания',
  equipment: 'Снаряжение',
  persona: 'Личность',
  looks: 'Внешность',
  features: 'Умения и особенности',
}

export const ALL_BLOCKS = Object.keys(BLOCK_LABEL) as BlockId[]

export interface PrintLayout {
  /** три колонки первой страницы, сверху вниз */
  cols: BlockId[][]
  hidden: BlockId[]
}

export const DEFAULT_LAYOUT: PrintLayout = {
  cols: [
    ['abilities', 'passive', 'profs'],
    ['combat', 'attacks', 'equipment'],
    ['persona', 'looks', 'features'],
  ],
  hidden: [],
}

/** Приводит сохранённую раскладку в порядок: каждый блок ровно один раз, неизвестные выкинуты */
export function normalizeLayout(raw: unknown): PrintLayout {
  const r = raw as Partial<PrintLayout> | null
  if (!r || !Array.isArray(r.cols)) return clone(DEFAULT_LAYOUT)
  const seen = new Set<BlockId>()
  const ok = (b: unknown): b is BlockId => typeof b === 'string' && (ALL_BLOCKS as string[]).includes(b) && !seen.has(b as BlockId)
  const cols: BlockId[][] = [0, 1, 2].map((i) =>
    (Array.isArray(r.cols![i]) ? r.cols![i] : []).filter((b: unknown) => {
      if (!ok(b)) return false
      seen.add(b)
      return true
    }),
  )
  const hidden = (Array.isArray(r.hidden) ? r.hidden : []).filter((b: unknown): b is BlockId => typeof b === 'string' && seen.has(b as BlockId))
  // блоки, которых нет в сохранённом (новые) — на их место по умолчанию: после соседа сверху
  for (const b of ALL_BLOCKS) {
    if (seen.has(b)) continue
    const ci = DEFAULT_LAYOUT.cols.findIndex((c) => c.includes(b))
    const def = DEFAULT_LAYOUT.cols[ci]
    const prev = def.slice(0, def.indexOf(b)).reverse().find((x) => cols[ci].includes(x))
    cols[ci].splice(prev ? cols[ci].indexOf(prev) + 1 : 0, 0, b)
  }
  return { cols, hidden }
}

const clone = (l: PrintLayout): PrintLayout => ({ cols: l.cols.map((c) => [...c]), hidden: [...l.hidden] })

/** Переносит блок в колонку `col` перед блоком `before` (или в конец колонки) */
export function moveBlock(l: PrintLayout, id: BlockId, col: number, before: BlockId | null): PrintLayout {
  if (before === id) return l
  const out = clone(l)
  for (const c of out.cols) {
    const i = c.indexOf(id)
    if (i >= 0) c.splice(i, 1)
  }
  const target = out.cols[col]
  const at = before ? target.indexOf(before) : -1
  if (at >= 0) target.splice(at, 0, id)
  else target.push(id)
  return out
}

/** Сдвиг стрелками: вверх/вниз внутри колонки, влево/вправо — в соседнюю колонку на ту же высоту */
export function nudgeBlock(l: PrintLayout, id: BlockId, dir: 'up' | 'down' | 'left' | 'right'): PrintLayout {
  const ci = l.cols.findIndex((c) => c.includes(id))
  if (ci < 0) return l
  const col = l.cols[ci]
  const i = col.indexOf(id)
  if (dir === 'up' || dir === 'down') {
    const j = dir === 'up' ? i - 1 : i + 1
    if (j < 0 || j >= col.length) return l
    const out = clone(l)
    ;[out.cols[ci][i], out.cols[ci][j]] = [out.cols[ci][j], out.cols[ci][i]]
    return out
  }
  const cj = dir === 'left' ? ci - 1 : ci + 1
  if (cj < 0 || cj > 2) return l
  const target = l.cols[cj]
  return moveBlock(l, id, cj, target[Math.min(i, target.length)] ?? null)
}

export function setHidden(l: PrintLayout, id: BlockId, hidden: boolean): PrintLayout {
  const out = clone(l)
  out.hidden = hidden ? [...new Set([...out.hidden, id])] : out.hidden.filter((b) => b !== id)
  return out
}

/* ---------- правки текста ---------- */

/** Правка поля: применяется, только пока исходный текст на листе тот же (герой не поменялся) */
export type PrintEdits = Record<string, { from: string; to: string }>

export function editedText(edits: PrintEdits, key: string, original: string): string {
  const e = edits[key]
  return e && e.from === original ? e.to : original
}

export function withEdit(edits: PrintEdits, key: string, original: string, text: string): PrintEdits {
  const out = { ...edits }
  if (text === original) delete out[key]
  else out[key] = { from: original, to: text }
  return out
}

/* ---------- хранение ---------- */

/** Блоки, в которые можно добавить пустые строки для записи */
export const EXTRA_ROW_BLOCKS: BlockId[] = ['equipment', 'attacks', 'features', 'profs']
export const MAX_EXTRA_ROWS = 40

export interface PrintPrefs {
  layout: PrintLayout
  edits: PrintEdits
  /** добавленные пустые строки по блокам */
  extra: Partial<Record<BlockId, number>>
  /** линовать свободное место внизу блоков */
  lined: boolean
}

export const DEFAULT_PREFS: PrintPrefs = { layout: DEFAULT_LAYOUT, edits: {}, extra: {}, lined: true }

export function isDefaultPrefs(p: PrintPrefs): boolean {
  return (
    !Object.keys(p.edits).length &&
    !Object.values(p.extra).some((n) => n) &&
    p.lined &&
    JSON.stringify(p.layout) === JSON.stringify(DEFAULT_LAYOUT)
  )
}

export function addExtraRows(p: PrintPrefs, id: BlockId, delta: number): PrintPrefs {
  const n = Math.max(0, Math.min(MAX_EXTRA_ROWS, (p.extra[id] ?? 0) + delta))
  const extra = { ...p.extra }
  if (n) extra[id] = n
  else delete extra[id]
  return { ...p, extra }
}

const storageKey = (id: string) => `vantage.print.v1.${id}`

export function loadPrefs(id: string): PrintPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey(id)) ?? 'null') as Partial<PrintPrefs> | null
    const edits: PrintEdits = {}
    for (const [k, v] of Object.entries(raw?.edits ?? {})) {
      if (v && typeof v.from === 'string' && typeof v.to === 'string') edits[k] = v
    }
    const extra: PrintPrefs['extra'] = {}
    for (const b of EXTRA_ROW_BLOCKS) {
      const n = Number(raw?.extra?.[b])
      if (Number.isInteger(n) && n > 0) extra[b] = Math.min(n, MAX_EXTRA_ROWS)
    }
    return { layout: normalizeLayout(raw?.layout), edits, extra, lined: raw?.lined !== false }
  } catch {
    return { ...DEFAULT_PREFS, layout: clone(DEFAULT_LAYOUT) }
  }
}

export function savePrefs(id: string, prefs: PrintPrefs): void {
  try {
    if (isDefaultPrefs(prefs)) localStorage.removeItem(storageKey(id))
    else localStorage.setItem(storageKey(id), JSON.stringify(prefs))
  } catch {
    /* переполненное хранилище — правки просто не запомнятся */
  }
}

/* ---------- перенос на следующую страницу ---------- */

/** Что не влезло на первую страницу: сколько строк блока осталось на ней, и блоки, ушедшие целиком */
export interface Spill {
  keep: Partial<Record<BlockId, number>>
  whole: BlockId[]
}

export const NO_SPILL: Spill = { keep: {}, whole: [] }

export const hasSpill = (s: Spill) => s.whole.length > 0 || Object.keys(s.keep).length > 0
