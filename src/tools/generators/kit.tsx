/**
 * Общие части генераторов имён: бросок с закреплением, фильтрами и «похожими», строки результатов,
 * «Мой список имён», горячие клавиши. Ими пользуются страница генератора и окно выбора имени.
 */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { BookmarkCheck, BookmarkPlus, History, Pin, Sparkles, X } from 'lucide-react'
import { generateNames, type GenderChoice, type Generated, type LengthChoice } from '../../api/namegen'

/** Сколько вариантов за бросок: десять — помещаются на экран без прокрутки */
export const BATCH_SIZE = 10
export const HISTORY_SIZE = 6

export const GENDERS: { key: GenderChoice; label: string }[] = [
  { key: 'm', label: 'Мужские' },
  { key: 'f', label: 'Женские' },
  { key: 'any', label: 'Любые' },
]

export const LENGTHS: { key: LengthChoice; label: string }[] = [
  { key: 'any', label: 'Любая' },
  { key: 'short', label: 'Короткие' },
  { key: 'medium', label: 'Средние' },
  { key: 'long', label: 'Длинные' },
]

/* ---------- мелочи ---------- */

/** Последний запрос побеждает: ответы на устаревшие запросы отбрасываются */
export function useLatest() {
  const n = useRef(0)
  return () => {
    const my = ++n.current
    return () => my === n.current
  }
}

export function pushHistory<T>(list: T[], item: T): T[] {
  return [item, ...list].slice(0, HISTORY_SIZE)
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // старые браузеры / http: через временное поле
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

/** Копирование с коротким «Скопировано» */
export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null)
  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(null), 1500)
    return () => window.clearTimeout(t)
  }, [copied])
  const copy = (text: string, label = 'Скопировано') => {
    void writeClipboard(text).then((ok) => setCopied(ok ? label : 'Не удалось скопировать'))
  }
  /** Показать своё сообщение в той же строке */
  const say = (text: string) => setCopied(text)
  return { copied, copy, say }
}

export function CopiedNote({ text }: { text: string | null }) {
  return (
    <p className="gen-status" role="status" aria-live="polite">
      {text && <span className="it-added">{text}</span>}
    </p>
  )
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { key: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <span className="it-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.key} type="button" role="radio" aria-checked={value === o.key} className={value === o.key ? 'is-on' : ''} onClick={() => onChange(o.key)}>
          {o.label}
        </button>
      ))}
    </span>
  )
}

export function HistoryList<T>({ items, label, onPick }: { items: T[]; label: (x: T) => string; onPick: (x: T) => void }) {
  if (!items.length) return null
  return (
    <div className="gen-history">
      <h3 className="gen-history-title">
        <History aria-hidden="true" /> Недавние
      </h3>
      <ul>
        {items.map((x, i) => (
          <li key={i}>
            <button type="button" className="gen-history-item" onClick={() => onPick(x)} title="Вернуть этот результат">
              {label(x)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ---------- «Мой список имён»: находки, которые не хочется потерять ---------- */

export interface SavedName {
  text: string
  /** генератор, из которого имя */
  gen: string
  genTitle: string
  at: string
}

const SAVED_KEY = 'vantage.generators.saved'
const SAVED_MAX = 300

function readSaved(): SavedName[] {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is SavedName => !!x && typeof x.text === 'string' && typeof x.gen === 'string') : []
  } catch {
    return []
  }
}

let saved: SavedName[] = typeof localStorage === 'undefined' ? [] : readSaved()
const savedListeners = new Set<() => void>()

function setSaved(next: SavedName[]) {
  saved = next.slice(0, SAVED_MAX)
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(saved))
  } catch {
    // без хранилища — список живёт до перезагрузки
  }
  savedListeners.forEach((l) => l())
}

// другая вкладка изменила список — подтянуть
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== SAVED_KEY) return
    saved = readSaved()
    savedListeners.forEach((l) => l())
  })
}

const subscribeSaved = (l: () => void) => {
  savedListeners.add(l)
  return () => savedListeners.delete(l)
}

export function useSavedNames(): SavedName[] {
  return useSyncExternalStore(subscribeSaved, () => saved, () => saved)
}

