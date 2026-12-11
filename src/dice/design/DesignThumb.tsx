/** Образец набора: старшая грань d20 в его дизайне — для списков и профилей */
import { useEffect, useRef } from 'react'
import { polyPath } from './geom'
import { drawFace, hasEngraving, layoutOf, loadDesignFonts, loadModels } from './render'
import type { DiceDesign, DieKind } from './types'

export default function DesignThumb({ design, size = 56, die = 'd20' }: { design: DiceDesign; size?: number; die?: DieKind }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let alive = true
    void (async () => {
      const [models] = await Promise.all([loadModels(design), loadDesignFonts(design)])
      const c = ref.current
      const g = c?.getContext('2d')
      if (!alive || !c || !g) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const px = size * dpr
      c.width = c.height = px
      const faces = layoutOf(models, die, design.dice[die].shape).faces
      const face = faces.reduce((best, f) => (f.value > best.value ? f : best), faces[0])
      const k = (px * 0.47) / Math.max(...face.poly.map(([x, y]) => Math.hypot(x, y)))
      const place = (ctx: CanvasRenderingContext2D) => {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.translate(px / 2, px / 2)
        ctx.scale(k, -k)
      }
      g.clearRect(0, 0, px, px)
      place(g)
      g.save()
      g.beginPath()
      polyPath(g, face.poly)
      g.clip()
      drawFace(g, design, die, face, { pass: 'color', k })
      if (hasEngraving(design)) {
        // впадины — затемнением по карте высот, как на кубике
        const off = document.createElement('canvas')
        off.width = off.height = px
        const o = off.getContext('2d')
        if (o) {
          o.fillStyle = '#fff'
          o.fillRect(0, 0, px, px)
          place(o)
          drawFace(o, design, die, face, { pass: 'height', k })
          g.setTransform(1, 0, 0, 1, 0, 0)
          g.globalCompositeOperation = 'multiply'
          g.globalAlpha = 0.45
          g.drawImage(off, 0, 0)
        }
      }
      g.restore()
    })().catch(() => undefined)
    return () => {
      alive = false
    }
  }, [design, size, die])
  return <canvas ref={ref} className="dice-thumb" style={{ width: size, height: size }} aria-hidden="true" />
}
