/**
 * Общие части генераторов имён: бросок с «похожими», «Назад» и «Вперёд», строки результатов, настройки,
 * отложенные имена, пробел. Ими пользуются страница генератора и окно выбора имени.
 */
import { cx } from '../../ui/kit/cx'
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { BookmarkCheck, BookmarkPlus, Check, Sparkles } from 'lucide-react'
import { generateNames, type GenderChoice, type Generated, type GeneratorMeta, type LengthChoice } from '../../api/namegen'
import { readJson, readString, removeKey, writeJson, writeString } from '../../lib/storage'
import { Checkbox, CloseButton, IconButton, TextField } from '../../ui/kit'
import { MoreOptions, Opt } from './options'

/** Сколько вариантов за бросок: десять — помещаются на экран без прокрутки */
export const BATCH_SIZE = 10
export const HISTORY_SIZE = 20

export const GENDERS: { value: GenderChoice; label: string }[] = [
  { value: 'any', label: 'Любой пол' },
  { value: 'm', label: 'Мужские' },
  { value: 'f', label: 'Женские' },
]

export const LENGTHS: { value: LengthChoice; label: string }[] = [
  { value: 'any', label: 'Любая' },
  { value: 'short', label: 'Короткие' },
  { value: 'medium', label: 'Средние' },
  { value: 'long', label: 'Длинные' },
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

/**
 * Броски по порядку: «Назад» и «Вперёд», как в браузере. Новый бросок после «Назад» отбрасывает то, что было впереди.
 */
export function useTrail<T>() {
  const [{ list, at }, set] = useState<{ list: T[]; at: number }>({ list: [], at: -1 })
  const go = (to: number) => {
    set({ list, at: to })
    return list[to]
  }
  return {
    cur: at < 0 ? null : list[at],
    list,
    push: (x: T) =>
      set((t) => {
        const next = [...t.list.slice(0, t.at + 1), x].slice(-HISTORY_SIZE)
        return { list: next, at: next.length - 1 }
      }),
    clear: () => set({ list: [], at: -1 }),
    back: at > 0 ? () => go(at - 1) : undefined,
    forward: at < list.length - 1 ? () => go(at + 1) : undefined,
  }
}

/* ---------- отложенные имена ---------- */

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
  const v = readJson(SAVED_KEY)
  return Array.isArray(v) ? v.filter((x): x is SavedName => !!x && typeof x.text === 'string' && typeof x.gen === 'string') : []
}

let saved: SavedName[] = typeof localStorage === 'undefined' ? [] : readSaved()
const savedListeners = new Set<() => void>()

function setSaved(next: SavedName[]) {
  saved = next.slice(0, SAVED_MAX)
  writeJson(SAVED_KEY, saved)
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
  return useSyncExternalStore(
    subscribeSaved,
    () => saved,
    () => saved,
  )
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
  return readString(LATIN_KEY) === '1'
}

function writeLatin(on: boolean) {
  if (on) writeString(LATIN_KEY, '1')
  else removeKey(LATIN_KEY)
}

export interface NameBatch {
  items: Generated[]
  /** зерно запроса — для ссылки; null — список пришёл готовым */
  seed: number | null
  opts: RollOpts
}