export const isSaved = (list: SavedName[], text: string) => list.some((s) => s.text === text)

export function toggleSaved(text: string, gen: string, genTitle: string) {
  setSaved(isSaved(saved, text) ? saved.filter((s) => s.text !== text) : [{ text, gen, genTitle, at: new Date().toISOString() }, ...saved])
}

export const removeSaved = (text: string) => setSaved(saved.filter((s) => s.text !== text))
export const clearSaved = () => setSaved([])

/* ---------- бросок имён ---------- */

export interface RollOpts {
  gender: GenderChoice
  family: boolean
  length: LengthChoice
  /** первая буква главного слова */
  starts: string
  /** «ещё похожих на это» */
  like: string
  /** выдуманные имена латиницей */
  latin: boolean
}

export const DEFAULT_OPTS: RollOpts = { gender: 'any', family: true, length: 'any', starts: '', like: '', latin: false }

const LATIN_KEY = 'vtt.namegen.latin'

/** Латиница запоминается: кто пишет имена латиницей, хочет её во всех генераторах */
function readLatin(): boolean {
  try {
    return localStorage.getItem(LATIN_KEY) === '1'
  } catch {
    return false
  }
}

function writeLatin(on: boolean) {
  try {
    if (on) localStorage.setItem(LATIN_KEY, '1')
    else localStorage.removeItem(LATIN_KEY)
  } catch {
    /* приватный режим — просто не запомним */
  }
}

export interface NameBatch {
  items: Generated[]
  /** зерно запроса — для ссылки; null, если в списке есть закреплённые (их зерном не повторить) */
  seed: number | null
  opts: RollOpts
}

/**
 * Список из десяти вариантов: «Ещё» перебрасывает всё, кроме закреплённых (они остаются на своих
 * местах), смена настроек — тоже. Прошлые списки уходят в историю.
 */
export function useNameRoll(genId: string | null, initial: Partial<RollOpts> = {}) {
  const [opts, setOpts] = useState<RollOpts>({ ...DEFAULT_OPTS, latin: readLatin(), ...initial })
  const [pinned, setPinned] = useState<string[]>([])
  const [batch, setBatch] = useState<NameBatch | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [history, setHistory] = useState<NameBatch[]>([])
  const latest = useLatest()
  const now = useRef({ batch, pinned, opts })
  now.current = { batch, pinned, opts }

  /** fresh — с чистого листа: без закреплённых и без записи в историю */
  const run = (next: RollOpts = now.current.opts, { seed, fresh = false }: { seed?: number; fresh?: boolean } = {}) => {
    if (!genId) return
    const cur = fresh ? null : now.current.batch
    const pins = fresh ? [] : now.current.pinned
    const kept = cur ? cur.items.filter((n) => pins.includes(n.text)) : []
    const count = BATCH_SIZE - kept.length
    if (count < 1) return
    const isLatest = latest()
    setBusy(true)
    setFailed(false)
    generateNames(genId, { count, ...next, exclude: kept.map((n) => n.text), seed }).then(
      (r) => {
        if (!isLatest()) return
        const incoming = [...r.items]
        // закреплённые стоят где стояли, новые заполняют остальные места
        const items = kept.length && cur ? cur.items.flatMap((n) => (pins.includes(n.text) ? [n] : incoming.length ? [incoming.shift()!] : [])) : incoming.splice(0)
        items.push(...incoming)
        if (cur) setHistory((h) => pushHistory(h, cur))
        setBatch({ items, seed: kept.length ? null : r.seed, opts: next })
        setBusy(false)
      },
      () => {
        if (!isLatest()) return
        setFailed(true)
        setBusy(false)
      },
    )
  }

  /** Поменять настройки и сразу перебросить */
  const change = (patch: Partial<RollOpts>) => {
    const next = { ...now.current.opts, ...patch }
    setOpts(next)
    run(next)
  }

  const togglePin = (text: string) => setPinned((p) => (p.includes(text) ? p.filter((x) => x !== text) : [...p, text]))

  const pickHistory = (b: NameBatch) => {
    setHistory((h) => (batch ? pushHistory(h.filter((x) => x !== b), batch) : h.filter((x) => x !== b)))
    setBatch(b)
    setPinned([])
  }

  /** Новый генератор: всё с нуля */
  const reset = (next: RollOpts = now.current.opts, seed?: number) => {
    setBatch(null)
    setHistory([])
    setPinned([])
    setOpts(next)
    run(next, { seed, fresh: true })
  }

  /** Показать готовый список (из ссылки) без запроса */
  const show = (items: Generated[]) => {
    setBatch({ items, seed: null, opts: now.current.opts })
    setHistory([])
    setPinned([])
  }

  const items = batch?.items ?? []
  const pinnedHere = items.filter((n) => pinned.includes(n.text)).map((n) => n.text)
  return { opts, change, run, reset, show, batch, items, busy, failed, history, pickHistory, pinned: pinnedHere, togglePin }
}

