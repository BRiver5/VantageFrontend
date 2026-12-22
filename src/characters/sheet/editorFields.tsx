/**
 * Редактор листа: общие поля — картинка ссылкой или файлом и опыт с таблицей развития.
 */
import { useRef, useState } from 'react'
import {
  BookOpen,
  ImagePlus,
  Trash2,
} from 'lucide-react'
import { imageFileToDataUrl } from '../../create/flavor'
import { EdField } from '../editorFields'
import { XP_TABLE, fmtXp } from './editorData'
import { useDismiss } from '../../input/useDismiss'
import { Button, IconButton, TextField } from '../../ui/kit'

/** Картинка ссылкой или файлом с устройства (файл ужимается и встраивается в лист) */
export function ImageSource({
  label,
  value,
  maxSide,
  onChange,
}: {
  label: string
  value: string | null
  maxSide: number
  onChange: (next: string | null) => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const embedded = !!value?.startsWith('data:')
  const take = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    try {
      onChange(await imageFileToDataUrl(file, maxSide))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить картинку')
    }
  }
  return (
    <EdField label={label} wide hint={embedded ? 'загружено с устройства' : undefined}>
      <span className="ed-img-src">
        <TextField
          look="plain"
          size="sm"
          value={embedded ? '' : (value ?? '')}
          placeholder={embedded ? 'вставьте ссылку, чтобы заменить' : 'https://…'}
          onChange={(e) => onChange(e.target.value.trim() || null)}
        />
        <Button variant="frame" size="sm" onClick={() => fileRef.current?.click()}>
          <ImagePlus aria-hidden="true" /> файл
        </Button>
        {value && (
          <IconButton danger label="Убрать картинку" onClick={() => onChange(null)} title="Убрать">
            <Trash2 aria-hidden="true" />
          </IconButton>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            void take(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </span>
      {error && <span className="ed-error">{error}</span>}
    </EdField>
  )
}

/**
 * Опыт — просто число. Рядом — таблица развития: какой уровень даёт этот опыт.
 * Уровень героя она не меняет; клик по строке лишь вписывает порог опыта.
 */
export function XpField({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [open, setOpen] = useState(false)
  const byXp = XP_TABLE.findLastIndex((x) => value >= x) + 1
  const ref = useRef<HTMLDivElement>(null)
  // клик мимо таблицы закрывает её
  useDismiss(
    (t) => !!ref.current?.parentElement?.contains(t),
    () => setOpen(false),
    { enabled: open, on: 'mousedown', escape: false },
  )
  return (
    <EdField label="Опыт" hint={`по опыту — ${byXp} ур.`} className="ed-xp-field">
      <span className="ed-img-src">
        <TextField
          look="plain"
          size="sm"
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(Math.max(0, parseInt(e.target.value.replace(/\D/g, ''), 10) || 0))}
          aria-label="Опыт"
        />
        <Button variant="frame" size="sm" className={open ? 'is-on' : undefined} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <BookOpen aria-hidden="true" /> таблица
        </Button>
      </span>
      {open && (
        <div className="ed-xp" ref={ref}>
          <div className="ed-xp-row ed-xp-head">
            <span>Опыт</span>
            <span>Уровень</span>
          </div>
          {XP_TABLE.map((xp, i) => (
            <button
              key={xp}
              type="button"
              className={`ed-xp-row${i + 1 === byXp ? ' is-on' : ''}`}
              onClick={() => onChange(xp)}
              title="Вписать этот порог опыта"
            >
              <span>{fmtXp(xp)}</span>
              <span>{i + 1}</span>
            </button>
          ))}
        </div>
      )}
    </EdField>
  )
}
