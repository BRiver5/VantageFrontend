/**
 * Текст печатного листа, который можно поправить прямо на бумаге в режиме «Настроить лист».
 * Правка сохраняется по ключу поля при уходе фокуса; после сохранения узел пересоздаётся,
 * чтобы React и contentEditable не спорили о DOM.
 */
import { useContext, type KeyboardEvent } from 'react'
import { editedText } from './printLayout'
import { PrintEditContext } from './printEditContext'

export function E({ k, text, multiline, className }: { k: string; text: string; multiline?: boolean; className?: string }) {
  const { editing, edits, save } = useContext(PrintEditContext)
  const value = editedText(edits, k, text)
  const edited = value !== text
  const cls = [className, multiline ? 'ps-ml' : '', edited ? 'ps-edited' : ''].filter(Boolean).join(' ') || undefined
  if (!editing) return <span className={cls}>{value || ' '}</span>
  const onKeyDown = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (e.key === 'Escape') {
      e.currentTarget.textContent = value
      e.currentTarget.blur()
    } else if (e.key === 'Enter' && !multiline) {
      e.preventDefault()
      e.currentTarget.blur()
    }
  }
  return (
    <span
      key={value}
      className={`ps-editable${cls ? ` ${cls}` : ''}`}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={false}
      title={edited ? `Было: ${text || '(пусто)'}` : 'Щёлкните, чтобы поправить'}
      onKeyDown={onKeyDown}
      onBlur={(e) => save(k, text, (e.currentTarget.innerText ?? '').replace(/\n+$/, '').replace(/ /g, ' '))}
    >
      {value}
    </span>
  )
}
