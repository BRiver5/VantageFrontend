/** Конструктор письма: текст → лист на языке → PDF или PNG */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Download, FileImage, Feather } from 'lucide-react'
import { isGlyphScript, transliterate, type ScriptId } from './scripts'
import { download, ensureFonts, EXPORT_WIDTH, INKS, PAPERS, renderLetter, toPdf, type LetterOptions, type Paper } from './letter'

const SAMPLE =
  'Друг мой, пишу тебе из таверны у старого моста.\nВстретимся на рассвете у северных ворот. Возьми верёвку и факелы, и никому ни слова.'

const PREVIEW_W = 900
const LIGHT_INKS = new Set(['#d9b45c', '#c9d3e3'])

export function LetterMaker({ script, language }: { script: ScriptId | null; language: string }) {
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
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState<'pdf' | 'png' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const opts = useMemo<LetterOptions | null>(
    () =>
      script
        ? { script, text, signature, paper, ink, size, textSize, border, seal, translation, language }
        : null,
    [script, text, signature, paper, ink, size, textSize, border, seal, translation, language],
  )

  // предпросмотр: перерисовать через паузу после правки
  useEffect(() => {
    if (!opts) return
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      await ensureFonts()
      const r = renderLetter(opts, PREVIEW_W)
      setPreview(r.canvases.map((c) => c.toDataURL('image/jpeg', 0.86)))
    }, 180)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [opts])
  useEffect(() => {
    if (page >= preview.length) setPage(Math.max(0, preview.length - 1))
  }, [preview.length, page])

  if (!script || !opts) {
    return (
      <p className="lang-note">
        У этого языка нет письменности, поэтому письмо на нём не написать. Попробуйте язык со своим алфавитом — например,
        Эльфийский, Дварфийский или Драконий.
      </p>
    )
  }

  const choosePaper = (p: Paper) => {
    setPaper(p)
    // на тёмном листе тёмные чернила не видны, и наоборот
    const dark = p === 'night'
    if (dark !== LIGHT_INKS.has(ink)) setInk(PAPERS[p].ink)
  }

  const fileName = `Письмо — ${language}`
  const exportPdf = async () => {
    setBusy('pdf')
    setError(null)
    try {
      await ensureFonts()
      const r = renderLetter(opts, EXPORT_WIDTH[size])
      download(await toPdf(r, fileName), `${fileName}.pdf`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось собрать PDF')
    } finally {
      setBusy(null)
    }
  }
  const exportPng = async () => {
    setBusy('png')
    setError(null)
    try {
      await ensureFonts()
      const r = renderLetter(opts, EXPORT_WIDTH[size])
      const c = r.canvases[Math.min(page, r.canvases.length - 1)]
      const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'))
      if (blob) download(blob, `${fileName}${r.canvases.length > 1 ? ` (${page + 1})` : ''}.png`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось сохранить картинку')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="letter">
      <div className="letter-form">
        <label className="letter-field">
          <span>Текст письма</span>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={7} maxLength={4000} placeholder="Пишите по-русски — письмо запишется знаками языка" />
        </label>
        {isGlyphScript(script) && text.trim() && (
          <p className="letter-translit" title="Так текст звучит и записывается знаками">
            <Feather aria-hidden="true" /> {transliterate(text).slice(0, 160)}
            {text.length > 160 ? '…' : ''}
          </p>
        )}
        <label className="letter-field">
          <span>Подпись</span>
          <input value={signature} onChange={(e) => setSignature(e.target.value)} maxLength={60} placeholder="Имя отправителя" />
        </label>

        <div className="letter-row">
          <span className="letter-label">Бумага</span>
          <div className="letter-chips">
            {(Object.keys(PAPERS) as Paper[]).map((p) => (
              <button key={p} type="button" className={`letter-paper letter-paper--${p}${paper === p ? ' is-on' : ''}`} onClick={() => choosePaper(p)}>
                {PAPERS[p].label}
              </button>
            ))}
          </div>
        </div>
        <div className="letter-row">
          <span className="letter-label">Чернила</span>
          <div className="letter-chips">
            {INKS.map((i) => (
              <button
                key={i.color}
                type="button"
                className={`letter-ink${ink === i.color ? ' is-on' : ''}`}
                style={{ '--ink': i.color } as CSSProperties}
                onClick={() => setInk(i.color)}
                title={i.label}
                aria-label={`Чернила: ${i.label}`}
              />
            ))}
          </div>
        </div>
        <div className="letter-row letter-row--split">
          <div>
            <span className="letter-label">Лист</span>
            <div className="letter-seg">
              {(['a4', 'a5'] as const).map((s) => (
                <button key={s} type="button" className={size === s ? 'is-on' : ''} onClick={() => setSize(s)}>
                  {s.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="letter-label">Почерк</span>
            <div className="letter-seg">
              {(
                [
                  ['s', 'Мелкий'],
                  ['m', 'Средний'],
                  ['l', 'Крупный'],
                ] as const
              ).map(([s, label]) => (
                <button key={s} type="button" className={textSize === s ? 'is-on' : ''} onClick={() => setTextSize(s)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="letter-toggles">
          <label>
            <input type="checkbox" checked={border} onChange={(e) => setBorder(e.target.checked)} /> Рамка
          </label>
          <label>
            <input type="checkbox" checked={seal} onChange={(e) => setSeal(e.target.checked)} /> Сургучная печать
          </label>
          <label title="Вторая страница с русским текстом — удобно мастеру">
            <input type="checkbox" checked={translation} onChange={(e) => setTranslation(e.target.checked)} /> Страница с переводом
          </label>
        </div>
        <div className="letter-actions">
          <button type="button" className="letter-btn is-primary" onClick={() => void exportPdf()} disabled={!!busy || !text.trim()}>
            <Download aria-hidden="true" /> {busy === 'pdf' ? 'Собираем PDF…' : 'Скачать PDF'}
          </button>
          <button type="button" className="letter-btn" onClick={() => void exportPng()} disabled={!!busy || !text.trim()}>
            <FileImage aria-hidden="true" /> {busy === 'png' ? 'Сохраняем…' : 'PNG'}
          </button>
        </div>
        {error && <p className="status-line is-error">{error}</p>}
      </div>

      <div className="letter-preview">
        {preview[page] ? <img src={preview[page]} alt={`Письмо: страница ${page + 1}`} className={`letter-sheet letter-sheet--${size}`} /> : <div className={`letter-sheet letter-sheet--${size} is-empty`} />}
        {preview.length > 1 && (
          <div className="letter-pages" role="tablist" aria-label="Страницы письма">
            {preview.map((_, i) => (
              <button key={i} type="button" role="tab" aria-selected={page === i} className={page === i ? 'is-on' : ''} onClick={() => setPage(i)}>
                {translation && i === preview.length - 1 ? 'Перевод' : `Стр. ${i + 1}`}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
