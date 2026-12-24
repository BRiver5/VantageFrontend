/** Генератор НИП: лицо по тегам внешности. Можно повернуть, потянув мышью или пальцем. */
import { useEffect, useRef, useState, type PointerEvent } from 'react'

import { openPortrait, type Look, type Portrait } from '../../portraits/client'

const TURN_PER_PX = 0.01
const MAX_TURN = 1.4

export function NpcPortrait({ look, face, theme, label }: { look: Look; face: number; theme: string | null; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const portrait = useRef<Portrait | null>(null)
  const drag = useRef<{ x: number; from: number } | null>(null)
  const turn = useRef(0)
  const frame = useRef(0)
  const [state, setState] = useState<'wait' | 'ready' | 'none'>('wait')
  // имя и характер перебрасываются без внешности: лицо не пересобираем
  const key = JSON.stringify([face, look, theme])

  useEffect(() => {
    turn.current = 0
    drag.current = null
    setState('wait')
    const p = openPortrait(look, face, theme, (image) => {
      if (!image) return setState('none')
      const c = canvas.current
      if (c) {
        c.width = image.width
        c.height = image.height
        c.getContext('bitmaprenderer')?.transferFromImageBitmap(image)
      }
      setState('ready')
    })
    portrait.current = p
    return () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
      p.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    turn.current = Math.max(-MAX_TURN, Math.min(MAX_TURN, d.from + (e.clientX - d.x) * TURN_PER_PX))
    frame.current ||= requestAnimationFrame(() => {
      frame.current = 0
      portrait.current?.turn(turn.current)
    })
  }
  const drop = () => {
    drag.current = null
  }

  return (
    <canvas
      ref={canvas}
      className={`gen-portrait is-${state}`}
      role="img"
      aria-label={label}
      aria-busy={state === 'wait'}
      hidden={state === 'none'}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, from: turn.current }
      }}
      onPointerMove={move}
      onPointerUp={drop}
      onPointerCancel={drop}
    />
  )
}
