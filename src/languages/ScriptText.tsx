/** Строка, записанная письмом языка, в SVG: образцы, заголовки, ячейки алфавита */
import { useMemo } from 'react'
import { textOps } from './draw'
import { isGlyphScript, SCRIPTS, transliterate, type ScriptId } from './scripts'

const TOP = -3.6
const BOTTOM = 13.8

export function ScriptText({
  script,
  text,
  height = 28,
  className,
  title,
  raw = false,
}: {
  script: ScriptId | string | null | undefined
  text: string
  /** высота строки знаков в пикселях */
  height?: number
  className?: string
  title?: string
  /** текст уже латиницей (ячейки алфавита): не транслитерировать */
  raw?: boolean
}) {
  const ops = useMemo(() => {
    if (!isGlyphScript(script)) return null
    return textOps(SCRIPTS[script], raw ? text : transliterate(text))
  }, [script, text, raw])

  if (!isGlyphScript(script)) {
    return (
      <span className={`script-text script-text--common ${className ?? ''}`} style={{ fontSize: height * 0.9 }} title={title}>
        {text}
      </span>
    )
  }
  if (!ops || !ops.length) return null
  const s = SCRIPTS[script].style
  const x0 = Math.min(...ops.map((o) => o.x0)) - 2.2
  const x1 = Math.max(...ops.map((o) => o.x1)) + 2.6 + s.skew * 10
  const w = x1 - x0
  const h = BOTTOM - TOP
  return (
    <svg
      className={`script-text ${className ?? ''}`}
      viewBox={`${x0} ${TOP} ${w} ${h}`}
      width={(w * height) / 10}
      height={(h * height) / 10}
      role="img"
      aria-label={title ?? text}
    >
      {title && <title>{title}</title>}
      <g fill="none" stroke="currentColor" strokeWidth={s.width} strokeLinecap={s.cap} strokeLinejoin={s.join}>
        {ops.map((o, i) => (
          <g key={i}>
            {o.extra && <path d={o.extra} strokeWidth={s.width * 0.8} />}
            {o.glyphs.map((g, j) => (
              <g key={j}>
                {g.stroke && <path d={g.stroke} />}
                {g.fill && <path d={g.fill} fill="currentColor" stroke="none" />}
              </g>
            ))}
          </g>
        ))}
      </g>
    </svg>
  )
}
