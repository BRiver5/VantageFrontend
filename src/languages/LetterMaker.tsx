/** Конструктор письма: текст → лист каноническим шрифтом письменности → PDF или PNG */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Download, FileImage, Loader2 } from 'lucide-react'
import { FONTS, fontChars, SCRIPT_FONTS, type FontId, type ScriptId } from './fonts'
import { ScriptText } from './ScriptText'
import { forFont } from './scripts'
import { ensureFonts, EXPORT_WIDTH, INKS, PAPERS, renderLetter, toPdf, type LetterOptions, type Paper } from './letter'
import { canvasBlob } from '../lib/canvas'
import { downloadBlob } from '../lib/download'

const SAMPLE =
  'Друг мой, пишу тебе из таверны у старого моста.\nВстретимся на рассвете у северных ворот. Возьми верёвку и факелы, и никому ни слова.'

const PREVIEW_W = 1000
const LIGHT_INKS = new Set(['#d9b45c', '#c9d3e3'])
const MAX = 4000

function Group({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <fieldset className="lw-group">
      <legend>
        <span>{title}</span>
        {aside}
      </legend>
      {children}
    </fieldset>
  )
}

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="lw-seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'is-on' : ''} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  )
}

function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="lw-switch">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="lw-switch-track" aria-hidden="true" />
      <span className="lw-switch-text">
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </label>
  )
}

