/**
 * Поля форм «Своего»: общие для всех видов записей (HomebrewEditPage, OriginForms).
 */
import { useRef, useState } from 'react'
import type { DragEvent, KeyboardEvent, PointerEvent, ReactNode } from 'react'
import { Crop, ImagePlus, Loader2, Maximize2, Move, Plus, Trash2, X } from 'lucide-react'
import { splitFrame, stripFrame, uploadMedia, withFrame, type ArtFrame, type HomebrewTrait } from '../api'
import { Img } from '../media'
import { ImageGallery } from '../ui/ImageGallery'

export type Setter<T> = (patch: Partial<T>) => void

export function Box({ title, children, wide }: { title?: string; children: ReactNode; wide?: boolean }) {
  return (
    <fieldset className={`hb-box${wide ? ' is-wide' : ''}`}>
      {title && <legend>{title}</legend>}
      {children}
    </fieldset>
  )
}

export function Text({ label, value, onChange, placeholder, wide, max = 200 }: { label: string; value: string | null | undefined; onChange: (v: string) => void; placeholder?: string; wide?: boolean; max?: number }) {
  return (
    <label className={`it-field${wide ? ' is-wide' : ''}`}>
      <span>{label}</span>
      <input value={value ?? ''} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function Num({ label, value, onChange, min, max, step, placeholder }: { label: string; value: number | null | undefined; onChange: (v: number | null) => void; min?: number; max?: number; step?: number; placeholder?: string }) {
  return (
    <label className="it-field">
      <span>{label}</span>
      <input
        type="number"
        inputMode="decimal"
        value={value ?? ''}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
      />
    </label>
  )
}

export function Area({ label, value, onChange, rows = 5, placeholder }: { label: string; value: string | null | undefined; onChange: (v: string) => void; rows?: number; placeholder?: string }) {
  return (
    <label className="it-field is-wide">
      <span>{label}</span>
      <textarea className="hb-area" rows={rows} value={value ?? ''} maxLength={20000} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="hb-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  )
}

export function Select<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <label className="it-field">
      <span>{label}</span>
      <select className="hb-select" value={String(value)} onChange={(e) => onChange(options.find((o) => String(o.value) === e.target.value)!.value)}>
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Список через запятую ⇄ массив */
export function ListText({ label, value, onChange, placeholder }: { label: string; value: string[] | null | undefined; onChange: (v: string[]) => void; placeholder?: string }) {
  const [text, setText] = useState((value ?? []).join(', '))
  return (
    <label className="it-field is-wide">
      <span>{label}</span>
      <input
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value)
          onChange(e.target.value.split(',').map((s) => s.trim()).filter(Boolean))
        }}
      />
    </label>
  )
}

/** Форма рамки картинки — те же пропорции, что на странице записи, чтобы кадр в редакторе совпадал с итогом */
export type ImageShape = 'square' | 'cover' | 'banner' | 'art' | 'map'

const DEFAULT_Y: Record<ImageShape, number> = { square: 0, cover: 0, banner: 50, art: 50, map: 50 }

/**
 * Картинка записи: клик — галерея Vantage (поиск по всем картинкам сайта, свои загрузки),
 * файл можно бросить прямо на поле. Картинку можно потянуть мышью или сдвинуть стрелками —
 * так выбирается кадр; «Целиком» показывает её без обрезки. query — с чего начать поиск.
 *
 * Формы: square — портрет статблока, cover — обложка книги, banner — баннер мира,
 * art — арт главы или страницы, map — карта (всегда целиком).
 */
