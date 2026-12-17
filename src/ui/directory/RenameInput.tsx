/** Поле имени папки или записи прямо в строке списка: Enter — принять, Escape — отменить, уход фокуса — принять */
import { useRef, useState } from 'react'

export function RenameInput({ value, label, onDone }: { value: string; label: string; onDone: (name: string | null) => void }) {
  const [v, setV] = useState(value)
  const done = useRef(false)
  const finish = (name: string | null) => {
    if (done.current) return
    done.current = true
    onDone(name)
  }
  return (
    <input
      className="dir-rename"
      value={v}
      aria-label={label}
      maxLength={200}
      autoFocus
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setV(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') finish(v.trim() && v.trim() !== value ? v.trim() : null)
        else if (e.key === 'Escape') finish(null)
      }}
      onBlur={() => finish(v.trim() && v.trim() !== value ? v.trim() : null)}
    />
  )
}