export function LetterMaker({ script, language }: { script: ScriptId | null; language: string }) {
  const fonts = script ? SCRIPT_FONTS[script] : []
  const [font, setFont] = useState<FontId | null>(fonts[0] ?? null)
  const [text, setText] = useState(SAMPLE)
  const [signature, setSignature] = useState('Элара')
  const [paper, setPaper] = useState<Paper>('parchment')
  const [ink, setInk] = useState(PAPERS.parchment.ink)
  const [size, setSize] = useState<LetterOptions['size']>('a4')
  const [textSize, setTextSize] = useState<LetterOptions['textSize']>('m')
  const [border, setBorder] = useState(true)
  const [seal, setSeal] = useState(true)
  const [translation, setTranslation] = useState(false)
  const [preview, setPreview] = useState<string[]>([])
  const [rendering, setRendering] = useState(false)
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState<'pdf' | 'png' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const opts = useMemo<LetterOptions | null>(
    () => (font ? { font, text, signature, paper, ink, size, textSize, border, seal, translation, language } : null),
    [font, text, signature, paper, ink, size, textSize, border, seal, translation, language],
  )

  // предпросмотр: перерисовать через паузу после правки
  useEffect(() => {
    if (!opts) return
    if (timer.current) clearTimeout(timer.current)
    setRendering(true)
    timer.current = setTimeout(async () => {
      await ensureFonts(opts.font)
      const r = renderLetter(opts, PREVIEW_W)
      setPreview(r.canvases.map((c) => c.toDataURL('image/jpeg', 0.88)))
      setRendering(false)
    }, 160)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [opts])
  useEffect(() => {
    if (page >= preview.length) setPage(Math.max(0, preview.length - 1))
  }, [preview.length, page])

  if (!script || !opts || !font) {
    return (
      <div className="lt-empty">
        <div>
          <b>Письмо на этом языке не написать</b>
          <p>Канонического шрифта у языка нет. Попробуйте язык со своим письмом — например, Эльфийский, Дварфийский или Драконий.</p>
        </div>
      </div>
    )
  }

  const shown = forFont(text, fontChars(FONTS[font]))
  const choosePaper = (p: Paper) => {
    setPaper(p)
    // на тёмном листе тёмные чернила не видны, и наоборот
    if ((p === 'night') !== LIGHT_INKS.has(ink)) setInk(PAPERS[p].ink)
  }
  const fileName = `Письмо — ${language} (${FONTS[font].family})`
  const run = async (kind: 'pdf' | 'png') => {
    setBusy(kind)
    setError(null)
    try {
      await ensureFonts(opts.font)
      const r = renderLetter(opts, EXPORT_WIDTH[size])
      if (kind === 'pdf') {
        downloadBlob(await toPdf(r, fileName), `${fileName}.pdf`)
      } else {
        const c = r.canvases[Math.min(page, r.canvases.length - 1)]
        downloadBlob(await canvasBlob(c), `${fileName}${r.canvases.length > 1 ? ` (${page + 1})` : ''}.png`)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось сохранить письмо')
    } finally {
      setBusy(null)
    }
  }
  const pageLabel = (i: number) => (translation && i === preview.length - 1 ? 'Перевод' : `Лист ${i + 1}`)
  const inkName = INKS.find((i) => i.color === ink)?.label ?? ''

  return (
    <div className="lw">
      <div className="lw-stage">
        <div className={`lw-sheet lw-sheet--${size}${rendering ? ' is-rendering' : ''}`}>
          {preview[page] && <img src={preview[page]} alt={`Письмо: ${pageLabel(page).toLowerCase()}`} />}
        </div>
        <div className="lw-stage-bar">
          {preview.length > 1 ? (
            <div className="lw-pager">
              <button type="button" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Предыдущий лист">
                <ChevronLeft aria-hidden="true" />
              </button>
              <span>
                {pageLabel(page)} <small>из {preview.length}</small>
              </span>
              <button type="button" onClick={() => setPage((p) => Math.min(preview.length - 1, p + 1))} disabled={page >= preview.length - 1} aria-label="Следующий лист">
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
          ) : (
            <span className="lw-stage-meta">{size.toUpperCase()} · один лист</span>
          )}
        </div>
      </div>

      <div className="lw-panel">
        <Group title="Текст" aside={<small className="lw-count">{text.length} / {MAX}</small>}>
          <textarea className="lw-input lw-textarea" value={text} onChange={(e) => setText(e.target.value)} rows={6} maxLength={MAX} placeholder="Пишите по-русски — письмо запишется знаками языка" aria-label="Текст письма" />
          {text.trim() && (
            <p className="lw-key">
              <span>Звучит как</span> {shown.text.slice(0, 140)}
              {shown.text.length > 140 ? '…' : ''}
            </p>
          )}
          {shown.dropped && <p className="lw-warn">Знаков для «{shown.dropped}» в шрифте нет — они пропущены.</p>}
          <label className="lw-field">
            <span>Подпись</span>
            <input className="lw-input" value={signature} onChange={(e) => setSignature(e.target.value)} maxLength={60} placeholder="Имя отправителя" />
          </label>
        </Group>

        {fonts.length > 1 && (
          <Group title="Начертание">
            <div className="lw-fonts" role="radiogroup" aria-label="Начертание">
              {fonts.map((id) => (
                <button key={id} type="button" role="radio" aria-checked={font === id} className={`lw-font${font === id ? ' is-on' : ''}`} onClick={() => setFont(id)} title={FONTS[id].origin}>
                  <span aria-hidden="true">
                    <ScriptText font={id} text="abc" height={20} />
                  </span>
                  {FONTS[id].title}
                </button>
              ))}
            </div>
          </Group>
        )}

        <Group title="Бумага и чернила" aside={<small className="lw-count">{PAPERS[paper].label} · {inkName.toLowerCase()}</small>}>
          <div className="lw-papers" role="radiogroup" aria-label="Бумага">
            {(Object.keys(PAPERS) as Paper[]).map((p) => (
              <button key={p} type="button" role="radio" aria-checked={paper === p} className={`lw-paper${paper === p ? ' is-on' : ''}`} onClick={() => choosePaper(p)}>
                <span className={`lw-paper-swatch lw-paper-swatch--${p}`} aria-hidden="true" />
                {PAPERS[p].label}
              </button>
            ))}
          </div>
          <div className="lw-inks" role="radiogroup" aria-label="Чернила">
            {INKS.map((i) => (
              <button
                key={i.color}
                type="button"
                role="radio"
                aria-checked={ink === i.color}
                className={`lw-ink${ink === i.color ? ' is-on' : ''}`}
                style={{ '--ink': i.color } as CSSProperties}
                onClick={() => setInk(i.color)}
                title={i.label}
                aria-label={`Чернила: ${i.label}`}
              />
            ))}
          </div>
        </Group>

        <Group title="Формат">
          <div className="lw-row">
            <div className="lw-field">
              <span>Лист</span>
              <Seg label="Лист" value={size} onChange={setSize} options={[['a4', 'A4'], ['a5', 'A5']]} />
            </div>
            <div className="lw-field">
              <span>Почерк</span>
              <Seg label="Почерк" value={textSize} onChange={setTextSize} options={[['s', 'Мелкий'], ['m', 'Средний'], ['l', 'Крупный']]} />
            </div>
          </div>
          <div className="lw-switches">
            <Switch checked={border} onChange={setBorder} label="Рамка" />
            <Switch checked={seal} onChange={setSeal} label="Сургучная печать" />
            <Switch checked={translation} onChange={setTranslation} label="Лист с переводом" hint="Для мастера: русский текст отдельной страницей" />
          </div>
        </Group>

        <div className="lw-actions">
          <button type="button" className="lt-btn is-primary is-wide" onClick={() => void run('pdf')} disabled={!!busy || !text.trim()}>
            {busy === 'pdf' ? <Loader2 className="lw-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
            {busy === 'pdf' ? 'Собираем PDF…' : 'Скачать PDF'}
          </button>
          <button type="button" className="lt-btn" onClick={() => void run('png')} disabled={!!busy || !text.trim()} title="Картинка текущего листа">
            {busy === 'png' ? <Loader2 className="lw-spin" aria-hidden="true" /> : <FileImage aria-hidden="true" />}
            PNG
          </button>
        </div>
        {error && <p className="lw-warn">{error}</p>}
      </div>
    </div>
  )
}