export function ImagePicker({
  value,
  onChange,
  query,
  shape = 'square',
  label = 'Картинка',
}: {
  value: string | null | undefined
  onChange: (v: string | null) => void
  query?: string
  shape?: ImageShape
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // кадр, пока картинку тянут: в запись уходит, только когда отпустили
  const [live, setLive] = useState<ArtFrame | null>(null)
  const [movable, setMovable] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ px: number; py: number; from: ArtFrame; ox: number; oy: number; moved: boolean } | null>(null)
  const dragged = useRef(false)

  const { src, frame } = splitFrame(value)
  const isMap = shape === 'map'
  const cur: ArtFrame = live ?? frame ?? { x: 50, y: DEFAULT_Y[shape], whole: isMap }
  const whole = isMap || cur.whole

  /** На сколько пикселей картинка вылезает за рамку при обрезке */
  const overflow = () => {
    const img = btn.current?.querySelector('img')
    if (!img || !img.naturalWidth || !img.naturalHeight) return null
    const bw = img.clientWidth
    const bh = img.clientHeight
    const k = Math.max(bw / img.naturalWidth, bh / img.naturalHeight)
    return { ox: img.naturalWidth * k - bw, oy: img.naturalHeight * k - bh }
  }
  const measure = () => {
    const o = overflow()
    setMovable(!!o && !whole && (o.ox > 2 || o.oy > 2))
  }
  const commit = (f: ArtFrame) => src && onChange(withFrame(src, f))

  const drop = async (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    const f = e.dataTransfer.files?.[0]
    if (!f) return
    setBusy(true)
    setError(null)
    try {
      onChange((await uploadMedia(f)).url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить')
    } finally {
      setBusy(false)
    }
  }

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    dragged.current = false
    if (!src || whole || e.button !== 0) return
    const o = overflow()
    if (!o || (o.ox <= 2 && o.oy <= 2)) return
    drag.current = { px: e.clientX, py: e.clientY, from: cur, ox: o.ox, oy: o.oy, moved: false }
  }
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.px
    const dy = e.clientY - d.py
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 4) return
      d.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    // тянем картинку вправо — в рамку въезжает её левый край
    const clamp = (v: number) => Math.min(100, Math.max(0, v))
    setLive({
      x: d.ox > 2 ? clamp(d.from.x - (dx / d.ox) * 100) : d.from.x,
      y: d.oy > 2 ? clamp(d.from.y - (dy / d.oy) * 100) : d.from.y,
      whole: false,
    })
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d?.moved) return
    dragged.current = true
    if (live) commit(live)
    setLive(null)
  }
  const keys = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!src || whole) return
    const step = e.shiftKey ? 20 : 5
    const dirs: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
    const dir = dirs[e.key]
    if (!dir) return
    e.preventDefault()
    commit({ x: Math.min(100, Math.max(0, cur.x + dir[0])), y: Math.min(100, Math.max(0, cur.y + dir[1])), whole: false })
  }

  const shown = src ? withFrame(src, live || frame ? cur : null) : null

  return (
    <div className={`hb-image is-${shape}${over ? ' is-over' : ''}${value ? ' has-img' : ''}${live ? ' is-dragging' : ''}${movable ? ' is-movable' : ''}`}>
      <button
        ref={btn}
        type="button"
        className="hb-image-btn"
        onClick={() => {
          if (dragged.current) {
            dragged.current = false
            return
          }
          setOpen(true)
        }}
        title={value ? (whole ? 'Сменить картинку' : 'Клик — сменить картинку, потянуть или стрелки — выбрать кадр') : 'Выбрать картинку из галереи или загрузить свою'}
        disabled={busy}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          drag.current = null
          setLive(null)
        }}
        onPointerEnter={measure}
        onKeyDown={keys}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => void drop(e)}
      >
        {busy ? (
          <Loader2 className="it-spin" aria-hidden="true" />
        ) : shown ? (
          <Img src={shown} alt="" draggable={false} onLoad={measure} />
        ) : (
          <span className="hb-image-empty">
            <ImagePlus aria-hidden="true" />
            <small>{label}</small>
          </span>
        )}
        {movable && !live && (
          <span className="hb-image-hint" aria-hidden="true">
            <Move /> тяните — кадр
          </span>
        )}
      </button>
      {value && src && (
        <span className="hb-image-tools">
          {!isMap && (
            <button
              type="button"
              className={`o-medal${whole ? ' is-on' : ''}`}
              onClick={() => {
                commit({ ...cur, whole: !whole })
                setMovable(false)
              }}
              title={whole ? 'Обрезать по рамке' : 'Показать целиком, без обрезки'}
              aria-label={whole ? 'Обрезать по рамке' : 'Показать целиком'}
              aria-pressed={whole}
            >
              {whole ? <Crop aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
            </button>
          )}
          <button type="button" className="o-medal" onClick={() => setOpen(true)} title="Другая картинка" aria-label="Другая картинка">
            <ImagePlus aria-hidden="true" />
          </button>
          <button type="button" className="o-medal is-danger" onClick={() => onChange(null)} title="Убрать картинку" aria-label="Убрать картинку">
            <X aria-hidden="true" />
          </button>
        </span>
      )}
      {error && <small className="hb-image-err">{error}</small>}
      {open && <ImageGallery value={src ?? null} query={query} onPick={(url) => onChange(stripFrame(url))} onClose={() => setOpen(false)} />}
    </div>
  )
}

/** Приёмы статблока: «Многоатака», «Укус»… */
export function Traits({
  title,
  hint,
  list,
  onChange,
  optional,
}: {
  title: string
  hint: string
  list: HomebrewTrait[]
  onChange: (v: HomebrewTrait[]) => void
  /** пустой раздел свёрнут в кнопку «+ Название»: у большинства монстров реакций и легендарных действий нет */
  optional?: boolean
}) {
  const patch = (i: number, p: Partial<HomebrewTrait>) => onChange(list.map((t, k) => (k === i ? { ...t, ...p } : t)))
  if (optional && !list.length)
    return (
      <button type="button" className="hb-add-section" onClick={() => onChange([{ name: '', description: '' }])}>
        <Plus aria-hidden="true" /> {title}
      </button>
    )
  return (
    <Box title={title} wide>
      {list.map((t, i) => (
        <div key={i} className="hb-trait">
          <input className="hb-trait-name" value={t.name} maxLength={200} placeholder="Название" aria-label="Название" onChange={(e) => patch(i, { name: e.target.value })} />
          <textarea className="hb-area" rows={2} value={t.description} maxLength={20000} placeholder={hint} aria-label="Описание" onChange={(e) => patch(i, { description: e.target.value })} />
          <button type="button" className="it-icon-btn it-remove" onClick={() => onChange(list.filter((_, k) => k !== i))} title="Убрать" aria-label="Убрать">
            <Trash2 aria-hidden="true" />
          </button>
        </div>
      ))}
      <button type="button" className="it-btn hb-add" onClick={() => onChange([...list, { name: '', description: '' }])}>
        <Plus aria-hidden="true" /> Добавить
      </button>
    </Box>
  )
}
