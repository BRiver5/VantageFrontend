/**
 * Подпись на карте «как в фотошопе»: рамка с ручками — углы меняют размер, кружок сверху поворачивает,
 * ромб снизу выгибает дугой (Shift — шагами); правка текста прямо на карте.
 * Лежит внутри .wm-world, поэтому масштабируется с картой; ручки держат размер через --z.
 */
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import type { HomebrewMapLabel } from '../../../api'
import type { MapStyle } from './terrainGL'
import { LABEL_LOOK, labelFrame } from './vectors'
import type { Pt } from './vectorBase'
import { gizmoPatch, gizmoReadout, type GizmoDrag, type GizmoHandle } from './labelTransform'

const CORNERS: GizmoHandle[] = ['nw', 'ne', 'se', 'sw']

export function LabelGizmo({
  label,
  W,
  H,
  toMap,
  onBegin,
  onChange,
  onEdit,
}: {
  label: HomebrewMapLabel
  W: number
  H: number
  toMap: (e: { clientX: number; clientY: number }) => Pt
  /** начало перетаскивания ручки: новый шаг отмены */
  onBegin: () => void
  onChange: (p: Partial<HomebrewMapLabel>) => void
  /** двойной щелчок по рамке — править текст */
  onEdit: () => void
}) {
  const f = labelFrame(label, W, H)
  const [drag, setDrag] = useState<GizmoDrag | null>(null)
  const down = (handle: GizmoHandle) => (e: RPointerEvent) => {
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    onBegin()
    setDrag({ handle, c: [f.cx, f.cy], start: toMap(e), orig: { size: label.size, angle: label.angle, curve: label.curve ?? 0 }, width: f.w })
  }
  const move = (e: RPointerEvent) => {
    if (!drag) return
    e.stopPropagation()
    onChange(gizmoPatch(drag, toMap(e), e.shiftKey))
  }
  const up = (e: RPointerEvent) => {
    if (!drag) return
    e.stopPropagation()
    e.currentTarget.releasePointerCapture(e.pointerId)
    setDrag(null)
  }
  const h = (id: GizmoHandle, title: string) => (
    <span
      key={id}
      className={`wm-gz-h is-${id}`}
      title={title}
      onPointerDown={down(id)}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onDoubleClick={(e) => e.stopPropagation()}
    />
  )
  return (
    <div
      className={`wm-gizmo${drag ? ' is-drag' : ''}`}
      style={{ left: f.cx, top: f.cy, width: f.w + 8, height: f.h + 4, transform: `translate(-50%, -50%) rotate(${label.angle}deg)` }}
    >
      <span className="wm-gz-body" onDoubleClick={onEdit} title="Двойной щелчок — править текст" />
      <span className="wm-gz-stalk" aria-hidden="true" />
      {CORNERS.map((c) => h(c, 'Размер (Shift — шагами)'))}
      {h('rotate', 'Повернуть (Shift — по 15°)')}
      {h('curve', 'Выгнуть дугой')}
      {drag && <span className={`wm-gz-read is-${drag.handle}`}>{gizmoReadout(drag.handle, label)}</span>}
    </div>
  )
}

/** Текст подписи прямо на карте: тем же шрифтом и наклоном; Enter — готово, Esc — отмена */
export function LabelTextEdit({
  label,
  W,
  H,
  style,
  onCommit,
  onCancel,
}: {
  label: HomebrewMapLabel
  W: number
  H: number
  style: MapStyle
  onCommit: (text: string) => void
  onCancel: () => void
}) {
  const [text, setText] = useState(label.text)
  const ref = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.focus({ preventScroll: true })
    el.select()
  }, [])
  const look = LABEL_LOOK[label.style] ?? LABEL_LOOK.region
  const px = look.px * label.size
  const f = labelFrame({ ...label, text: text || ' ', curve: 0 }, W, H)
  const finish = (ok: boolean) => {
    if (done.current) return
    done.current = true
    if (ok) onCommit(text.trim() ? text : label.text)
    else onCancel()
  }
  return (
    <input
      ref={ref}
      className="wm-label-edit"
      value={text}
      maxLength={200}
      aria-label="Текст подписи"
      spellCheck={false}
      style={{
        left: f.cx,
        top: f.cy,
        width: Math.max(f.w + px, 80),
        height: px * 1.4,
        transform: `translate(-50%, -50%) rotate(${label.angle}deg)`,
        font: look.font(px),
        letterSpacing: `${(look.spacing + (label.spacing ?? 0) * 0.6) * px}px`,
        textTransform: look.upper ? 'uppercase' : 'none',
        color: style === 'parchment' ? look.parchColor : look.color,
        textShadow: `0 0 ${Math.max(2, px * 0.12)}px ${look.halo}, 0 0 ${Math.max(2, px * 0.08)}px ${look.halo}`,
      }}
      onChange={(e) => setText(e.target.value)}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') finish(true)
        else if (e.key === 'Escape') finish(false)
      }}
      onBlur={() => finish(true)}
    />
  )
}
