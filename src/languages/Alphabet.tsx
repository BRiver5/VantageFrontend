/**
 * Вкладка «Алфавит и шрифты»: выбор начертания, образец и скачивание шрифта, поле «попробуйте»,
 * таблица русских букв в знаках письменности. Плюс карточка шрифта для списка всех языков.
 */
import { useState } from 'react'
import { Download, ExternalLink, Type } from 'lucide-react'
import { TermMarkdown } from '../terms/TermPages'
import { FONTS, fontChars, fontCredit, fontCreditHref, fontDownload, SCRIPT_FONTS, type FontId, type ScriptFont, type ScriptId } from './fonts'
import { ScriptText } from './ScriptText'
import { forFont, RU_LETTERS, transliterate } from './scripts'
import { buttonClass, TextField } from '../ui/kit'

const LATIN = 'abcdefghijklmnopqrstuvwxyz'
const SPECIMEN = 'abcdefghijklm nopqrstuvwxyz'

export function DownloadFont({ font, compact = false, secondary = false, wide = false }: { font: ScriptFont; compact?: boolean; secondary?: boolean; wide?: boolean }) {
  const dl = fontDownload(font)
  if (dl.external) {
    return (
      <a className={`${buttonClass({ size: compact ? 'sm' : 'md' })}${wide ? ' lt-wide' : ''}`} href={dl.href} target="_blank" rel="noreferrer" title="Скачать у автора">
        <ExternalLink aria-hidden="true" /> {compact ? font.external?.label : `Скачать на ${font.external?.label}`}
      </a>
    )
  }
  return (
    <a className={`${buttonClass({ variant: secondary || compact ? 'secondary' : 'primary', size: compact ? 'sm' : 'md' })}${wide ? ' lt-wide' : ''}`} href={dl.href} download title="Архив: TTF всех начертаний и лицензия">
      <Download aria-hidden="true" /> {compact ? 'TTF' : 'Скачать TTF'}
    </a>
  )
}

export function AlphabetTab({ script, intro }: { script: ScriptId | null; intro: string }) {
  const fonts = script ? SCRIPT_FONTS[script] : []
  const [font, setFont] = useState<FontId | null>(fonts[0] ?? null)
  const [probe, setProbe] = useState('')

  if (!script || !font) {
    return (
      <div className="lt-alpha">
        <div className="lt-empty">
          <Type aria-hidden="true" />
          <div>
            <b>Канонического шрифта нет</b>
            <p>Поэтому здесь нет таблицы знаков и письма на этом языке.</p>
          </div>
        </div>
        {intro && <TermMarkdown src={intro} />}
      </div>
    )
  }
  const f = FONTS[font]
  const extra = fontChars(f).replace(/[a-z]/g, '')
  const tried = probe.trim() ? forFont(probe, fontChars(f)) : null

  return (
    <div className="lt-alpha">
      {intro && <div className="lt-prose lt-alpha-intro"><TermMarkdown src={intro} /></div>}

      {fonts.length > 1 && (
        <div className="lt-fontpick" role="tablist" aria-label="Начертание">
          {fonts.map((id, i) => {
            const it = FONTS[id]
            return (
              <button key={id} type="button" role="tab" aria-selected={id === font} className={`lt-fontopt${id === font ? ' is-on' : ''}`} onClick={() => setFont(id)}>
                <span className="lt-fontopt-sample" aria-hidden="true">
                  <ScriptText font={id} text="abcdef" height={26} />
                </span>
                <b>{it.title}</b>
                <small>{i === 0 ? 'Основное · ' : ''}{it.origin}</small>
              </button>
            )
          })}
        </div>
      )}

      <section className="lt-specimen" aria-label={`Шрифт ${f.title}`}>
        <div className="lt-specimen-glyphs">
          <ScriptText font={font} text={SPECIMEN} height={46} />
        </div>
        <div className="lt-specimen-side">
          <div>
            <b>{f.title}</b>
            <span>{f.family}</span>
          </div>
          <p>{f.origin}</p>
          <DownloadFont font={f} />
          <a className="lt-credit" href={fontCreditHref(f)} target="_blank" rel="noreferrer">
            {fontCredit(f)}
          </a>
        </div>
      </section>

      <div className="lt-try">
        <span className="lt-label" aria-hidden="true">
          Попробуйте
        </span>
        <TextField look="plain" className="lt-try-field" value={probe} onChange={(e) => setProbe(e.target.value)} placeholder="Имя героя, город, клятва…" maxLength={80} aria-label="Попробуйте" />
        <span className={`lt-try-out${tried ? '' : ' is-empty'}`} aria-live="polite">
          {tried ? <ScriptText font={font} text={tried.text} raw height={52} /> : <ScriptText font={font} text="elara" raw height={52} />}
        </span>
        <small className="lt-try-key">{tried ? tried.text : 'elara — так выглядит «Элара»'}</small>
      </div>

      <h3 className="lt-h3">Русские буквы</h3>
      <div className="lt-abc" aria-label={`Алфавит: ${f.title}`}>
        {RU_LETTERS.map((ch) => {
          const lat = transliterate(ch)
          return (
            <div key={ch} className={`lt-abc-cell${lat ? '' : ' is-silent'}`} title={lat ? `${ch} → ${lat}` : `${ch} не пишется`}>
              <span className="lt-abc-glyph">{lat ? <ScriptText font={font} text={lat} height={lat.length > 2 ? 22 : lat.length > 1 ? 28 : 36} /> : '—'}</span>
              <span className="lt-abc-letter">
                <b>{ch.toUpperCase()}</b>
                <small>{lat || 'не пишется'}</small>
              </span>
            </div>
          )
        })}
      </div>

      <details className="lt-more">
        <summary>Все знаки шрифта: латиница{extra ? ', цифры и препинание' : ''}</summary>
        <div className="lt-abc lt-abc--small">
          {[...LATIN, ...extra].map((ch) => (
            <div key={ch} className="lt-abc-cell">
              <span className="lt-abc-glyph">
                <ScriptText font={font} text={ch} raw height={30} />
              </span>
              <span className="lt-abc-letter">
                <b>{ch}</b>
              </span>
            </div>
          ))}
        </div>
      </details>
      <p className="lt-note">
        Письмо фонетическое и записывает латиницу: русский текст переводится в неё по звукам (ж = zh, ш = sh, я = ya), и
        каждая буква получает свой знак. Символов, которых в шрифте нет, письмо не передаёт.
      </p>
    </div>
  )
}

/** Карточка шрифта в общем списке: образец, название, происхождение, скачать */
export function FontCard({ font }: { font: ScriptFont }) {
  return (
    <div className="lt-fontcard">
      <span className="lt-fontcard-sample" aria-hidden="true">
        <ScriptText font={font.id} text="abcdefgh" height={30} />
      </span>
      <div className="lt-fontcard-meta">
        <b>
          {font.title} <span>{font.family}</span>
        </b>
        <small>{font.origin}</small>
      </div>
      <DownloadFont font={font} compact />
    </div>
  )
}
