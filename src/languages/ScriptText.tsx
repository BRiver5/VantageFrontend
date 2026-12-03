/** Строка, набранная каноническим шрифтом письменности: образцы, заголовки, ячейки алфавита */
import { cssFamily, FONTS, fontChars, mainFont, isScript, useFontReady, type FontId, type ScriptId } from './fonts'
import { forFont } from './scripts'

export function ScriptText({
  script,
  font,
  text,
  height = 28,
  className,
  title,
  raw = false,
}: {
  script?: ScriptId | string | null
  /** конкретный шрифт (иначе основной у письменности) */
  font?: FontId
  text: string
  /** кегль в пикселях (мелкие шрифты сами увеличиваются на свой множитель) */
  height?: number
  className?: string
  title?: string
  /** текст уже латиницей и без фильтра (поле «попробовать») */
  raw?: boolean
}) {
  const f = font ? FONTS[font] : isScript(script) ? mainFont(script) : null
  const ready = useFontReady(f?.id ?? null)
  if (!f) return null
  const shown = raw ? text : forFont(text, fontChars(f)).text
  return (
    <span
      className={`script-text${ready ? '' : ' is-loading'} ${className ?? ''}`}
      style={{
        fontFamily: `"${cssFamily(f)}"`,
        fontSize: height * (f.scale ?? 1),
        letterSpacing: f.tracking ? `${f.tracking}em` : undefined,
      }}
      title={title ?? text}
      aria-label={title ?? text}
    >
      {shown}
    </span>
  )
}
