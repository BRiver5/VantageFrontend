/** Набор кубиков в 3D для витрины: d20 в дизайне набора медленно крутится, его можно повернуть рукой */
import { useEffect, useState } from 'react'
import Preview3D from '../workbench/Preview3D'
import { layoutOf, loadDesignFonts, loadModels, type Models } from './render'
import type { DiceDesign, DieKind } from './types'

const noop = () => undefined

export default function DesignSpin({ design, die = 'd20', spinRef }: { design: DiceDesign; die?: DieKind; spinRef?: { current: number } }) {
  const [models, setModels] = useState<Models | null>(null)
  useEffect(() => {
    let alive = true
    Promise.all([loadModels(design), loadDesignFonts(design)])
      .then(([m]) => alive && setModels(m))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [design])
  if (!models) return <span className="dice-spin is-wait" aria-hidden="true" />
  const faces = layoutOf(models, die, design.dice[die].shape).faces
  const top = faces.reduce((best, f, i) => (f.value > faces[best].value ? i : best), 0)
  return (
    <span className="dice-spin">
      <Preview3D models={models} design={design} die={die} face={top} autoRotate onPickFace={noop} showcase spinRef={spinRef} />
    </span>
  )
}
