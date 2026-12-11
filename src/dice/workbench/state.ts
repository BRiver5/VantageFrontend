/** Состояние редактора кубиков: история правок и слои по областям (набор / кубик / грань) */
import { useCallback, useRef, useState } from 'react'
import type { DiceDesign, DieKind, Layer } from '../design/types'

/** Куда кладётся слой: на весь набор, на все грани кубика или на одну грань */
export type Scope = 'set' | 'die' | 'face'
export const SCOPE_TITLES: Record<Scope, string> = { set: 'Весь набор', die: 'Все грани', face: 'Эта грань' }

export interface Place {
  scope: Scope
  die: DieKind
  /** значение грани (для scope = face) */
  face: number
}

export function layersAt(d: DiceDesign, p: Place): Layer[] {
  if (p.scope === 'set') return d.layers
  if (p.scope === 'die') return d.dice[p.die].layers
  return d.dice[p.die].faces[String(p.face)] ?? []
}

export function withLayers(d: DiceDesign, p: Place, layers: Layer[]): DiceDesign {
  if (p.scope === 'set') return { ...d, layers }
  const die = d.dice[p.die]
  if (p.scope === 'die') return { ...d, dice: { ...d.dice, [p.die]: { ...die, layers } } }
  return { ...d, dice: { ...d.dice, [p.die]: { ...die, faces: { ...die.faces, [String(p.face)]: layers } } } }
}

export interface LayerRef {
  place: Place
  id: string
}

export function findLayer(d: DiceDesign, ref: LayerRef | null): Layer | null {
  if (!ref) return null
  return layersAt(d, ref.place).find((l) => l.id === ref.id) ?? null
}

export function updateLayer(d: DiceDesign, ref: LayerRef, fn: (l: Layer) => Layer): DiceDesign {
  return withLayers(
    d,
    ref.place,
    layersAt(d, ref.place).map((l) => (l.id === ref.id ? fn(l) : l)),
  )
}

export function removeLayer(d: DiceDesign, ref: LayerRef): DiceDesign {
  return withLayers(
    d,
    ref.place,
    layersAt(d, ref.place).filter((l) => l.id !== ref.id),
  )
}

export function moveLayer(d: DiceDesign, ref: LayerRef, delta: number): DiceDesign {
  const list = [...layersAt(d, ref.place)]
  const i = list.findIndex((l) => l.id === ref.id)
  const j = i + delta
  if (i < 0 || j < 0 || j >= list.length) return d
  ;[list[i], list[j]] = [list[j], list[i]]
  return withLayers(d, ref.place, list)
}

/** Перенести слой в другую область (на все грани ↔ на одну грань ↔ на весь набор) */
export function relocateLayer(d: DiceDesign, ref: LayerRef, to: Place): { design: DiceDesign; ref: LayerRef } {
  const layer = findLayer(d, ref)
  if (!layer) return { design: d, ref }
  const removed = removeLayer(d, ref)
  return { design: withLayers(removed, to, [...layersAt(removed, to), layer]), ref: { place: to, id: ref.id } }
}

/** История правок: commit — новая точка отмены, без него — промежуточное состояние (мазок в процессе) */
export function useHistory(initial: DiceDesign) {
  const [design, setDesign] = useState(initial)
  const past = useRef<DiceDesign[]>([])
  const future = useRef<DiceDesign[]>([])
  const anchor = useRef<DiceDesign>(initial)
  const [, bump] = useState(0)

  const set = useCallback((next: DiceDesign, commit = true) => {
    setDesign(next)
    if (commit) {
      past.current = [...past.current.slice(-79), anchor.current]
      future.current = []
      anchor.current = next
      bump((x) => x + 1)
    }
  }, [])

  const reset = useCallback((next: DiceDesign) => {
    past.current = []
    future.current = []
    anchor.current = next
    setDesign(next)
    bump((x) => x + 1)
  }, [])

  const undo = useCallback(() => {
    const prev = past.current.pop()
    if (!prev) return
    future.current.push(anchor.current)
    anchor.current = prev
    setDesign(prev)
    bump((x) => x + 1)
  }, [])

  const redo = useCallback(() => {
    const next = future.current.pop()
    if (!next) return
    past.current.push(anchor.current)
    anchor.current = next
    setDesign(next)
    bump((x) => x + 1)
  }, [])

  return { design, set, reset, undo, redo, canUndo: past.current.length > 0, canRedo: future.current.length > 0 }
}
