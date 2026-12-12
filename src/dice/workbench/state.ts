/** Состояние редактора кубиков: история правок и слои по областям (набор / кубик / грань) */
import { useCallback, useRef, useState } from 'react'
import { shapeAllowed, uid, type DiceDesign, type DieDesign, type DieKind, type Layer } from '../design/types'

/** Куда кладётся слой: на весь набор, на все грани кубика, на одну грань или на картинку внутри хрусталя */
export type Scope = 'set' | 'die' | 'face' | 'core'
export const SCOPE_TITLES: Record<Scope, string> = { set: 'Весь набор', die: 'Все грани', face: 'Эта грань', core: 'Картинка внутри' }

export interface Place {
  scope: Scope
  die: DieKind
  /** значение грани (для scope = face) */
  face: number
}

export function layersAt(d: DiceDesign, p: Place): Layer[] {
  if (p.scope === 'core') return d.core?.layers ?? []
  if (p.scope === 'set') return d.layers
  if (p.scope === 'die') return d.dice[p.die].layers
  return d.dice[p.die].faces[String(p.face)] ?? []
}

export function withLayers(d: DiceDesign, p: Place, layers: Layer[]): DiceDesign {
  if (p.scope === 'core') return { ...d, core: { ...(d.core ?? { size: 0.8, glow: null }), layers } }
  if (p.scope === 'set') return { ...d, layers }
  const die = d.dice[p.die]
  if (p.scope === 'die') return { ...d, dice: { ...d.dice, [p.die]: { ...die, layers } } }
  return { ...d, dice: { ...d.dice, [p.die]: { ...die, faces: { ...die.faces, [String(p.face)]: layers } } } }
}

/**
 * Что у кубика своего (не общего для набора): по этому списку редактор предупреждает,
 * прежде чем перенос оформления или переключатель «Для кубиков: Всех» это заменит.
 */
export function ownDesignParts(d: DieDesign): string[] {
  const parts: string[] = []
  if (d.shape !== 'solid') parts.push('форма')
  if (d.body) parts.push('корпус')
  if (d.numbers) parts.push('числа')
  if (d.layers.length) parts.push('слои')
  if (Object.values(d.faces).some((ls) => ls.length)) parts.push('рисунки на гранях')
  if (d.labels && Object.keys(d.labels).length) parts.push('слова на гранях')
  return parts
}

/** Копия слоёв с новыми id: у копий своя жизнь (выбор, правка) */
const cloneLayers = (ls: Layer[]): Layer[] => ls.map((l) => ({ ...structuredClone(l), id: uid() }))

/**
 * Перенести оформление одного кубика на другие: форма (если у того кубика она бывает), свой корпус,
 * свои числа, слои «все грани», слои отдельных граней и свои слова на гранях — по совпадающим
 * значениям граней (values — какие значения есть у кубика). Прежнее оформление целей заменяется.
 */
export function copyDieDesign(d: DiceDesign, from: DieKind, to: DieKind[], values: (die: DieKind) => number[]): DiceDesign {
  const src = d.dice[from]
  const dice = { ...d.dice }
  for (const die of to) {
    if (die === from) continue
    const target = d.dice[die]
    const has = new Set(values(die).map(String))
    const faces: DieDesign['faces'] = {}
    for (const [v, ls] of Object.entries(src.faces)) if (has.has(v) && ls.length) faces[v] = cloneLayers(ls)
    const labels: Record<string, string> = {}
    for (const [v, t] of Object.entries(src.labels ?? {})) if (has.has(v)) labels[v] = t
    const next: DieDesign = {
      shape: shapeAllowed(die, src.shape) ? src.shape : target.shape,
      numbers: src.numbers ? structuredClone(src.numbers) : null,
      body: src.body ? structuredClone(src.body) : null,
      layers: cloneLayers(src.layers),
      faces,
    }
    if (Object.keys(labels).length) next.labels = labels
    dice[die] = next
  }
  return { ...d, dice }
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
