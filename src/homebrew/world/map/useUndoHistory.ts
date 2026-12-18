/** Редактор карты мира: отмена и повтор. */
import { useCallback, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react'

import { MaskSet, MASK_SCALE } from './masks'
import type { Selection } from './vectors'
import type { HeightBase, Live, Schedule, Undo, Vec } from './painterTools'

/** Отмена и повтор: мазки хранят кусок масок, правки векторов — прежний слой целиком (до 60 шагов). */
export function useUndoHistory({
  masks,
  live,
  setVec,
  setSel,
  setBlank,
  schedule,
  markDirty,
  heightBase,
}: {
  masks: RefObject<MaskSet | null>
  live: RefObject<Live>
  setVec: Dispatch<SetStateAction<Vec>>
  setSel: Dispatch<SetStateAction<Selection>>
  setBlank: Dispatch<SetStateAction<boolean>>
  schedule: Schedule
  markDirty: () => void
  /** основа рельефа в движке — генерацию отменяем вместе с ней */
  heightBase: { get: () => HeightBase; set: (b: HeightBase) => void }
}) {
  const [undoN, setUndoN] = useState(0)
  const [redoN, setRedoN] = useState(0)
  const undo = useRef<Undo[]>([])
  const redo = useRef<Undo[]>([])
  const pushUndo = useCallback((u: Undo) => {
    undo.current.push(u)
    if (undo.current.length > 60) undo.current.shift()
    redo.current = []
    setUndoN(undo.current.length)
    setRedoN(0)
  }, [])

  const lastVecKey = useRef<{ key: string; at: number } | null>(null)
  /** Правка векторов с отменой; key склеивает частые правки (набор текста, ползунок) в один шаг */
  const changeVec = useCallback(
    (fn: (v: Vec) => Vec, key?: string) => {
      const before = live.current.vec
      const now = Date.now()
      const lk = lastVecKey.current
      if (!(key && lk && lk.key === key && now - lk.at < 1500)) pushUndo({ t: 'vec', vec: before })
      lastVecKey.current = key ? { key, at: now } : null
      const next = fn(before)
      live.current.vec = next
      setVec(next)
      markDirty()
    },
    [pushUndo, markDirty, live, setVec],
  )

  const swap = useCallback(
    (from: React.MutableRefObject<Undo[]>, to: React.MutableRefObject<Undo[]>) => {
      const u = from.current.pop()
      const m = masks.current
      if (!u || !m) return
      lastVecKey.current = null
      if (u.t === 'vec') {
        to.current.push({ t: 'vec', vec: live.current.vec })
        live.current.vec = u.vec
        setVec(u.vec)
        setSel(null)
      } else if (u.t === 'gen') {
        to.current.push({ t: 'gen', rect: u.rect, parts: m.copyRect(u.rect), vec: live.current.vec, base: heightBase.get() })
        m.pasteRect(u.rect, u.parts)
        live.current.vec = u.vec
        setVec(u.vec)
        setSel(null)
        schedule({ upload: u.rect, terrain: true, glyphs: 'all' })
        heightBase.set(u.base)
        setBlank(m.isBlank())
      } else if (u.t === 'relief') {
        to.current.push({ t: 'relief', rect: u.rect, parts: m.copyRect(u.rect), base: heightBase.get() })
        m.pasteRect(u.rect, u.parts)
        schedule({ upload: u.rect, terrain: true })
        heightBase.set(u.base)
        setBlank(m.isBlank())
      } else {
        to.current.push({ t: 'mask', rect: u.rect, parts: m.copyRect(u.rect) })
        m.pasteRect(u.rect, u.parts)
        const g = {
          x0: u.rect.x0 * MASK_SCALE,
          y0: u.rect.y0 * MASK_SCALE,
          x1: u.rect.x1 * MASK_SCALE,
          y1: u.rect.y1 * MASK_SCALE,
        }
        schedule({ upload: u.rect, glyphs: g })
        setBlank(m.isBlank())
      }
      setUndoN(undo.current.length)
      setRedoN(redo.current.length)
      markDirty()
    },
    [schedule, markDirty, setSel, setBlank, live, setVec, masks, heightBase],
  )
  const doUndo = useCallback(() => swap(undo, redo), [swap])
  const doRedo = useCallback(() => swap(redo, undo), [swap])

  return { undoN, redoN, pushUndo, changeVec, lastVecKey, doUndo, doRedo }
}
