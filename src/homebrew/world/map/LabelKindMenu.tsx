/** Меню у курсора: какую подпись ставим — королевство, море, горы… Цифры 1–9 — быстрый выбор, Esc — отмена. */
import { useEffect, useRef } from 'react'
import { Loader2 } from 'lucide-react'
import { LABEL_KINDS, type LabelKind } from './labelKinds'

export function LabelKindMenu({
  x,
  y,
  busy,
  blocked,
  onPick,
  onClose,
}: {
  /** место щелчка в пикселях окна карты (stage) */
  x: number
  y: number
  /** id вида, для которого сейчас придумывается название */
  busy: string | null
  /** виды, чей слой скрыт или заперт */
  blocked: (k: LabelKind) => boolean
  onPick: (k: LabelKind) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
        return
      }
      const n = Number(e.key)
      if (n >= 1 && n <= 9 && LABEL_KINDS[n - 1] && !blocked(LABEL_KINDS[n - 1])) {
        e.preventDefault()
        e.stopPropagation()
        onPick(LABEL_KINDS[n - 1])
      }
    }
    // capture: клавиши меню важнее горячих клавиш инструментов
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('keydown', key, true)
    }
  }, [onClose, onPick, blocked])
  // не вылезать за край окна карты
  const st = ref.current?.parentElement?.getBoundingClientRect()
  const left = st ? Math.min(x, st.width - 300) : x
  const top = st ? Math.min(y, st.height - 250) : y
  return (
    <div
      ref={ref}
      className="ui-menu wm-kind-menu"
      role="menu"
      aria-label="Что подписать"
      style={{ left: Math.max(8, left), top: Math.max(8, top) }}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <p className="wm-kind-head">Что подписываем?</p>
      <div className="wm-kind-grid">
        {LABEL_KINDS.map((k, i) => {
          const off = blocked(k)
          return (
            <button
              key={k.id}
              type="button"
              role="menuitem"
              className="ui-menu-item"
              disabled={!!busy || off}
              title={off ? 'Слой скрыт или заперт — откройте его в «Слоях»' : undefined}
              onClick={() => onPick(k)}
            >
              {busy === k.id ? <Loader2 className="spin" aria-hidden="true" /> : <k.icon aria-hidden="true" />}
              <span>{k.label}</span>
              {i < 9 && <kbd>{i + 1}</kbd>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
