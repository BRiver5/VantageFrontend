/** Таблица алфавита: русская буква → знаки письма (через транслитерацию), цифры и знаки препинания */
import { ScriptText } from './ScriptText'
import { isGlyphScript, RU_LETTERS, SCRIPTS, transliterate, type ScriptId } from './scripts'

const LATIN = 'abcdefghijklmnopqrstuvwxyz'.split('')
const EXTRA = '0123456789.,!?'.split('')

export function Alphabet({ script }: { script: ScriptId | null }) {
  if (!script) {
    return <p className="lang-note">Письменности нет — алфавита и конструктора письма у этого языка не бывает.</p>
  }
  if (!isGlyphScript(script)) {
    return (
      <div className="lang-abc lang-abc--common" aria-label="Общее письмо">
        {RU_LETTERS.map((ch) => (
          <span key={ch} className="lang-abc-cell">
            <span className="lang-abc-common">
              {ch.toUpperCase()}
              {ch}
            </span>
          </span>
        ))}
      </div>
    )
  }
  const title = SCRIPTS[script].title
  return (
    <>
      <div className="lang-abc" aria-label={`Алфавит: ${title}`}>
        {RU_LETTERS.map((ch) => {
          const lat = transliterate(ch)
          return (
            <span key={ch} className={`lang-abc-cell${lat ? '' : ' is-silent'}`} title={lat ? `${ch} → ${lat}` : `${ch} не пишется`}>
              <span className="lang-abc-glyph">{lat ? <ScriptText script={script} text={lat} raw height={30} /> : '—'}</span>
              <b>{ch.toUpperCase()}</b>
              <small>{lat || 'не пишется'}</small>
            </span>
          )
        })}
      </div>
      <details className="lang-abc-more">
        <summary>Все знаки письма: латиница, цифры, препинание</summary>
        <div className="lang-abc lang-abc--small">
          {[...LATIN, ...EXTRA].map((ch) => (
            <span key={ch} className="lang-abc-cell">
              <span className="lang-abc-glyph">
                <ScriptText script={script} text={ch} raw height={24} />
              </span>
              <b>{ch}</b>
            </span>
          ))}
        </div>
      </details>
      <p className="lang-note">
        Письмо фонетическое: русский текст записывается по звукам. Буквы, которых нет в письме, складываются из
        нескольких знаков (ж = z + h, ш = s + h, я = y + a). Начертания знаков нарисованы для Vantage и не повторяют
        официальные шрифты.
      </p>
    </>
  )
}
