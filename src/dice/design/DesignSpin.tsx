/** Набор кубиков в 3D для витрины: d20 в дизайне набора медленно крутится, его можно повернуть рукой */
import { useState } from 'react'
import Preview3D from '../workbench/Preview3D'
import { layoutOf, loadDesignFonts, loadModels, type Models } from './render'
import type { DiceDesign, DieKind } from './types'
import { useAsync } from '../../hooks/useAsync'

const noop = () => undefined

export default function DesignSpin({ design, die = 'd20', spinRef }: { design: DiceDesign; die?: DieKind; spinRef?: { current: number } }) {
  const [models, setModels] = useState<Models | null>(null)
  useAsync(
    [design],
    () => Promise.all([loadModels(design), loadDesignFonts(design)]),
    ([m]) => setModels(m),
    () => undefined,
  )
  if (!models) return <span className="dice-spin is-wait" aria-hidden="true" />
  const faces = layoutOf(models, die, design.dice[die].shape).faces
  const top = faces.reduce((best, f, i) => (f.value > faces[best].value ? i : best), 0)
  return (
    <span className="dice-spin">
      <Preview3D models={models} design={design} die={die} face={top} autoRotate onPickFace={noop} showcase spinRef={spinRef} />
    </span>
  )
}