/** Десять вариантов: «Ещё» и смена настроек бросают заново, прошлые списки возвращает «Назад» */
export function useNameRoll(genId: string | null, initial: Partial<RollOpts> = {}) {
  const [opts, setOpts] = useState<RollOpts>({ ...DEFAULT_OPTS, latin: readLatin(), ...initial })
  const trail = useTrail<NameBatch>()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const latest = useLatest()
  const optsRef = useRef(opts)
  optsRef.current = opts

  const run = (next: RollOpts = optsRef.current, seed?: number) => {
    if (!genId) return
    const isLatest = latest()
    setBusy(true)
    setFailed(false)
    generateNames(genId, { count: BATCH_SIZE, ...next, seed }).then(
      (r) => {
        if (!isLatest()) return
        trail.push({ items: r.items, seed: r.seed, opts: next })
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
    const next = { ...optsRef.current, ...patch }
    if (patch.latin !== undefined) writeLatin(patch.latin)
    setOpts(next)
    run(next)
  }

  /** Новый генератор: всё с нуля */
  const reset = (next: RollOpts = optsRef.current, seed?: number) => {
    trail.clear()
    setOpts(next)
    run(next, seed)
  }

  /** Показать готовый список (из ссылки) без запроса */
  const show = (items: Generated[]) => {
    trail.clear()
    trail.push({ items, seed: null, opts: optsRef.current })
  }

  /** прошлый список — вместе с настройками, с которыми он брошен */
  const step = (move: (() => NameBatch) | undefined) =>
    move &&
    (() => {
      latest()
      setBusy(false)
      setFailed(false)
      setOpts(move().opts)
    })

  const batch = trail.cur
  return { opts, change, run, reset, show, batch, items: batch?.items ?? [], busy, failed, back: step(trail.back), forward: step(trail.forward) }
}

export type NameRoll = ReturnType<typeof useNameRoll>

/* ---------- строки результатов ---------- */

/** слух, примета, девиз — предложение: обычным шрифтом, капителью его тяжело читать */
const SENTENCE = /[.!?…]$/

/** Десять имён; нажатие на имя — onMain (скопировать на странице, выбрать в окне), справа — похожие и «отложить» */
export function NameRows({
  roll,
  onMain,
  mainTitle,
  source,
  copied,
}: {
  roll: NameRoll
  onMain: (n: Generated) => void
  mainTitle: string
  /** откуда имена — для отложенных */
  source: { id: string; title: string }
  /** только что скопированное имя */
  copied?: string | null
}) {
  const savedList = useSavedNames()
  const like = roll.opts.like
  const short = roll.items.length < BATCH_SIZE && !roll.busy && !!roll.batch && (roll.batch.opts.length !== 'any' || !!roll.batch.opts.starts)
  return (
    <>
      {like && (
        <p className="gen-like">
          Похожие на <b>«{like}»</b>
          <CloseButton size="sm" label="Снова любые" onClick={() => roll.change({ like: '' })} />
        </p>
      )}
      <ul className={`gen-names${roll.busy ? ' is-busy' : ''}`} aria-busy={roll.busy}>
        {roll.items.map((n, i) => {
          const kept = isSaved(savedList, n.text)
          return (
            <li key={`${n.text}-${i}`}>
              <button type="button" className="gen-name" onClick={() => onMain(n)} title={mainTitle}>
                <span className={cx('gen-name-given', SENTENCE.test(n.text) && 'is-text')}>{n.text}</span>
                {copied === n.text ? (
                  <Check className="gen-name-done" aria-hidden="true" />
                ) : (
                  n.sex && (
                    <span className="gen-name-sex" aria-label={n.sex === 'm' ? 'мужское' : 'женское'}>
                      {n.sex === 'm' ? '♂' : '♀'}
                    </span>
                  )
                )}
              </button>
              <span className="gen-name-acts">
                <IconButton shape="bare" onClick={() => roll.change({ like: n.text })} title="Ещё похожих" label={`Ещё похожих на «${n.text}»`}>
                  <Sparkles aria-hidden="true" />
                </IconButton>
                <IconButton
                  shape="bare"
                  on={kept}
                  onClick={() => toggleSaved(n.text, source.id, source.title)}
                  title={kept ? 'Убрать из отложенных' : 'Отложить'}
                  label={kept ? `Убрать «${n.text}» из отложенных` : `Отложить «${n.text}»`}
                >
                  {kept ? <BookmarkCheck aria-hidden="true" /> : <BookmarkPlus aria-hidden="true" />}
                </IconButton>
              </span>
            </li>
          )
        })}
      </ul>
      {short && <p className="gen-short">{roll.items.length ? `Нашлось только ${roll.items.length}` : 'Ничего не нашлось'} — смените букву или длину.</p>}
    </>
  )
}

/* ---------- настройки имён ---------- */

/** Настройки имени: пол — на виду, остальное (фамилия, длина, буква, латиница) — под кнопкой */
export function NameOptions({ def, roll }: { def: GeneratorMeta; roll: NameRoll }) {
  const o = roll.opts
  const [letter, setLetter] = useState(o.starts)
  useEffect(() => setLetter(o.starts), [o.starts])
  const changed = Number(o.length !== 'any') + Number(!!o.starts) + Number(!!def.family_label && !o.family) + Number(!!def.latin && o.latin)
  return (
    <>
      {def.gendered && <Opt label="Пол" value={o.gender} options={GENDERS} plain={o.gender === 'any'} onChange={(gender) => roll.change({ gender })} />}
      <MoreOptions count={changed}>
        <Opt row label="Длина" value={o.length} options={LENGTHS} plain={o.length === 'any'} onChange={(length) => roll.change({ length })} />
        <TextField
          look="plain"
          size="sm"
          className="gen-letter"
          label="На букву"
          value={letter}
          maxLength={1}
          placeholder="—"
          onChange={(e) => {
            const v = e.target.value
              .replace(/[^А-Яа-яЁёA-Za-z]/g, '')
              .slice(0, 1)
              .toUpperCase()
            setLetter(v)
            if (v !== o.starts) roll.change({ starts: v })
          }}
        />
        {def.family_label && (
          <Checkbox row checked={o.family} onChange={(family) => roll.change({ family })}>
            {def.family_label}
          </Checkbox>
        )}
        {def.latin && (
          <Checkbox row checked={o.latin} onChange={(latin) => roll.change({ latin })}>
            Латиницей
          </Checkbox>
        )}
      </MoreOptions>
    </>
  )
}

/* ---------- горячие клавиши ---------- */

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')

/** Пробел — «Ещё». Не мешает вводу текста; на кнопке, выбранной с клавиатуры, пробел нажимает её саму, как и положено */
export function useRollKey(roll: () => void, root?: RefObject<HTMLElement | null>) {
  const ref = useRef(roll)
  ref.current = roll
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return
      if (e.key !== ' ' && e.code !== 'Space') return
      const box = root?.current
      const t = e.target
      if (box && t instanceof Node && t !== document.body && !box.contains(t)) return
      if (t instanceof HTMLElement && t.closest(box ? 'button, a' : 'button, a, [role="dialog"]') && !t.closest('.gen-name')) {
        // кнопка, нажатая мышью (замок, слово настройки), держит фокус, но пробел остаётся «Ещё»; с клавиатуры пробел нажимает её саму
        if (box || t !== clicked || !t.closest('.gen-layout') || t.closest('[role="dialog"]')) return
        t.blur()
      }
      e.preventDefault()
      if (!e.repeat) ref.current()
    }
    // чем выбрана кнопка: нажатая мышью помнится, пока фокус не уйдёт с неё клавишей
    let clicked: Element | null = null
    const onDown = (e: PointerEvent) => {
      clicked = e.target instanceof Element ? e.target.closest('button, a') : null
    }
    const onMove = (e: KeyboardEvent) => {
      if (e.key === 'Tab') clicked = null
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keydown', onMove, true)
    window.addEventListener('pointerdown', onDown, true)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keydown', onMove, true)
      window.removeEventListener('pointerdown', onDown, true)
    }
  }, [root])
}
