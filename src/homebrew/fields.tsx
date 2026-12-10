/**
 * Поля форм «Своего»: общие для всех видов записей (HomebrewEditPage, OriginForms).
 */
import { useState } from 'react'
import type { DragEvent, ReactNode } from 'react'
import { ImagePlus, Loader2, Plus, Trash2, X } from 'lucide-react'
import { uploadMedia, type HomebrewTrait } from '../api'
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

/**
 * Картинка записи: клик — галерея Vantage (поиск по всем картинкам сайта, свои загрузки),
 * файл можно бросить прямо на поле. query — с чего начать поиск (название записи).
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
  /** square — портрет статблока; cover — обложка книги; banner — широкий баннер мира */
  shape?: 'square' | 'cover' | 'banner'
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [error, setError] = useState<string | null>(null)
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
  return (
    <div className={`hb-image is-${shape}${over ? ' is-over' : ''}`}>
      <button
        type="button"
        className="hb-image-btn"
        onClick={() => setOpen(true)}
        title={value ? 'Сменить картинку' : 'Выбрать картинку из галереи или загрузить свою'}
        disabled={busy}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => void drop(e)}
      >
        {busy ? (
          <Loader2 className="it-spin" aria-hidden="true" />
        ) : value ? (
          <Img src={value} alt="" />
        ) : (
          <span className="hb-image-empty">
            <ImagePlus aria-hidden="true" />
            <small>{label}</small>
          </span>
        )}
      </button>
      {value && (
        <button type="button" className="it-icon-btn hb-image-clear" onClick={() => onChange(null)} title="Убрать картинку" aria-label="Убрать картинку">
          <X aria-hidden="true" />
        </button>
      )}
      {error && <small className="hb-image-err">{error}</small>}
      {open && <ImageGallery value={value} query={query} onPick={onChange} onClose={() => setOpen(false)} />}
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