export type NameRoll = ReturnType<typeof useNameRoll>

/* ---------- строки результатов ---------- */

/**
 * Десять строк: номер, имя, пол; справа — закрепить, похожие, в мой список.
 * Нажатие на саму строку — onMain (скопировать на странице, выбрать в окне).
 */
export function NameRows({
  roll,
  onMain,
  mainTitle,
  source,
}: {
  roll: NameRoll
  onMain: (n: Generated, i: number) => void
  mainTitle: string
  /** откуда имена — для «Моего списка» */
  source: { id: string; title: string }
}) {
  const savedList = useSavedNames()
  const like = roll.opts.like
  const steady = useSteadyHeight<HTMLUListElement>(source.id, roll.items)
  return (
    <>
      {like && (
        <p className="gen-like">
          <Sparkles aria-hidden="true" /> Похожие на <b>«{like}»</b>
          <button type="button" className="gen-like-off" onClick={() => roll.change({ like: '' })} title="Снова любые" aria-label="Убрать «похожие»">
            <X aria-hidden="true" />
          </button>
        </p>
      )}
      <ul ref={steady.ref} style={steady.style} className={`gen-names${roll.busy ? ' is-busy' : ''}`} aria-busy={roll.busy}>
        {roll.items.map((n, i) => {
          const pin = roll.pinned.includes(n.text)
          const kept = isSaved(savedList, n.text)
          return (
            <li key={`${n.text}-${i}`} className={pin ? 'is-pinned' : undefined}>
              <button type="button" className="gen-name" onClick={() => onMain(n, i)} title={mainTitle}>
                <span className="gen-name-given">{n.text}</span>
                {n.sex && (
                  <span className="gen-name-sex" aria-label={n.sex === 'm' ? 'мужское' : 'женское'}>
                    {n.sex === 'm' ? '♂' : '♀'}
                  </span>
                )}
              </button>
              <span className="gen-name-acts">
                <button
                  type="button"
                  className={`gen-act${pin ? ' is-on' : ''}`}
                  aria-pressed={pin}
                  onClick={() => roll.togglePin(n.text)}
                  title={pin ? 'Открепить' : 'Закрепить: останется при «Ещё»'}
                  aria-label={pin ? `Открепить «${n.text}»` : `Закрепить «${n.text}»`}
                >
                  <Pin aria-hidden="true" />
                </button>
                <button type="button" className="gen-act" onClick={() => roll.change({ like: n.text })} title="Ещё похожих на это" aria-label={`Ещё похожих на «${n.text}»`}>
                  <Sparkles aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={`gen-act${kept ? ' is-on' : ''}`}
                  aria-pressed={kept}
                  onClick={() => toggleSaved(n.text, source.id, source.title)}
                  title={kept ? 'Убрать из моего списка' : 'В мой список имён'}
                  aria-label={kept ? `Убрать «${n.text}» из моего списка` : `«${n.text}» в мой список`}
                >
                  {kept ? <BookmarkCheck aria-hidden="true" /> : <BookmarkPlus aria-hidden="true" />}
                </button>
              </span>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/**
 * Высота списка не уменьшается между бросками одного генератора: длинное имя в две строки
 * не сдвигает кнопку «Ещё», и её можно жать подряд, не целясь заново.
 * Новый генератор или новая ширина окна — мерить заново.
 */
function useSteadyHeight<T extends HTMLElement>(scope: string, deps: unknown) {
  const ref = useRef<T>(null)
  const [max, setMax] = useState<{ scope: string; h: number }>({ scope, h: 0 })
  const h = max.scope === scope ? max.h : 0
  useLayoutEffect(() => {
    const now = ref.current?.offsetHeight ?? 0
    if (now > h) setMax({ scope, h: now })
  }, [scope, deps, h])
  useEffect(() => {
    const reset = () => setMax({ scope, h: 0 })
    window.addEventListener('resize', reset)
    return () => window.removeEventListener('resize', reset)
  }, [scope])
  return { ref, style: h ? { minHeight: h } : undefined }
}

/** Фильтры по главному слову: длина и первая буква */
export function NameFilters({ roll }: { roll: NameRoll }) {
  const [letter, setLetter] = useState(roll.opts.starts)
  useEffect(() => setLetter(roll.opts.starts), [roll.opts.starts])
  return (
    <>
      <Seg value={roll.opts.length} options={LENGTHS} label="Длина" onChange={(length) => roll.change({ length })} />
      <label className="gen-letter" title="Первая буква — пусто, чтобы любая">
        <span>На букву</span>
        <input
          value={letter}
          maxLength={1}
          placeholder="—"
          aria-label="Первая буква"
          onChange={(e) => {
            const v = e.target.value.replace(/[^А-Яа-яЁёA-Za-z]/g, '').slice(0, 1).toUpperCase()
            setLetter(v)
            if (v !== roll.opts.starts) roll.change({ starts: v })
          }}
        />
        {letter && (
          <button type="button" className="gen-letter-off" onClick={() => (setLetter(''), roll.change({ starts: '' }))} aria-label="Любая буква">
            <X aria-hidden="true" />
          </button>
        )}
      </label>
    </>
  )
}

/** Галочка «Латиницей» — у генераторов, которые выдумывают имена */
export function LatinCheck({ roll }: { roll: NameRoll }) {
  return (
    <label className="gen-check" title="Выдуманные имена латиницей: Skiatrax вместо Скиатракс. Титулы и прозвища остаются русскими">
      <input
        type="checkbox"
        checked={roll.opts.latin}
        onChange={(e) => {
          writeLatin(e.target.checked)
          roll.change({ latin: e.target.checked })
        }}
      />
      Латиницей
    </label>
  )
}

/** Мало нашлось: подсказать ослабить фильтры */
export function ShortNote({ roll }: { roll: NameRoll }) {
  const o = roll.batch?.opts
  if (!roll.batch || roll.busy || roll.items.length >= BATCH_SIZE || !o || (o.length === 'any' && !o.starts)) return null
  return <p className="it-note gen-short">{roll.items.length ? `Нашлось только ${roll.items.length}` : 'Ничего не нашлось'} — попробуйте другую букву или длину.</p>
}

/* ---------- горячие клавиши ---------- */

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')

/**
 * Пробел — «Ещё», 1…9 и 0 — строка с этим номером. Не мешают вводу текста; пробел на обычной
 * кнопке нажимает её саму, как и положено.
 */
export function useRollHotkeys(on: { roll: () => void; row: (i: number) => void }, active = true, root?: RefObject<HTMLElement | null>) {
  const ref = useRef(on)
  ref.current = on
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return
      const box = root?.current
      if (box && e.target instanceof Node && e.target !== document.body && !box.contains(e.target)) return
      if (e.key === ' ' || e.code === 'Space') {
        const t = e.target
        if (t instanceof HTMLElement && t.closest('button, a') && !t.closest('.gen-name')) return
        e.preventDefault()
        if (!e.repeat) ref.current.roll()
        return
      }
      if (/^[0-9]$/.test(e.key) && !e.repeat) {
        e.preventDefault()
        ref.current.row(e.key === '0' ? 9 : Number(e.key) - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, root])
}

export function HotkeysNote({ row }: { row: string }) {
  return (
    <span className="it-note gen-keys">
      <kbd>Пробел</kbd> ещё · <kbd>1</kbd>…<kbd>0</kbd> {row}
    </span>
  )
}
